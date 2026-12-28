import { format, parseISO } from "date-fns";
import { canWrite, requireHousehold, requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/i18n/server";
import { dateLocale } from "@/lib/i18n/date-locale";
import { describeCreditStatus } from "@/lib/credits";
import { reminderWindow } from "@/lib/credit-reminders";
import { currentDevice } from "@/lib/push-devices";
import { pushConfig } from "@/lib/web-push";
import { CreditsClient } from "@/components/credits-client";

export default async function CreditsPage({ searchParams }: {
  searchParams: Promise<{ reminders?: string }>;
}) {
  const { householdId, household, role, userId } = await requireHousehold();
  const locale = dateLocale(await getLocale());
  const [credits, accounts, device] = await Promise.all([
    prisma.credit.findMany({
      where: { householdId },
      select: {
        id: true, contact: { select: { name: true } }, direction: true, description: true,
        totalCents: true, paidCents: true, currency: true, dueDate: true, accountId: true, updatedAt: true,
      },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    }),
    prisma.account.findMany({
      where: { householdId },
      select: { id: true, name: true, currency: true, balanceCents: true, isPrimary: true },
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
    }),
    currentDevice(userId, householdId),
  ]);

  const active = device?.authVersion === (await requireSession()).user.authVersion ? device : null;
  const reminderDays = active?.reminderDays ?? 3;
  const now = new Date();
  const { gte, lt } = reminderWindow(reminderDays, now);
  const views = credits.map(({ contact, dueDate, updatedAt, ...credit }) => {
    const date = dueDate?.toISOString().slice(0, 10);
    return {
      ...credit,
      version: updatedAt.toISOString(),
      contactName: contact.name,
      status: describeCreditStatus({ ...credit, dueDate }, now),
      dueDate: date,
      upcoming: !!dueDate && dueDate >= gte && dueDate < lt && credit.paidCents < credit.totalCents,
      dueLabel: date ? format(parseISO(date), "d MMM yyyy", { locale }) : undefined,
      dueToday: date === now.toISOString().slice(0, 10),
    };
  });

  return (
    <CreditsClient credits={views} accounts={accounts} currency={household.baseCurrency} editable={canWrite(role)}
      reminders={{
        open: (await searchParams).reminders === "1",
        days: reminderDays, endpointHash: active?.endpointHash, publicKey: pushConfig()?.publicKey,
      }} />
  );
}
