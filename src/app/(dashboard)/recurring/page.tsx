import { format } from "date-fns";
import { requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { centsToInput } from "@/lib/money";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary, tCategory } from "@/lib/i18n/get-dictionary";
import { dateLocale } from "@/lib/i18n/date-locale";
import { fmt } from "@/lib/i18n/interpolate";
import { RecurringClient, type RecurringView } from "@/components/recurring-client";

export default async function RecurringPage() {
  const { householdId, household } = await requireHousehold();
  const currency = household.baseCurrency;
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const df = dateLocale(locale);

  const [rules, accounts, categories] = await Promise.all([
    prisma.recurringRule.findMany({
      where: { householdId },
      orderBy: { nextRun: "asc" },
    }),
    prisma.account.findMany({ where: { householdId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { householdId }, select: { id: true, name: true, kind: true, icon: true }, orderBy: { name: "asc" } }),
  ]);

  const accountNames = new Map(accounts.map(a => [a.id, a.name]));
  const categoryById = new Map(categories.map(c => [c.id, c]));
  const now = new Date();

  const views: RecurringView[] = rules.map((r) => {
    const category = categoryById.get(r.categoryId);
    const nextRunKey = format(r.nextRun, "yyyy-MM-dd");
    const cadenceLabel = dict.recurring.cadence[r.cadence];
    const nextLabel = fmt(dict.recurring.next, {
      date: format(r.nextRun, "d MMM yyyy", { locale: df }),
    });
    return {
      id: r.id,
      iconKey: category?.icon ?? "circle",
      title: category ? tCategory(dict, category.name) : dict.reports.other,
      subtitle: `${cadenceLabel}  ·  ${nextLabel}  ·  ${accountNames.get(r.accountId) ?? dict.transactions.account}`,
      amountCents: r.amountCents,
      type: r.type as "INCOME" | "EXPENSE",
      currency,
      due: r.nextRun <= now,
      edit: {
        id: r.id,
        type: r.type as "INCOME" | "EXPENSE",
        amount: centsToInput(r.amountCents),
        accountId: r.accountId,
        categoryId: r.categoryId,
        cadence: r.cadence as "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY",
        nextRun: nextRunKey,
        note: r.note ?? undefined,
      },
    };
  });

  return (
    <RecurringClient
      rules={views}
      accounts={accounts}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind as "INCOME" | "EXPENSE",
      }))}
    />
  );
}
