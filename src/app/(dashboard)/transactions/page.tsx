import { format, isToday, isYesterday } from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";
import { requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { reportRange, recentMonthKeys, monthLabel } from "@/lib/dates";
import { centsToInput } from "@/lib/money";
import { toRowData } from "@/lib/tx-display";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { dateLocale } from "@/lib/i18n/date-locale";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import {
  TransactionsClient,
  type TxGroup,
} from "@/components/transactions-client";
import type { TxInitial } from "@/components/transaction-dialog";

function dayKey(d: Date) {
  return format(d, "yyyy-MM-dd");
}
function dayLabel(d: Date, dict: Dictionary, df: DateFnsLocale) {
  if (isToday(d)) return dict.transactions.today;
  if (isYesterday(d)) return dict.transactions.yesterday;
  return format(d, "EEEE, d MMMM yyyy", { locale: df });
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { householdId, household } = await requireHousehold();
  const currency = household.baseCurrency;
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const df = dateLocale(locale);
  const sp = await searchParams;

  const q = typeof sp.q === "string" ? sp.q : "";
  const accountId = typeof sp.accountId === "string" ? sp.accountId : "";
  const categoryId = typeof sp.categoryId === "string" ? sp.categoryId : "";
  // Only an explicit "all" removes the date bounds from both rows and totals.
  const period = sp.month === "all" ? null : reportRange(typeof sp.month === "string" ? sp.month : undefined, df);
  const month = period?.key ?? "all";
  const sort = sp.sort === "oldest" ? "oldest" : "newest";
  const direction = sort === "oldest" ? "asc" : "desc";
  const autoNew = sp.new === "1";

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
  const page = typeof sp.page === "string" ? Number(sp.page) : 1;
  const limit = Number.isInteger(page) && page > 0 ? Math.min(page, 10) * pageSize : pageSize;
  const [results, accounts, categories, totals] = await Promise.all([
    prisma.transaction.findMany({
      where,
      select: { id: true, accountId: true, categoryId: true, amountCents: true, type: true,
        date: true, note: true, recurringRuleId: true, transferGroupId: true },
      orderBy: [{ date: direction }, { createdAt: direction }, { id: direction }],
      take: limit + 1,
    }),
    prisma.account.findMany({ where: { householdId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { householdId }, select: { id: true, name: true, kind: true, icon: true }, orderBy: { name: "asc" } }),
    prisma.transaction.groupBy({ by: ["type"], where, _sum: { amountCents: true } }),
  ]);

  const txns = results.slice(0, limit);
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

  const months = recentMonthKeys(12)
    .map((k) => ({ value: k, label: monthLabel(k, df) }))
    .reverse();

  const currentMonth = months[0].value;
  if (period && !months.some(option => option.value === month)) {
    months.unshift({ value: month, label: period.label });
  }

  return (
    <TransactionsClient
      key={autoNew ? "add" : "list"}
      groups={groups}
      nextPage={results.length > limit && limit < 500 ? limit / pageSize + 1 : null}
      sort={sort}
      income={totals.find((total) => total.type === "INCOME")?._sum.amountCents ?? 0}
      expense={totals.find((total) => total.type === "EXPENSE")?._sum.amountCents ?? 0}
      currency={currency}
      accounts={accounts}
      categories={categories.map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind as "INCOME" | "EXPENSE",
      }))}
      months={months}
      currentMonth={currentMonth}
      filters={{ q, accountId, categoryId, month }}
      autoNew={autoNew}
    />
  );
}
