import { timeReads } from "@/lib/performance";
import { accountOptions, categoryOptions } from "@/lib/household-options";
import { z } from "zod";

import { format, isToday, isYesterday } from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";
import { requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { reportRange } from "@/lib/dates";
import { centsToInput } from "@/lib/money";
import { toRowData } from "@/lib/tx-display";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { dateLocale } from "@/lib/i18n/date-locale";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { TxGroup } from "@/components/transactions-client";
import type { TxInitial } from "@/components/transaction-dialog";

function dayKey(d: Date) {
  return format(d, "yyyy-MM-dd");
}
function dayLabel(d: Date, dict: Dictionary, df: DateFnsLocale) {
  if (isToday(d)) return dict.transactions.today;
  if (isYesterday(d)) return dict.transactions.yesterday;
  return format(d, "EEEE, d MMMM yyyy", { locale: df });
}

export const historyFilters = z.object({
  q: z.string(), accountId: z.string(), categoryId: z.string(), month: z.string(), sort: z.enum(["oldest", "newest"]),
});

export const historyCursor = z.object({ date: z.date(), createdAt: z.date(), id: z.string() });

export async function transactionBatch(filters: z.infer<typeof historyFilters>, cursor?: z.infer<typeof historyCursor>) {
  const { q, accountId, categoryId, sort } = filters;
  const [{ householdId, household }, locale] = await Promise.all([requireHousehold(), getLocale()]);
  const currency = household.baseCurrency;
  const df = dateLocale(locale);
  const period = filters.month === "all" ? null : reportRange(filters.month, df);
  const direction = sort === "oldest" ? "asc" : "desc";

  const where: Record<string, unknown> = { account: { householdId } };
  if (accountId) where.accountId = accountId;
  if (categoryId) where.categoryId = categoryId;
  if (q) {
    // Local MariaDB uses a case-insensitive collation and has no Prisma mode option.
    where.note = process.env.DATABASE_URL?.startsWith("mysql://")
      ? { contains: q }
      : { contains: q, mode: "insensitive" };
  }
  if (period) where.date = { gte: period.start, lte: period.end };

  const pageSize = 50;
  // Match the full order tuple, even when the previous last row was deleted.
  const op = direction === "asc" ? "gt" : "lt";
  const after = cursor ? {
    OR: [
      { date: { [op]: cursor.date } },
      { date: cursor.date, createdAt: { [op]: cursor.createdAt } },
      { date: cursor.date, createdAt: cursor.createdAt, id: { [op]: cursor.id } },
    ],
  } : {};
  const finishReads = timeReads(cursor ? "transactions.more" : "transactions");
  const [results, accounts, categories, totals, dict] = await Promise.all([
    prisma.transaction.findMany({
      where: { ...where, ...after },
      select: { id: true, accountId: true, categoryId: true, amountCents: true, type: true,
        date: true, createdAt: true, note: true, recurringRuleId: true, transferGroupId: true },
      orderBy: [{ date: direction }, { createdAt: direction }, { id: direction }],
      take: pageSize + 1,
    }),
    accountOptions(householdId),
    categoryOptions(householdId),
    cursor ? [] : prisma.transaction.groupBy({ by: ["type"], where, _sum: { amountCents: true } }),
    getDictionary(locale),
  ]);

  const txns = results.slice(0, pageSize);
  // Only filters and page boundaries normally separate the two transfer legs.
  type Leg = Pick<(typeof txns)[number], "id" | "accountId" | "amountCents">;
  const legsByGroup = new Map<string, Leg[]>();
  for (const tx of txns) {
    if (!tx.transferGroupId) continue;
    const pair = legsByGroup.get(tx.transferGroupId) ?? [];
    pair.push(tx);
    legsByGroup.set(tx.transferGroupId, pair);
  }
  const missing = [...legsByGroup].filter(([, pair]) => pair.length === 1).map(([id]) => id);
  if (missing.length) {
    const legs = await prisma.transaction.findMany({
      where: { account: { householdId }, transferGroupId: { in: missing } },
      select: { id: true, accountId: true, amountCents: true, transferGroupId: true },
    });
    for (const leg of legs) {
      const pair = legsByGroup.get(leg.transferGroupId!);
      if (pair && pair[0].id !== leg.id) pair.push(leg);
    }
  }

  finishReads();
  const categoryById = new Map(categories.map(c => [c.id, c]));
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));

  // Build ordered day groups with both display rows and edit payloads.
  const groups: TxGroup[] = [];
  let current: TxGroup | null = null;
  let currentKey: string | null = null;
  const seenGroups = new Set<string>();

  for (const t of txns) {
    if (t.type === "TRANSFER" && t.transferGroupId) {
      if (seenGroups.has(t.transferGroupId)) continue;
      seenGroups.add(t.transferGroupId);
    }

    const key = dayKey(t.date);
    if (!current || currentKey !== key) {
      current = { label: dayLabel(t.date, dict, df), items: [] };
      currentKey = key;
      groups.push(current);
    }

    if (t.type === "TRANSFER" && t.transferGroupId) {
      const pair = legsByGroup.get(t.transferGroupId) ?? [];
      const from = pair.find((l) => l.amountCents < 0) ?? t;
      const to = pair.find((l) => l.amountCents > 0);
      const fromName = accountName.get(from.accountId) ?? dict.transactions.account;
      const toName = to
        ? accountName.get(to.accountId) ?? dict.transactions.account
        : dict.transactions.account;
      const amt = Math.abs(t.amountCents);

      const parts = [
        `${fromName} → ${toName}`,
        format(t.date, "d MMM yyyy", { locale: df }),
      ];
      if (t.note) parts.push(t.note);

      current.items.push({
        row: {
          id: from.id,
          type: "TRANSFER",
          amountCents: amt,
          currency,
          iconKey: "transfer",
          title: dict.transactions.transfer,
          subtitle: parts.join("  ·  "),
          recurring: false,
        },
        edit: {
          id: from.id,
          type: "TRANSFER",
          amount: centsToInput(amt),
          accountId: from.accountId,
          toAccountId: to?.accountId,
          date: dayKey(t.date),
          note: t.note ?? undefined,
        } satisfies TxInitial,
      });
    } else {
      current.items.push({
        row: toRowData({
          ...t,
          account: { name: accountName.get(t.accountId) ?? dict.transactions.account },
          category: t.categoryId ? categoryById.get(t.categoryId) ?? null : null,
        }, currency, dict, locale),
        edit: {
          id: t.id,
          type: t.type as "INCOME" | "EXPENSE",
          amount: centsToInput(t.amountCents),
          accountId: t.accountId,
          categoryId: t.categoryId ?? undefined,
          date: dayKey(t.date),
          note: t.note ?? undefined,
        } satisfies TxInitial,
      });
    }
  }

  const last = txns.at(-1);
  const nextCursor = last && results.length > pageSize
    ? { id: last.id, date: last.date, createdAt: last.createdAt }
    : null;
  return { groups, nextCursor, accounts, categories, totals, currency, period };
}
