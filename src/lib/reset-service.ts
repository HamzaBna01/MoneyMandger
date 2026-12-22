import { randomUUID } from "node:crypto";
import nodemailer from "gmail-mailer";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { defaultLocale, isLocale } from "./i18n/config";
import { getDictionary } from "./i18n/get-dictionary";
import { fmt } from "./i18n/interpolate";
import {
  generateResetCode, generateResetToken, hashResetCode, hashResetToken,
  isResetTokenUsable, MAX_CODE_ATTEMPTS, resetTokenExpiresAt,
} from "./password-reset";

function gmailCredentials() {
  const user = process.env.GMAIL_USER?.trim();
  // Google displays app passwords in groups of four characters.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  return user && pass ? { user, pass } : null;
}

export function resetConfigured() {
  return Boolean(process.env.AUTH_SECRET && gmailCredentials());
}

export async function sendResetCode(email: string) {
  const auth = gmailCredentials();
  if (!auth || !process.env.AUTH_SECRET) return;
  const user = await prisma.user.findUnique({
    where: { email }, select: { id: true, email: true, locale: true },
  });
  if (!user) return;
  const userId = user.id;
  const id = randomUUID();
  const code = generateResetCode();
  const tokenHash = hashResetCode(id, code, process.env.AUTH_SECRET);
  const now = new Date();

  // Serialize concurrent resends and retain used rows for the hourly limit.
  const issued = await prisma.$transaction(async (tx) => {
    const recent = await tx.passwordResetToken.findMany({
      where: { userId, createdAt: { gt: new Date(now.getTime() - 3600000) } },
      select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 5,
    });
    if (recent.length >= 5 || (recent[0] && now.getTime() - recent[0].createdAt.getTime() < 60000)) {
      return false;
    }
    await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } });
    await tx.passwordResetToken.create({
      data: { id, userId, tokenHash, createdAt: now, expiresAt: resetTokenExpiresAt(now) },
    });
    return true;
  }, { isolationLevel: "Serializable" });
  if (!issued) return;

  try {
    const { auth: t } = await getDictionary(isLocale(user.locale) ? user.locale : defaultLocale);
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    await transport.sendMail({
      from: { name: "Barakah", address: auth.user },
      to: { name: "", address: user.email },
      subject: t.codeSubject,
      text: fmt(t.codeBody, { code }),
    });
  } catch {
    // Invalidate failed deliveries but preserve the resend limits. Never log SMTP payloads.
    await prisma.passwordResetToken.updateMany({
      where: { id, tokenHash, usedAt: null }, data: { usedAt: new Date() },
    });
    console.error("Barakah password reset delivery failed. Check Gmail SMTP and the app password.");
  }
}

export async function verifyResetCode(email: string, code: string) {
  if (!process.env.AUTH_SECRET || !/^\d{6}$/.test(code)) return null;
  const row = await prisma.passwordResetToken.findFirst({
    where: { user: { email }, usedAt: null, tokenHash: { startsWith: "code:" } },
    orderBy: { createdAt: "desc" },
  });
  if (!row || !isResetTokenUsable(row) || row.attempts >= MAX_CODE_ATTEMPTS) return null;

  // Claim this attempt atomically. A concurrent success, resend, or lockout wins once.
  const expected = hashResetCode(row.id, code, process.env.AUTH_SECRET);
  const correct = row.tokenHash === expected;
  const grant = generateResetToken();
  const result = await prisma.passwordResetToken.updateMany({
    where: {
      id: row.id, tokenHash: row.tokenHash, usedAt: null,
      expiresAt: { gt: new Date() }, attempts: { lt: MAX_CODE_ATTEMPTS },
    },
    data: correct
      ? { tokenHash: hashResetToken(grant), expiresAt: resetTokenExpiresAt() }
      : { attempts: { increment: 1 } },
  });
  return correct && result.count === 1 ? grant : null;
}

export async function redeemResetGrant(grant: string, password: string) {
  const tokenHash = hashResetToken(grant);
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!row || !isResetTokenUsable(row)) return false;
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, tokenHash, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (!claimed.count) return false;
    await tx.user.update({
      where: { id: row.userId }, data: { passwordHash, authVersion: { increment: 1 } },
    });
    return true;
  });
}
