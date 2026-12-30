import { timeReads } from "@/lib/performance";
import { Suspense } from "react";
import { categoryOptions } from "@/lib/household-options";
import Link from "next/link";
import { TrendingUp, TrendingDown, Plus, ArrowRight } from "lucide-react";
import { requireHousehold, canWrite } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { monthRange, previousMonthRange } from "@/lib/dates";
import {
  periodTotals,
  topSpendingCategories,
} from "@/lib/queries";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { fmt } from "@/lib/i18n/interpolate";
import { MetricCard, type MetricDelta } from "@/components/metric-card";
import { postDashboardRules } from "@/lib/recurring";
import { SpendingPanel } from "@/components/spending-panel";
import { PrimaryAccountCard } from "@/components/primary-account-card";
import { budgetUsage } from "@/lib/budgets";
import { BudgetBar } from "@/components/budget-bar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrbitGlobe } from "@/components/fx/orbit-globe";
import { MoneyAmount } from "@/components/money-visibility";

/** Staggered entrance order for `.reveal` elements. */
const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

export default async function DashboardPage() {
  const { householdId, household, userName, userId, role } = await requireHousehold();
  const currency = household.baseCurrency;
  const { start, end, key } = monthRange();
  const prev = previousMonthRange(key);
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const t = dict.dashboard;

  // Share the same account and category lookups across all dashboard widgets.
  const finishReads = timeReads("dashboard");
  const posted = postDashboardRules(householdId);
  const [accounts, categories, { totals: [prevTotals, totals], spent: spentMap }, budgets] =
    await Promise.all([
      posted.then(() => prisma.account.findMany({
        where: { householdId },
        select: { id: true, name: true, type: true, isPrimary: true, balanceCents: true,
          cardDesign: true, cardNetwork: true, cardNetworkName: true },
      })),
      categoryOptions(householdId),
      posted.then(() => periodTotals(householdId, [prev.start, start], new Date(end.getTime() + 1))),
      prisma.budget.findMany({
        where: { householdId },
        select: { id: true, categoryId: true, limitCents: true },
      }),
    ]);
  finishReads();
  const categoryById = new Map(categories.map(c => [c.id, c]));
  const topCategories = topSpendingCategories(spentMap, categoryById);
  const primaryAccount = accounts.find(a => a.isPrimary) ?? null;
  const total = accounts.reduce((sum, account) => sum + account.balanceCents, 0);
  const alerts = budgets
    .map(b => ({ ...b, spentCents: spentMap.get(b.categoryId) ?? 0 }))
    .filter(b => b.limitCents > 0 && budgetUsage(b.spentCents, b.limitCents).status !== "onTrack")
    .sort((a, b) => b.spentCents / b.limitCents - a.spentCents / a.limitCents);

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
    <div data-dashboard-ready className="space-y-4 sm:space-y-5">
      <section className="reveal relative isolate flex min-h-36 items-center overflow-hidden md:max-lg:flex-col md:max-lg:items-start md:max-lg:gap-3 rounded-3xl border bg-card/60 px-4 py-5 sm:min-h-44 sm:px-7">
        <div className="hero-floor -z-10" />
        <div className="hero-float absolute end-0 top-1/2 -z-10 h-36 w-[39%] -translate-y-1/2 sm:end-2 sm:h-44 sm:w-48 xl:end-6 xl:h-48 xl:w-56">
          <OrbitGlobe shares={spendShares} />
        </div>
        <div className="w-[65%] min-w-0 sm:w-[58%] lg:w-[44%] xl:w-[55%]">
          <h1 className="mb-4 text-sm font-semibold leading-snug [overflow-wrap:anywhere] sm:text-xl">
            {greetBefore}{greetHasName && <span className="text-neon">{firstName}</span>}{greetAfter}
          </h1>
          <p className="text-xs font-medium text-muted-foreground">{t.totalBalance}</p>
          <bdi dir="ltr" className="mt-1 block font-display text-xl font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] min-[370px]:text-2xl sm:text-3xl">
            <MoneyAmount cents={total} currency={currency} />
          </bdi>
        </div>
        <Button className="hidden h-11 rounded-full px-5 md:inline-flex" nativeButton={false}
          render={<Link href="/transactions?new=1" />}>
          <Plus className="size-4" />{t.addTransaction}
        </Button>
      </section>

      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="contents lg:grid lg:min-w-0 lg:gap-5">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            <MetricCard label={t.incomeThisMonth} icon={TrendingUp} tone="positive"
              value={<MoneyAmount cents={totals.income} currency={currency} />} delta={incomeDelta} />
            <MetricCard label={t.spentThisMonth} icon={TrendingDown} tone="negative"
              value={<MoneyAmount cents={totals.expense} currency={currency} />} delta={spentDelta} />
          </div>
          <Suspense fallback={<div className="h-80 rounded-3xl bg-muted motion-safe:animate-pulse" />}>
            <SpendingPanel household={household} userId={userId} accounts={accounts} canEditGoal={role === "OWNER"} />
          </Suspense>
        </div>
        <div className="contents lg:grid lg:min-w-0 lg:gap-5">
          {(primaryAccount || canWrite(role)) && (
            <div className="reveal mx-auto w-full max-w-md" style={stagger(1)}>
              <PrimaryAccountCard account={primaryAccount} currency={currency} canEdit={canWrite(role)} dict={dict} />
            </div>
          )}
          {alerts.length > 0 && (
            <Card className="min-w-0 rounded-3xl">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <CardTitle>{t.budgetStatus}</CardTitle>
                  <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/budgets" />}>
                    {t.manage}
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {alerts.map((b) => (
                  <BudgetBar
                    key={b.id}
                    data={{
                      categoryId: b.categoryId,
                      name: categoryById.get(b.categoryId)?.name ?? dict.reports.other,
                      iconKey: categoryById.get(b.categoryId)?.icon ?? "circle",
                      spentCents: b.spentCents,
                      limitCents: b.limitCents,
                      currency,
                    }}
                  />
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
