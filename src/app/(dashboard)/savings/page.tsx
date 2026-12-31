import Link from "next/link";
import { ArrowRight, PiggyBank } from "lucide-react";
import { SavingsCard } from "@/components/savings-card";
import { MoneyAmount } from "@/components/money-visibility";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";
import { goalSavings, monthlySavingsAverage } from "@/lib/queries";
import { postDashboardRules } from "@/lib/recurring";
import { buildSavingsProjection } from "@/lib/savings";
import { requireHousehold } from "@/lib/session";

export default async function SavingsPage() {
  const { householdId, household, role } = await requireHousehold();
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  await postDashboardRules(householdId);
  const { savingsGoalStart: start, savingsGoalDeadline: end } = household;
  const [accounts, monthlyAvgCents, goalNetCents] = await Promise.all([
    prisma.account.findMany({
      where: { householdId, type: "SAVINGS" },
      select: { id: true, name: true, balanceCents: true },
      orderBy: { balanceCents: "desc" },
    }),
    monthlySavingsAverage(householdId),
    start && end ? goalSavings(householdId, start, end) : undefined,
  ]);
  const currency = household.baseCurrency;
  const projection = buildSavingsProjection({
    currentCents: accounts.reduce((sum, a) => sum + a.balanceCents, 0),
    monthlyAvgCents,
    monthlyTargetCents: household.savingsMonthlyCents,
    goalDeadline: household.savingsGoalDeadline,
    goalStart: start,
    goalNetCents,
    goalBaselineCents: household.savingsGoalBaselineCents,
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <SavingsCard projection={projection} currency={currency} canEdit={role === "OWNER"} dict={dict} locale={locale} />
      <section className="rounded-3xl border bg-card p-5">
        <Link href="/accounts" className="flex items-center justify-between gap-2 font-semibold hover:text-primary">
          {dict.accounts.title}<ArrowRight className="size-4 rtl:rotate-180" />
        </Link>
        {accounts.length ? (
          <ul className="mt-2 divide-y">
            {accounts.map(account => (
              <li key={account.id} className="flex items-center gap-3 py-3">
                <PiggyBank className="size-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">{account.name}</span>
                <bdi dir="ltr" className="font-semibold tabular-nums"><MoneyAmount cents={account.balanceCents} currency={currency} /></bdi>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-muted-foreground">{dict.savings.noAccounts}</p>}
      </section>
    </div>
  );
}
