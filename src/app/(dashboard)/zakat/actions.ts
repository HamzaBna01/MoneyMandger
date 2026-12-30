"use server";

import { revalidatePath } from "next/cache";
import { requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { trackerSchema } from "@/lib/nisab";

export async function saveTracker(input: unknown) {
  const { householdId, userId, household } = await requireHousehold();
  const membership = await prisma.membership.findUniqueOrThrow({
    where: { householdId_userId: { householdId, userId } }, select: { id: true },
  });
  const membershipId = membership.id;
  if (input === null) {
    await prisma.nisabTracker.deleteMany({ where: { membershipId } });
  } else {
    const settings = trackerSchema.parse(input);
    const count = await prisma.account.count({
      where: { householdId, id: { in: settings.accounts }, currency: "MAD", type: { not: "CREDIT_CARD" } },
    });
    if (household.baseCurrency !== "MAD" || count !== settings.accounts.length) return false;
    await prisma.nisabTracker.upsert({
      where: { membershipId },
      create: { membershipId, settings },
      update: { settings },
    });
  }
  revalidatePath("/zakat");
  return true;
}
