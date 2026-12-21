import { format, subDays, subMonths } from "date-fns";
import { requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { reportRange } from "@/lib/dates";
import { periodTotals, spentByCategory } from "@/lib/queries";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary, tCategory } from "@/lib/i18n/get-dictionary";
import { dateLocale } from "@/lib/i18n/date-locale";
import { MonthSelect } from "@/components/month-select";
import { CashFlow, SpendingBreakdown } from "@/components/reports-charts";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { householdId, household } = await requireHousehold();
  const currency = household.baseCurrency;
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const df = dateLocale(locale);
  const { month } = await searchParams;
  const { start, end, key, cadence, label } = reportRange(typeof month === "string" ? month : undefined, df);
  const monthly = cadence === "MONTHLY";
  const weekly = cadence === "WEEKLY";
  const goBack = (date: Date, count: number) =>
    monthly ? subMonths(date, count) : subDays(date, weekly ? count * 7 : count);
  const starts = Array.from({ length: 7 }, (_, i) => goBack(start, 6 - i));
  const [categories, spent, totals] = await Promise.all([
    prisma.category.findMany({
      where: { householdId },
      select: { id: true, name: true, icon: true },
    }),
    spentByCategory(householdId, start, end),
    periodTotals(householdId, starts, new Date(end.getTime() + 1)),
  ]);

  const keyFor = (date: Date) => monthly ? format(date, "yyyy-MM")
    : (weekly ? "week-" : "day-") + format(date, "yyyy-MM-dd");
  const periods = totals.map((values, i) => ({
    ...values,
    label: format(starts[i], monthly ? "MMM" : weekly ? "dd/MM" : "EEE", { locale: df }),
    fullLabel: reportRange(keyFor(starts[i]), df).label,
  }));
  const current = periods[periods.length - 1];
  const slices = categories.flatMap(({ id, name, icon }) => {
    const value = spent.get(id) ?? 0;
    return value > 0 ? [{ id, name: tCategory(dict, name), icon, value }] : [];
  });
  // The shared category query excludes expenses whose category was deleted.
  const unassigned = current.expense - slices.reduce((sum, item) => sum + item.value, 0);
  if (unassigned > 0) {
    slices.push({ id: "", name: dict.reports.uncategorized, icon: "circle", value: unassigned });
  }
  slices.sort((a, b) => b.value - a.value);

  const now = new Date();
  const options = Array.from({ length: monthly ? 12 : weekly ? 16 : 31 }, (_, i) => {
    const value = reportRange(keyFor(goBack(now, i)), df);
    return { value: value.key, label: value.label };
  });
  if (!options.some(o => o.value === key)) options.unshift({ value: key, label });

  return (
    <div className="space-y-4 pb-4 sm:space-y-5">
      <MonthSelect value={key} options={options} cadence={cadence} today={format(now, "yyyy-MM-dd")} />
      <CashFlow key={`flow-${key}`} periods={periods} currency={currency} />
      <SpendingBreakdown key={`categories-${key}`} data={slices} label={label} month={key} currency={currency} />
    </div>
  );
}
