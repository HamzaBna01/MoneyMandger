import { timeReads } from "@/lib/performance";
import { Suspense } from "react";
import { categoryOptions } from "@/lib/household-options";
import Link from "next/link";
import { InstallApp } from "@/components/install-app";
import { TrendingUp, TrendingDown, Plus, ArrowRight } from "lucide-react";
import { requireHousehold, canWrite } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { monthRange, previousMonthRange } from "@/lib/dates";
import {
  periodTotals,
  monthlySavingsAverage,
  topSpendingCategories,
} from "@/lib/queries";
import { buildSavingsProjection } from "@/lib/savings";
import { toRowData } from "@/lib/tx-display";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { fmt } from "@/lib/i18n/interpolate";
import { MetricCard, type MetricDelta } from "@/components/metric-card";
import { SavingsCard } from "@/components/savings-card";
import { PrimaryAccountCard } from "@/components/primary-account-card";
import { TransactionRow } from "@/components/transaction-row";
import { BudgetBar } from "@/components/budget-bar";
import { TopSpendingCard } from "@/components/top-spending-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrbitGlobe } from "@/components/fx/orbit-globe";
import { TiltCard } from "@/components/fx/tilt-card";
import { MoneyAmount } from "@/components/money-visibility";

/** Staggered entrance order for `.reveal` elements. */
const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

