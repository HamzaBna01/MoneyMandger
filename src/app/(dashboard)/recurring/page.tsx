import { addDays, format, startOfDay } from "date-fns";
import { canWrite, requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { centsToInput } from "@/lib/money";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary, tCategory } from "@/lib/i18n/get-dictionary";
import { dateLocale } from "@/lib/i18n/date-locale";
import { advance } from "@/lib/recurring";
import { RecurringClient, type RecurringView } from "@/components/recurring-client";

export default async function RecurringPage() {
  const { householdId, household, role } = await requireHousehold();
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

  const today = startOfDay(now);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i);
    return {
      key: format(date, "yyyy-MM-dd"),
      label: format(date, "EEE", { locale: df }),
      day: format(date, "d"),
      fullDate: format(date, "EEEE, d MMM yyyy", { locale: df }),
      ids: [] as string[],
      income: 0,
      spending: 0,
    };
  });
  const end = addDays(today, week.length);

  const views: RecurringView[] = rules.map((r) => {
    const category = categoryById.get(r.categoryId);
    // Project the same dates as the posting job, without writing transactions.
    let date = r.nextRun;
    for (let i = 0; date < end && i < 500; i++, date = advance(date, r.cadence)) {
      if (date < today) continue;
      const key = format(date, "yyyy-MM-dd");
      const day = week.find(d => d.key === key);
      if (!day) continue;
      day.ids.push(r.id);
      if (r.type === "INCOME") day.income += r.amountCents;
      else day.spending += r.amountCents;
    }
    return {
      id: r.id,
      iconKey: category?.icon ?? "circle",
      title: category ? tCategory(dict, category.name) : dict.reports.other,
      account: accountNames.get(r.accountId) ?? dict.transactions.account,
      dateLabel: format(r.nextRun, "EEEE, d MMM yyyy", { locale: df }),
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
        nextRun: format(r.nextRun, "yyyy-MM-dd"),
        note: r.note ?? undefined,
      },
    };
  });

  return (
    <RecurringClient
      rules={views}
      week={week}
      currency={currency}
      editable={canWrite(role)}
      accounts={accounts}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind as "INCOME" | "EXPENSE",
      }))}
    />
  );
}
