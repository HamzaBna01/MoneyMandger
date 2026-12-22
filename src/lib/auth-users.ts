import type { Prisma } from "@prisma/client";
import type { Profile } from "next-auth";
import { prisma } from "./prisma";
import { DEFAULT_CATEGORIES } from "./categories";
import type { Locale } from "./i18n/config";
import { forgotPasswordSchema } from "./validations";

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

type OwnerData = {
  name: string;
  email: string;
  locale: Locale;
} & ({ passwordHash: string } | { googleSub: string });

export function createHouseholdOwner(data: OwnerData) {
  return prisma.$transaction((tx) => insertHouseholdOwner(tx, data));
}

export async function insertHouseholdOwner(tx: Prisma.TransactionClient, data: OwnerData) {
  const household = await tx.household.create({
    data: { name: `${data.name.split(" ")[0]}'s Household`, baseCurrency: "MAD" },
  });
  const user = await tx.user.create({ data });
  const membership = await tx.membership.create({
    data: { householdId: household.id, userId: user.id, role: "OWNER" },
  });
  await tx.category.createMany({
    data: DEFAULT_CATEGORIES.map(({ name, kind, icon }) => ({
      householdId: household.id, name, kind, icon,
    })),
  });
  return { ...user, memberships: [membership] };
}

export function sessionUser(user: {
  id: string;
  email: string;
  name: string;
  authVersion: number;
  memberships: { householdId: string; role: string }[];
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    authVersion: user.authVersion,
    householdId: user.memberships[0]?.householdId ?? null,
    role: user.memberships[0]?.role ?? null,
  };
}

export async function googleUser(
  profile: Profile,
  providerId: string,
  locale: Locale,
  link?: { id: string; authVersion: number }
) {
  const parsed = forgotPasswordSchema.safeParse({ email: profile.email });
  if (!parsed.success || !providerId || profile.sub !== providerId || profile.email_verified !== true) {
    return null;
  }
  const { email } = parsed.data;
  const include = { memberships: { take: 1 } };
  if (link) {
    // A matching email alone never grants access to a password account.
    const result = await prisma.user.updateMany({
      where: { id: link.id, authVersion: link.authVersion, email, googleSub: null },
      data: { googleSub: providerId },
    });
    if (!result.count) return null;
  }

  const existing = await prisma.user.findUnique({ where: { googleSub: providerId }, include });
  if (existing) return existing.email === email ? existing : null;
  if (link) return null;

  const collision = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (collision) return "link-required";

  const name = (profile.name?.trim() || email.split("@")[0]).slice(0, 80);
  return createHouseholdOwner({ name, email, googleSub: providerId, locale });
}