export default async function DashboardPage() {
  const { householdId, household, userName, role } = await requireHousehold();
  const currency = household.baseCurrency;
  const { start, end, key } = monthRange();
  const prev = previousMonthRange(key);
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const t = dict.dashboard;

  // Share the same account and category lookups across all dashboard widgets.
  const finishReads = timeReads("dashboard");
  const [accounts, categories, { totals: [prevTotals, totals], spent: spentMap }, recent, budgets] =
    await Promise.all([
      prisma.account.findMany({
        where: { householdId },
        select: { id: true, name: true, type: true, isPrimary: true, balanceCents: true,
          cardDesign: true, cardNetwork: true, cardNetworkName: true },
      }),
      categoryOptions(householdId),
      periodTotals(householdId, [prev.start, start], new Date(end.getTime() + 1)),
      prisma.transaction.findMany({
        where: { account: { householdId } },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 6,
        select: { id: true, accountId: true, categoryId: true, amountCents: true,
          type: true, date: true, note: true, recurringRuleId: true },
      }),
      prisma.budget.findMany({
        where: { householdId },
        select: { id: true, categoryId: true, limitCents: true },
      }),
    ]);
  finishReads();
  const accountById = new Map(accounts.map(a => [a.id, a]));
  const categoryById = new Map(categories.map(c => [c.id, c]));
  const topCategories = topSpendingCategories(spentMap, categoryById);
  const primaryAccount = accounts.find(a => a.isPrimary) ?? null;
  const balances = { total: 0, savings: 0 };
  for (const account of accounts) {
    balances.total += account.balanceCents;
    if (account.type === "SAVINGS") balances.savings += account.balanceCents;
  }

  const savingsInput = {
    currentCents: balances.savings,
    monthlyTargetCents: household.savingsMonthlyCents,
    goalDeadline: household.savingsGoalDeadline,
    goalBaselineCents: household.savingsGoalBaselineCents,
  };

  // Month-over-month deltas. `higherIsGood` flips the colour: more income is
  // good, more spending is bad. No delta when there's no prior-month baseline
  // or the change rounds to 0%.
  const monthDelta = (
    current: number,
    previous: number,
    higherIsGood: boolean
  ): MetricDelta | undefined => {
    if (previous <= 0) return undefined;
    const pct = Math.round(((current - previous) / previous) * 100);
    if (pct === 0) return undefined;
    const up = pct > 0;
    return {
      text: fmt(t.vsLastMonth, { pct: Math.abs(pct) }),
      up,
      tone: up === higherIsGood ? "positive" : "negative",
    };
  };

  const incomeDelta = monthDelta(totals.income, prevTotals.income, true);
  const spentDelta = monthDelta(totals.expense, prevTotals.expense, false);

  const firstName = userName.split(" ")[0];
  const greeting = fmt(t.greeting, { name: firstName });
  // Split the greeting template around {name} so the name can glow.
  const greetHasName = t.greeting.includes("{name}");
  const [greetBefore, greetAfter = ""] = greetHasName
    ? t.greeting.split("{name}")
    : [greeting];
  const spendShares = topCategories.map((c) =>
    totals.expense > 0 ? c.amountCents / totals.expense : 0
  );

  return (
    <div data-dashboard-ready className="space-y-6">
      <InstallApp placement="home" />
      {/* ── Hero: balance + orbiting globe ── */}
      <section
        className="reveal relative isolate overflow-hidden rounded-3xl border bg-card/50 backdrop-blur-xl"
        style={stagger(0)}
      >
        <div className="hero-floor -z-10" />
        <div className="pointer-events-none absolute -inset-e-24 -top-24 -z-10 size-80 rounded-full bg-neon/20 blur-3xl" />
        <div className="grid grid-cols-1 items-center md:grid-cols-[1.15fr_1fr]">
          <div className="space-y-7 p-6 sm:p-8 md:p-10">
            <p className="inline-flex max-w-full items-center gap-2 rounded-full border bg-background/40 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
              <span className="live-dot size-1.5 shrink-0 rounded-full bg-neon" />
              <span className="truncate">{fmt(t.subtitle, { household: household.name })}</span>
            </p>
            <h1 className="font-display text-3xl font-bold leading-[1.05] sm:text-4xl lg:text-5xl">
              {greetBefore}
              {greetHasName && <span className="text-neon">{firstName}</span>}
              {greetAfter}
            </h1>
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
                {t.totalBalance}
              </p>
              <MoneyAmount
                cents={balances.total}
                currency={currency}
                className="font-display mt-1 block text-4xl font-bold tabular-nums sm:text-5xl lg:text-6xl"
              />
            </div>
            <Button
              size="lg"
              className="neon-glow h-11 rounded-full px-5 text-sm font-semibold transition-transform hover:scale-[1.03]"
              nativeButton={false}
              render={<Link href="/transactions?new=1" />}
            >
              <Plus className="size-4" />
              {t.addTransaction}
            </Button>
          </div>
          <div className="hero-float relative h-64 min-w-0 sm:h-80 md:h-100">
            <OrbitGlobe shares={spendShares} />
          </div>
        </div>
      </section>

      {/* ── Month at a glance ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="reveal" style={stagger(1)}>
          <TiltCard className="h-full">
            <MetricCard
              label={t.incomeThisMonth}
              value={<MoneyAmount cents={totals.income} currency={currency} />}
              icon={TrendingUp}
              tone="positive"
              delta={incomeDelta}
            />
          </TiltCard>
        </div>
        <div className="reveal" style={stagger(2)}>
          <TiltCard className="h-full">
            <MetricCard
              label={t.spentThisMonth}
              value={<MoneyAmount cents={totals.expense} currency={currency} />}
              icon={TrendingDown}
              tone="negative"
              delta={spentDelta}
            />
          </TiltCard>
        </div>
        <div className="reveal sm:col-span-2 lg:col-span-1" style={stagger(3)}>
          <PrimaryAccountCard
            account={primaryAccount}
            currency={currency}
            canEdit={canWrite(role)}
            dict={dict}
          />
        </div>
      </div>

      <div className="reveal" style={stagger(4)}>
        <Suspense fallback={<div className="h-48 rounded-2xl bg-muted motion-safe:animate-pulse" />}>
          <SavingsPanel
            input={savingsInput}
            householdId={accounts.some(a => a.type === "SAVINGS") ? householdId : null}
            currency={currency}
            canEdit={role === "OWNER"}
            dict={dict}
            locale={locale}
          />
        </Suspense>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="reveal lg:col-span-3" style={stagger(5)}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t.recentTransactions}</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/transactions" />}
              >
                {t.viewAll}
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <EmptyHint text={t.noTransactions} />
            ) : (
              <div className="-mx-2">
                {recent.map((tx, i) => (
                  <div key={tx.id} className="reveal" style={stagger(6 + i)}>
                    <TransactionRow tx={toRowData({
                      ...tx,
                      account: accountById.get(tx.accountId) ?? { name: dict.transactions.account },
                      category: tx.categoryId ? categoryById.get(tx.categoryId) ?? null : null,
                    }, currency, dict, locale)} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <div className="reveal" style={stagger(6)}>
          <TopSpendingCard
            categories={topCategories}
            totalCents={totals.expense}
            currency={currency}
            dict={dict}
          />
          </div>

          <Card className="reveal" style={stagger(7)}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{t.budgetStatus}</CardTitle>
                <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/budgets" />}>
                  {t.manage}
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {budgets.length === 0 ? (
                <EmptyHint text={t.noBudgets} />
              ) : (
                budgets.map((b) => (
                  <BudgetBar
                    key={b.id}
                    data={{
                      categoryId: b.categoryId,
                      name: categoryById.get(b.categoryId)?.name ?? dict.reports.other,
                      iconKey: categoryById.get(b.categoryId)?.icon ?? "circle",
                      spentCents: spentMap.get(b.categoryId) ?? 0,
                      limitCents: b.limitCents,
                      currency,
                    }}
                  />
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <p className="py-8 text-center text-sm text-muted-foreground">{text}</p>
  );
}

async function SavingsPanel({ input, householdId, ...props }:
  Omit<React.ComponentProps<typeof SavingsCard>, "projection"> & {
    input: Omit<Parameters<typeof buildSavingsProjection>[0], "monthlyAvgCents">;
    householdId: string | null;
  }) {
  const monthlyAvgCents = householdId ? await monthlySavingsAverage(householdId) : 0;
  return <SavingsCard {...props} projection={buildSavingsProjection({ ...input, monthlyAvgCents })} />;
}
