import { Prisma } from "@prisma/client";
import {
  endOfDay,
  startOfMonth,
  subMonths,
  addMonths,
  differenceInCalendarMonths,
} from "date-fns";
import { prisma } from "./prisma";

/** Sum of EXPENSE transactions per category within a date range (live spent). */
export async function spentByCategory(
  householdId: string,
  start: Date,
  end: Date
): Promise<Map<string, number>> {
  const rows = await prisma.transaction.groupBy({
    by: ["categoryId"],
    where: {
      type: "EXPENSE",
      date: { gte: start, lte: end },
      account: { householdId },
    },
    _sum: { amountCents: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) {
    if (r.categoryId) map.set(r.categoryId, r._sum.amountCents ?? 0);
  }
  return map;
}

export interface CategorySpend {
  categoryId: string;
  name: string;
  icon: string;
  amountCents: number;
}

/**
 * The household's biggest EXPENSE categories in a date range, largest first.
 * Uncategorised expenses are excluded (no name to show).
 */
export function topSpendingCategories(
  spent: Map<string, number>,
  byId: Map<string, { id: string; name: string; icon: string }>,
  limit = 5
): CategorySpend[] {
  const ids = [...spent.keys()]
    .sort((a, b) => spent.get(b)! - spent.get(a)!)
    .slice(0, limit);
  return ids.flatMap(id => {
    const c = byId.get(id);
    if (!c) return [];
    return [
      {
        categoryId: c.id,
        name: c.name,
        icon: c.icon,
        amountCents: spent.get(id)!,
      },
    ];
  });
}

/** Aggregate consecutive periods in one scan. The last boundary is exclusive. */
export async function periodTotals(householdId: string, starts: Date[], end: Date) {
  const spent = new Map<string, number>();
  if (!starts.length) return { totals: [], spent };
  const mysql = process.env.DATABASE_URL?.startsWith("mysql://");
  const source = mysql
    ? Prisma.sql`FROM \`Transaction\` t JOIN Account a ON a.id = t.accountId WHERE a.householdId = ${householdId}`
    : Prisma.sql`FROM "Transaction" t JOIN "Account" a ON a.id = t."accountId" WHERE a."householdId" = ${householdId}`;
  const type = mysql ? Prisma.sql`t.type` : Prisma.sql`t.type::text`;
  const amount = mysql ? Prisma.sql`t.amountCents` : Prisma.sql`t."amountCents"`;
  const category = mysql ? Prisma.sql`t.categoryId` : Prisma.sql`t."categoryId"`;
  const buckets = starts.map((_, i) => Prisma.sql`WHEN t.date < ${starts[i + 1] ?? end} THEN ${i}`);
  const rows = await prisma.$queryRaw<{ bucket: bigint; type: string; category: string | null; total: bigint | Prisma.Decimal }[]>`
    SELECT CASE ${Prisma.join(buckets, " ")} END AS bucket, ${type} AS type,
      CASE WHEN t.type = 'EXPENSE' AND t.date >= ${starts[starts.length - 1]} THEN ${category} END AS category,
      SUM(${amount}) AS total
    ${source} AND t.type IN ('INCOME', 'EXPENSE')
      AND t.date >= ${starts[0]} AND t.date < ${end}
    GROUP BY 1, 2, 3
  `;
  const totals = starts.map(() => ({ income: 0, expense: 0 }));
  for (const row of rows) {
    totals[Number(row.bucket)][row.type === "INCOME" ? "income" : "expense"] += Number(row.total);
    if (row.category) spent.set(row.category, Number(row.total));
  }
  return { totals, spent };
}

export async function goalSavings(householdId: string, start: Date, end: Date, today = new Date()) {
  const through = endOfDay(end < today ? end : today);
  if (start > through) return 0;
  const rows = await prisma.transaction.groupBy({
    by: ["type"],
    where: { account: { householdId, type: "SAVINGS" }, date: { gte: start, lte: through } },
    _sum: { amountCents: true },
  });
  return rows.reduce((total, row) => total + (row.type === "EXPENSE" ? -1 : 1) * (row._sum.amountCents ?? 0), 0);
}

/**
 * Average net change in SAVINGS accounts per month over the last `months`
 * calendar months, *including* the current month so recent deposits are
 * reflected in the pace right away (a household that just started saving this
 * month sees its real pace rather than 0).
 *
 * Savings deposits are lumpy, so a trailing average is used rather than a
 * single month. If the household has less history than the window, the net is
 * divided by the months actually elapsed since its first savings activity.
 */
export async function monthlySavingsAverage(
  householdId: string,
  months = 3
): Promise<number> {
  const now = new Date();
  const monthStart = startOfMonth(now);
  // Window = the current month plus the (months - 1) preceding months.
  const windowStart = startOfMonth(subMonths(now, months - 1));
  const windowEnd = startOfMonth(addMonths(now, 1)); // exclusive: end of this month

  const savingsAccount = { householdId, type: "SAVINGS" as const };

  // Net change, split by type so transfer/income/expense signs are correct.
  const [rows, first] = await Promise.all([
    prisma.transaction.groupBy({
      by: ["type"],
      where: { account: savingsAccount, date: { gte: windowStart, lt: windowEnd } },
      _sum: { amountCents: true },
    }),
    prisma.transaction.findFirst({
      where: { account: savingsAccount, date: { lt: windowEnd } },
      orderBy: { date: "asc" },
      select: { date: true },
    }),
  ]);
  let net = 0;
  for (const r of rows) {
    const sum = r._sum.amountCents ?? 0;
    if (r.type === "INCOME") net += sum;
    else if (r.type === "EXPENSE") net -= sum;
    else net += sum; // TRANSFER legs store a signed amount
  }

  // Graceful fallback for short history: divide by months actually elapsed,
  // counting the current month (+1) so a first-month saver divides by 1.
  if (!first) return 0;
  const elapsed = Math.min(
    months,
    differenceInCalendarMonths(monthStart, startOfMonth(first.date)) + 1
  );
  const divisor = Math.max(1, elapsed);
  return Math.round(net / divisor);
}
