import { canWrite, requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { monthRange, monthLabel } from "@/lib/dates";
import { spentByCategory } from "@/lib/queries";
import { getLocale } from "@/lib/i18n/server";
import { dateLocale } from "@/lib/i18n/date-locale";
import { BudgetsClient } from "@/components/budgets-client";

export default async function BudgetsPage() {
  const { householdId, household, role } = await requireHousehold();
  const { start, end, key } = monthRange();
  const df = dateLocale(await getLocale());

  const [budgets, expenseCategories, spentMap] = await Promise.all([
    prisma.budget.findMany({
      where: { householdId, period: "MONTHLY" },
      select: { categoryId: true, limitCents: true },
    }),
    prisma.category.findMany({
      where: { householdId, kind: "EXPENSE" },
      select: { id: true, name: true, icon: true },
      orderBy: { name: "asc" },
    }),
    spentByCategory(householdId, start, end),
  ]);

  const limits = new Map(budgets.map(b => [b.categoryId, b.limitCents]));
  return (
    <BudgetsClient
      monthLabel={monthLabel(key, df)}
      currency={household.baseCurrency}
      editable={canWrite(role)}
      categories={expenseCategories.map(c => ({
        ...c,
        spentCents: spentMap.get(c.id) ?? 0,
        limitCents: limits.get(c.id) ?? null,
      }))}
    />
  );
}
