import { addDays, endOfMonth, format, startOfDay, startOfMonth } from "date-fns";
import type { Account, Household } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { balanceDelta } from "@/lib/recurring";
import { spendingPlan } from "@/lib/safe-to-spend";
import { DashboardGoal } from "./dashboard-goal";
import { SpendingCard } from "./spending-card";

export async function SpendingPanel({ household, userId, accounts, canEditGoal }: {
  canEditGoal: boolean;
  household: Household;
  userId: string;
  accounts: Pick<Account, "type" | "balanceCents">[];
}) {
  const householdId = household.id;
  const currency = household.baseCurrency;
  const today = startOfDay(new Date());
  const until = addDays(today, 31);
  const start = household.savingsGoalStart;
  const deadline = household.savingsGoalDeadline;
  const upcoming = !!start && start >= addDays(today, 1);
  const expired = !!deadline && (start ? deadline : endOfMonth(deadline)) < today;
  const target = upcoming || expired ? 0 : household.savingsMonthlyCents ?? 0;
  const month = startOfMonth(today);
  const [rules, debts, deposits] = await Promise.all([
    prisma.recurringRule.findMany({
      where: { householdId, type: "EXPENSE", nextRun: { lt: until }, account: { type: { not: "SAVINGS" } } },
      select: { nextRun: true, amountCents: true, cadence: true },
    }),
    prisma.credit.findMany({
      where: { householdId, currency, direction: "BORROWED", paidCents: { lt: prisma.credit.fields.totalCents },
        OR: [{ dueDate: null }, { dueDate: { lt: until } }] },
      select: { totalCents: true, paidCents: true, dueDate: true },
    }),
    target && accounts.some(a => a.type === "SAVINGS") ? prisma.transaction.groupBy({
      by: ["type"],
      where: { account: { householdId, type: "SAVINGS" }, date: { gte: start && start > month ? start : month, lt: addDays(today, 1) } },
      _sum: { amountCents: true },
    }) : [],
  ]);
  const plan = spendingPlan(today, accounts, rules, debts, {
    target,
    baseline: household.savingsGoalBaselineCents ?? 0,
    deadline: household.savingsGoalDeadline,
    monthlyNet: deposits.reduce((sum, row) => sum + balanceDelta(row.type, row._sum.amountCents ?? 0), 0),
  });
  return (
    <>
      <SpendingCard plan={plan} currency={currency} todayKey={format(today, "yyyy-MM-dd")}
        preferenceKey={`barakah-payday-${householdId}-${userId}`} />
      <DashboardGoal target={target} remaining={plan.savings} currency={currency} upcoming={upcoming ? start : null}
        canEdit={canEditGoal} expired={expired} />
    </>
  );
}
