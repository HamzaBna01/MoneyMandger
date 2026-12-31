"use client";

import { MoneyAmount, useMoneyFormatter } from "@/components/money-visibility";
import Link from "next/link";
import { format } from "date-fns";
import { Coins, Target, ArrowRight, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatSignedCents } from "@/lib/money";
import type { SavingsProjection } from "@/lib/savings";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { fmt } from "@/lib/i18n/interpolate";
import { dateLocale } from "@/lib/i18n/date-locale";
import { cn } from "@/lib/utils";

export function SavingsCard({
  projection,
  currency,
  canEdit,
  dict,
  locale,
}: {
  projection: SavingsProjection;
  currency: string;
  canEdit: boolean;
  dict: Dictionary;
  locale: Locale;
}) {
  const displayMoney = useMoneyFormatter();
  const displaySignedMoney = useMoneyFormatter(formatSignedCents);
  const { currentCents, monthlyAvgCents, yearEndCents, goal } = projection;
  const t = dict.savings;
  const df = dateLocale(locale);
  const yearLabel = format(new Date(), "yyyy", { locale: df });

  return (
    <Card className="rounded-3xl bg-gradient-to-br from-primary/10 to-transparent">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold">
            <span className="flex size-8 items-center justify-center rounded-xl bg-primary/12 text-primary ring-1 ring-inset ring-primary/25">
              <Coins className="size-4" />
            </span>
            {t.title}
          </h1>
          {canEdit && (
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/settings?tab=household#savings-goal" />}>
              {goal ? t.editGoal : t.setGoal}
              <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Current balance + pace */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{t.inSavings}</p>
            <MoneyAmount
              cents={currentCents}
              currency={currency}
              className="font-display block text-3xl font-bold tabular-nums"
            />
          </div>
          <div className="text-end">
            <p className="text-sm text-muted-foreground">{t.pace}</p>
            <p
              className={cn(
                "text-sm font-medium tabular-nums",
                monthlyAvgCents > 0
                  ? "text-positive"
                  : monthlyAvgCents < 0
                    ? "text-negative"
                    : "text-muted-foreground"
              )}
            >
              {fmt(t.perMonth, {
                amount: displaySignedMoney(monthlyAvgCents, currency),
              })}
            </p>
          </div>
        </div>

        {/* Year-end projection */}
        <div className="rounded-xl border border-dashed border-primary/25 bg-primary/5 px-3 py-2.5 text-sm text-muted-foreground">
          {fmt(t.onPace, {
            amount: displayMoney(yearEndCents, currency),
            year: yearLabel,
          })}
        </div>

        {/* Goal progress */}
        {goal ? (
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Target className="size-4 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {fmt(t.goalLabel, {
                    amount: displayMoney(goal.monthlyTargetCents, currency),
                  })}
                </p>
                {goal.start && <p className="text-xs text-muted-foreground">
                  {dict.settings.savingsGoal.startDate} · {format(goal.start, "d MMM yyyy", { locale: df })}
                </p>}
                <p className="text-xs text-muted-foreground">
                  {fmt(t.targetBy, {
                    amount: displayMoney(goal.targetCents, currency),
                    date: format(goal.deadline, "d MMM yyyy", { locale: df }),
                  })}
                </p>
              </div>
              {goal.active && <OnTrackBadge onTrack={goal.onTrack} dict={dict} />}
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "bar-fill h-full rounded-full",
                  goal.onTrack
                    ? "bg-gradient-to-r from-positive to-neon"
                    : "bg-gradient-to-r from-warning to-negative/80"
                )}
                style={{ width: `${goal.progress * 100}%` }}
              />
            </div>
            <p className="text-xs tabular-nums text-muted-foreground">
              {goal.remainingCents > 0
                ? fmt(t.toGo, {
                    remaining: displayMoney(goal.remainingCents, currency),
                    projected: displayMoney(goal.projectedCents, currency),
                  })
                : t.goalReached}
            </p>
            {/* Warn when the monthly pace falls short of the chosen target. */}
            {goal.active && !goal.onTrack && goal.shortfallCents > 0 && (
              <p className="flex items-start gap-1.5 rounded-lg bg-warning/10 px-3 py-2 text-xs font-medium text-warning">
                <AlertTriangle className="size-4 shrink-0" />
                <span>
                  {fmt(t.behindWarning, {
                    pace: displayMoney(Math.max(0, monthlyAvgCents), currency),
                    shortfall: displayMoney(goal.shortfallCents, currency),
                  })}
                </span>
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {canEdit ? t.setGoalHint : t.noGoal}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function OnTrackBadge({ onTrack, dict }: { onTrack: boolean; dict: Dictionary }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium",
        onTrack ? "bg-positive/15 text-positive" : "bg-warning/15 text-warning"
      )}
    >
      {onTrack ? dict.savings.onTrack : dict.savings.behind}
    </span>
  );
}
