import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { insertHouseholdOwner } from "./auth-users";
import {
  CODE_LIFETIME_MS, emailCodesConfigured, generateEmailCode, MAX_CODE_ATTEMPTS, sendCodeEmail,
} from "./email-code";
import type { Locale } from "./i18n/config";
import { getDictionary } from "./i18n/get-dictionary";
import { fmt } from "./i18n/interpolate";
import { prisma } from "./prisma";

function digest(key: string, purpose: string, value: string) {
  return createHmac("sha256", key).update(`signup:${purpose}:${value}`).digest("hex");
}

export async function sendSignupCode(email: string, locale: Locale, source?: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || !emailCodesConfigured()) return { error: "signupUnavailable" } as const;
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    return { error: "emailExists" } as const;
  }

  const now = new Date();
  const hourAgo = new Date(now.getTime() - 3600000);
  const emailKey = digest(secret, "email", email);
  const sourceKey = source ? digest(secret, "source", source) : null;
  const id = randomUUID();
  const code = generateEmailCode();
  const codeHash = digest(secret, id, code);

  // Retain only the last hour of attempts, including expired and unsuccessful sends.
  await prisma.signupCode.deleteMany({ where: { createdAt: { lt: hourAgo } } });
  const issued = await prisma.$transaction(async (tx) => {
    const recent = await tx.signupCode.findMany({
      where: { emailKey, createdAt: { gte: hourAgo } },
      select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 5,
    });
    if (recent.length >= 5 || (recent[0] && now.getTime() - recent[0].createdAt.getTime() < 60000)) {
      return false;
    }
    if (sourceKey) {
      const count = await tx.signupCode.count({ where: { sourceKey, createdAt: { gte: hourAgo } } });
      if (count >= 20) return false;
    }

    await tx.signupCode.updateMany({ where: { emailKey, usedAt: null }, data: { usedAt: now } });
    await tx.signupCode.create({
      data: {
        id, emailKey, sourceKey, codeHash, createdAt: now,
        expiresAt: new Date(now.getTime() + CODE_LIFETIME_MS),
      },
    });
    return true;
  }, { isolationLevel: "Serializable" }).catch((error) => {
    // Two concurrent requests can conflict on the same allowance.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return false;
    throw error;
  });
  if (!issued) return { error: "signupLimited" } as const;

  try {
    const { auth: t } = await getDictionary(locale);
    await sendCodeEmail(email, t.signupCodeSubject, fmt(t.signupCodeBody, { code }));
    return { challenge: id } as const;
  } catch {
    await prisma.signupCode.update({ where: { id }, data: { usedAt: new Date() } });
    console.error("Barakah signup verification delivery failed. Check Gmail SMTP.");
    return { error: "signupUnavailable" } as const;
  }
}

export async function finishSignup(
  data: { name: string; email: string; password: string; locale: Locale },
  challenge: string,
  code: string
) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || !/^[0-9]{6}$/.test(code) || challenge.length !== 36) return "invalidCode";
  const emailKey = digest(secret, "email", data.email);
  const row = await prisma.signupCode.findUnique({ where: { id: challenge } });
  if (!row || row.emailKey !== emailKey || row.usedAt || row.expiresAt <= new Date()
    || row.attempts >= MAX_CODE_ATTEMPTS) return "invalidCode";

  const where = {
    id: row.id, emailKey, usedAt: null, attempts: { lt: MAX_CODE_ATTEMPTS },
  };
  if (!timingSafeEqual(Buffer.from(row.codeHash), Buffer.from(digest(secret, row.id, code)))) {
    await prisma.signupCode.updateMany({ where, data: { attempts: { increment: 1 } } });
    return "invalidCode";
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  try {
    return await prisma.$transaction(async (tx) => {
      const now = new Date();
      const claimed = await tx.signupCode.updateMany({
        where: { ...where, expiresAt: { gt: now } }, data: { usedAt: now },
      });
      if (!claimed.count) return "invalidCode" as const;
      // Roll back the claim and all household records together on failure.
      await insertHouseholdOwner(tx, {
        name: data.name, email: data.email, locale: data.locale, passwordHash,
      });
      return null;
    });
  } catch (error) {
    // A Google signup may have claimed the address while the code was in transit.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "emailExists";
    throw error;
  }
}
