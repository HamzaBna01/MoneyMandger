import { format, parseISO } from "date-fns";
import { canWrite, requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/lib/i18n/server";
import { dateLocale } from "@/lib/i18n/date-locale";
import { describeCreditStatus } from "@/lib/credits";
import { CreditsClient } from "@/components/credits-client";

export default async function CreditsPage() {
  const { householdId, household, role } = await requireHousehold();
  const locale = dateLocale(await getLocale());
  const credits = await prisma.credit.findMany({
    where: { householdId },
    select: {
      id: true, contact: { select: { name: true } }, direction: true, description: true,
      totalCents: true, paidCents: true, currency: true, dueDate: true,
    },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
  });

  const now = new Date();
  const views = credits.map(({ contact, dueDate, ...credit }) => {
    const date = dueDate?.toISOString().slice(0, 10);
    return {
      ...credit,
      contactName: contact.name,
      status: describeCreditStatus({ ...credit, dueDate }, now),
      dueDate: date,
      dueLabel: date ? format(parseISO(date), "d MMM yyyy", { locale }) : undefined,
      dueToday: date === now.toISOString().slice(0, 10),
    };
  });

  return <CreditsClient credits={views} currency={household.baseCurrency} editable={canWrite(role)} />;
}
