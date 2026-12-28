import { cache } from "react";
import type { Household, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { prisma } from "./prisma";

/** Returns the session or redirects to /login. Use in server components/actions. */
export const requireSession = cache(async function requireSession() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session;
});

/**
 * Returns the logged-in user's household (with their membership/role) or
 * redirects to login. Every data query in the app should be scoped via the
 * returned householdId.
 */
export const requireHousehold = cache(async function requireHousehold() {
  const session = await requireSession();
  // Keep the permission check live, but fetch the household in the same round trip.
  type MembershipRow = Household & { role: Role; authVersion: number; userName: string };
  const started = performance.now();
  const [membership] = process.env.DATABASE_URL?.startsWith("mysql://")
    ? await prisma.$queryRaw<MembershipRow[]>`
        SELECT h.*, m.role, u.name AS userName, u.authVersion FROM Membership m JOIN Household h ON h.id = m.householdId
        JOIN User u ON u.id = m.userId
        WHERE m.userId = ${session.user.id} LIMIT 1`
    : await prisma.$queryRaw<MembershipRow[]>`
        SELECT h.*, m.role::text AS role, u.name AS "userName", u."authVersion" FROM "Membership" m JOIN "Household" h ON h.id = m."householdId"
        JOIN "User" u ON u.id = m."userId"
        WHERE m."userId" = ${session.user.id} LIMIT 1`;
  const elapsed = Math.round(performance.now() - started);
  if (elapsed >= 250) {
    console.warn("Slow household lookup", { ms: elapsed, region: process.env.VERCEL_REGION });
  }
  if (!membership) redirect("/login?expired=1");
  const { role, authVersion, userName, ...household } = membership;
  if (session.user.authVersion !== authVersion) redirect("/login?expired=1");
  return {
    userId: session.user.id,
    userName,
    userEmail: session.user.email ?? "",
    householdId: household.id,
    household,
    role,
  };
});

/** True when the role is allowed to mutate data (everyone except VIEWER). */
export function canWrite(role: string): boolean {
  return role === "OWNER" || role === "MEMBER";
}
