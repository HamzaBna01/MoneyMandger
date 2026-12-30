import { requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { dailyQuote, localDay } from "@/lib/nisab-quotes";
import { readHawl } from "@/lib/hawl";
import { trackerSchema } from "@/lib/nisab";
import { pushConfig } from "@/lib/web-push";
import { NisabPanel } from "./panel";

export default async function ZakatPage() {
  const { userId, householdId, household } = await requireHousehold();
  const today = localDay();
  const [member, accounts, quote] = await Promise.all([
    prisma.membership.findUniqueOrThrow({
      where: { householdId_userId: { householdId, userId } },
      select: { nisabTracker: true, _count: { select: { pushDevices: true } } },
    }),
    prisma.account.findMany({
      where: { householdId, currency: "MAD", type: { not: "CREDIT_CARD" } },
      select: { id: true, name: true, balanceCents: true },
      orderBy: { name: "asc" },
    }),
    dailyQuote(today),
  ]);
  const tracker = member.nisabTracker;
  return <NisabPanel key={tracker?.updatedAt.toISOString() ?? "new"}
    today={today} version={tracker?.updatedAt.toISOString() ?? null}
    hawl={readHawl(tracker?.settings ?? {}, tracker?.reachedOn ?? null)}
    initial={tracker ? trackerSchema.parse(tracker.settings) : null}
    accounts={accounts} quote={quote} supported={household.baseCurrency === "MAD"}
    devices={!!pushConfig() && member._count.pushDevices > 0} />;
}
