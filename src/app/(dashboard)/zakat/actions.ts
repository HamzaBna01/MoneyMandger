"use server";

import { revalidatePath } from "next/cache";
import { requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { calculateNisab, trackerSchema } from "@/lib/nisab";
import { dailyQuote, localDay } from "@/lib/nisab-quotes";
import { observeHawl, paymentSchema, preferences, readHawl, recordPayment } from "@/lib/hawl";

async function currentTracker() {
  const { householdId, userId, household } = await requireHousehold();
  const membership = await prisma.membership.findUniqueOrThrow({
    where: { householdId_userId: { householdId, userId } }, select: { id: true, nisabTracker: true },
  });
  return { membershipId: membership.id, householdId, household, row: membership.nisabTracker };
}

export async function saveTracker(input: unknown, options: unknown, version: string | null) {
  const { membershipId, householdId, household, row } = await currentTracker();
  if ((row?.updatedAt.toISOString() ?? null) !== version) return false;
  if (input === null) {
    if (!row || !(await prisma.nisabTracker.deleteMany({ where: { membershipId, updatedAt: row.updatedAt } })).count) return false;
  } else {
    const settings = trackerSchema.parse(input);
    const prefs = preferences.parse(options);
    const day = localDay();
    if (prefs.start && (prefs.start > day || prefs.start < "1900-01-01")) return false;
    const accounts = await prisma.account.findMany({
      where: { householdId, id: { in: settings.accounts }, currency: "MAD", type: { not: "CREDIT_CARD" } },
      select: { id: true, balanceCents: true },
    });
    if (household.baseCurrency !== "MAD" || accounts.length !== settings.accounts.length) return false;
    const previous = readHawl(row?.settings ?? {}, row?.reachedOn ?? null);
    const last = previous.history[0];
    if (last && prefs.start && prefs.start < last.due) return false;
    const quote = settings.method === "custom" ? null : await dailyQuote(day);
    const { threshold, reached } = calculateNisab(settings, accounts, quote);
    const hawl = observeHawl({ ...previous, ...prefs }, day, threshold ? reached : null);
    const data = { settings: { ...settings, hawl } };
    if (row) {
      const result = await prisma.nisabTracker.updateMany({ where: { membershipId, updatedAt: row.updatedAt }, data });
      if (!result.count) return false;
    } else await prisma.nisabTracker.create({ data: { membershipId, ...data } });
  }
  revalidatePath("/zakat");
  return true;
}

export async function markPaid(input: unknown, version: string | null) {
  const { membershipId, row } = await currentTracker();
  if (!row || row.updatedAt.toISOString() !== version) return false;
  const hawl = recordPayment(readHawl(row.settings, row.reachedOn), paymentSchema.parse(input), localDay());
  if (!hawl) return false;
  const { count } = await prisma.nisabTracker.updateMany({
    where: { membershipId, updatedAt: row.updatedAt },
    data: { settings: { ...trackerSchema.parse(row.settings), hawl } },
  });
  revalidatePath("/zakat");
  return count === 1;
}
