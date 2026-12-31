"use client";

import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import { useDict } from "./i18n-provider";
import { MoneyAmount, useAmountsHidden } from "./money-visibility";

export function DashboardGoal({ target, remaining, currency, canEdit, expired, upcoming }: {
  upcoming: Date | null;
  target: number;
  remaining: number;
  currency: string;
  canEdit: boolean;
  expired: boolean;
}) {
  const dict = useDict();
  const hidden = useAmountsHidden();
  const saved = target - remaining;
  const progress = target ? Math.floor(saved * 100 / target) : 0;
  const setup = !target && canEdit && !upcoming;
  return (
    <Link href={setup ? "/settings?tab=household#savings-goal" : "/savings"}
      data-slot="card" className="group min-w-0 space-y-4 rounded-3xl border bg-card p-4 transition-colors hover:border-primary/40 sm:p-6">
      <div className="flex items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Target className="size-5" />
        </span>
        <h2 className="flex-1 font-display text-lg font-bold">{dict.settings.savingsGoal.title}</h2>
        {setup && <span className="text-sm font-semibold text-primary">{expired ? dict.savings.editGoal : dict.savings.setGoal}</span>}
        <ArrowRight className="size-4 shrink-0 text-primary rtl:rotate-180" />
      </div>
      {upcoming ? <p className="text-sm text-muted-foreground">
        {dict.settings.savingsGoal.startDate} · {upcoming.toISOString().slice(0, 10)}
      </p> : target ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <bdi dir="ltr" className="font-display text-xl font-bold tabular-nums [overflow-wrap:anywhere]">
              <MoneyAmount cents={saved} currency={currency} />
              <span className="text-sm font-medium text-muted-foreground"> / <MoneyAmount cents={target} currency={currency} /></span>
            </bdi>
            {!hidden && <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-bold text-primary">{progress}%</span>}
          </div>
          <div aria-hidden className="h-2.5 overflow-hidden rounded-full bg-muted">
            {!hidden && <div className="bar-fill h-full rounded-full bg-gradient-to-r from-neon-2 to-primary" style={{ width: (saved / target * 100) + "%" }} />}
          </div>
          <div className="flex flex-wrap justify-between gap-1 text-xs text-muted-foreground">
            <span>{dict.savings.monthlyProgress}</span>
            {!hidden && (remaining ? <span>{dict.spend.savings} <bdi dir="ltr"><MoneyAmount cents={remaining} currency={currency} /></bdi></span>
              : <span className="font-semibold text-primary">{dict.savings.goalReached}</span>)}
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{expired ? dict.savings.expired : canEdit ? dict.savings.setGoalHint : dict.savings.noGoal}</p>
      )}
    </Link>
  );
}
