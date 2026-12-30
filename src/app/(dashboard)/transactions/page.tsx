import { recentMonthKeys, monthLabel } from "@/lib/dates";
import { getLocale } from "@/lib/i18n/server";
import { dateLocale } from "@/lib/i18n/date-locale";
import { TransactionsClient } from "@/components/transactions-client";
import { historyType, transactionBatch } from "./history";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const df = dateLocale(await getLocale());
  const sp = await searchParams;

  const type = historyType.catch("all").parse(sp.type);
  const q = typeof sp.q === "string" ? sp.q : "";
  const accountId = typeof sp.accountId === "string" ? sp.accountId : "";
  const categoryId = typeof sp.categoryId === "string" ? sp.categoryId : "";
  const autoNew = sp.new === "1";
  const { groups, nextCursor, accounts, categories, totals, transferred, currency, period } = await transactionBatch({
    type, q, accountId, categoryId, month: typeof sp.month === "string" ? sp.month : "",
  });
  const month = period?.key ?? "all";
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
      nextCursor={nextCursor}
      transferred={transferred}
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
      filters={{ type, q, accountId, categoryId, month }}
      autoNew={autoNew}
    />
  );
}
