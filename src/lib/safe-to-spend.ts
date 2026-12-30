import { addDays, addMonths, differenceInCalendarDays, endOfMonth, getDaysInMonth, startOfMonth } from "date-fns";
import type { Account, RecurringRule } from "@prisma/client";
import { advance } from "./cadence";

type Balance = Pick<Account, "type" | "balanceCents">;
type Bill = Pick<RecurringRule, "amountCents" | "nextRun" | "cadence">;
type Debt = { dueDate: Date | null; totalCents: number; paidCents: number };

export function spendingWindow(today: Date, payday: number) {
  if (!Number.isInteger(payday) || payday < 1 || payday > 31) {
    return getDaysInMonth(today) - today.getDate() + 1;
  }
  // Payday is the start of the next cycle. Clamp the 29th–31st in short months.
  const month = startOfMonth(today);
  const payDate = (m: Date) => addDays(m, Math.min(payday, getDaysInMonth(m)) - 1);
  const next = payDate(month) > today ? payDate(month) : payDate(addMonths(month, 1));
  return differenceInCalendarDays(next, today);
}

export function spendingPlan(today: Date, accounts: Balance[], bills: Bill[], debts: Debt[],
  goal: { target: number; baseline: number; deadline: Date | null; monthlyNet: number }) {
  let balance = 0;
  let savingsBalance = 0;
  for (const a of accounts) {
    if (a.type === "SAVINGS") savingsBalance += a.balanceCents;
    // Exclude savings and unused credit, but keep negative balances.
    balance += a.type === "BANK" || a.type === "CASH" ? a.balanceCents : Math.min(0, a.balanceCents);
  }
  const saved = Math.max(0, Math.min(goal.monthlyNet, savingsBalance - goal.baseline));
  const savings = goal.deadline && endOfMonth(goal.deadline) < today ? 0 : Math.max(0, goal.target - saved);
  const daily = Array.from({ length: 31 }, () => ({ bills: 0, debt: 0 }));
  for (const rule of bills) {
    for (let run = rule.nextRun; ; run = advance(run, rule.cadence)) {
      const day = differenceInCalendarDays(run, today);
      if (day >= daily.length) break;
      daily[Math.max(0, day)].bills += rule.amountCents;
    }
  }
  let undated = 0;
  for (const debt of debts) {
    const remaining = Math.max(0, debt.totalCents - debt.paidCents);
    if (!debt.dueDate) {
      undated += remaining;
      continue;
    }
    const day = Math.max(0, differenceInCalendarDays(debt.dueDate, today));
    if (day < daily.length) daily[day].debt += remaining;
  }
  return { balance, daily, savings, undated };
}

export function spendingEstimate(plan: ReturnType<typeof spendingPlan>, days: number) {
  const window = plan.daily.slice(0, days);
  const bills = window.reduce((sum, day) => sum + day.bills, 0);
  const debt = window.reduce((sum, day) => sum + day.debt, 0);
  const net = plan.balance - bills - debt - plan.savings;
  const available = Math.max(0, net);
  return { bills, debt, available, shortfall: Math.max(0, -net), perDay: Math.floor(available / days) };
}
