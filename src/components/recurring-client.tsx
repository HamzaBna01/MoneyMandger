"use client";

import { MoneyValue } from "@/components/money-visibility";
import { useState, useTransition } from "react";
import { Plus, Play, Loader2, CalendarDays, ChevronRight, Repeat2, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/category-icon";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  RecurringDialog,
  type RecurringInitial,
} from "@/components/recurring-dialog";
import type {
  AccountOption,
  CategoryOption,
} from "@/components/transaction-dialog";
import { useDict } from "@/components/i18n-provider";
import { fmt } from "@/lib/i18n/interpolate";
import { runRecurringNow } from "@/app/(dashboard)/recurring/actions";

export interface RecurringView {
  id: string;
  iconKey: string;
  title: string;
  dateLabel: string;
  account: string;
  amountCents: number;
  type: "INCOME" | "EXPENSE";
  currency: string;
  due: boolean;
  edit: RecurringInitial;
}

interface ScheduleDay {
  key: string;
  label: string;
  day: string;
  fullDate: string;
  ids: string[];
  income: number;
  spending: number;
}

export function RecurringClient({
  week, currency, editable,
  rules,
  accounts,
  categories,
}: {
  week: ScheduleDay[];
  currency: string;
  editable: boolean;
  rules: RecurringView[];
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringInitial | null>(null);
  const [running, startRun] = useTransition();
  const dict = useDict();
  const t = dict.recurring;

  const dueCount = rules.filter((r) => r.due).length;

  const [date, setDate] = useState<string | null>(null);
  const selected = week.find(d => d.key === date);
  const dates = selected ? [selected] : week;
  const visible = selected ? rules.filter(rule => selected.ids.includes(rule.id)) : rules;
  const groups = new Map<string, RecurringView[]>();
  for (const rule of visible) {
    const key = selected?.fullDate ?? rule.dateLabel;
    const group = groups.get(key) ?? [];
    group.push(rule);
    groups.set(key, group);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.subtitle}</p>
        </div>
        {editable && (
          <Button className="h-11 w-full rounded-xl px-5 font-semibold sm:w-auto"
            onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus /> {t.add}
          </Button>
        )}
      </header>

      <section className="grid min-w-0 items-center gap-6 overflow-hidden rounded-3xl border bg-linear-to-br from-[var(--hero-start)] to-[var(--hero-end)] p-4 text-white shadow-lg shadow-black/10 sm:p-6 xl:grid-cols-[2fr_3fr] xl:gap-10">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarDays className="size-5 text-[color:var(--light)]" />{selected?.fullDate ?? t.week}
          </h2>
          <dl className="mt-5 grid grid-cols-2 divide-x divide-white/15">
            {([
              ["income", dict.reports.income, ArrowDownLeft, "text-[color:var(--light)]"],
              ["spending", dict.reports.expense, ArrowUpRight, "text-rose-300"],
            ] as const).map(([key, label, Icon, color]) => (
              <div key={key} className="min-w-0 first:pe-2 last:ps-4">
                <dt className="flex items-center gap-1.5 text-xs text-white/80">
                  <Icon className={cn("size-4", color)} />{label}
                </dt>
                <dd className="mt-1 font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-xl">
                  <bdi dir="ltr"><MoneyValue>{formatCents(dates.reduce((sum, d) => sum + d[key], 0), currency)}</MoneyValue></bdi>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="grid min-w-0 grid-cols-7 gap-1 sm:gap-2">
          {week.map((day, i) => (
            <button key={day.key} type="button" aria-pressed={day === selected}
              aria-label={day.fullDate + " · " + fmt(t.scheduled, { count: day.ids.length })}
              onClick={() => setDate(day === selected ? null : day.key)}
              className={cn("flex min-w-0 flex-col items-center gap-1 rounded-2xl bg-white/7 py-3 transition-colors hover:bg-white/15 aria-pressed:bg-[var(--light)] aria-pressed:text-[color:var(--hero-end)]",
                i === 0 && "ring-1 ring-inset ring-[var(--light)]/70")}>
              <span className="w-full truncate text-[10px] opacity-85 sm:text-xs">{day.label}</span>
              <span className="text-base font-semibold sm:text-xl">{day.day}</span>
              <span className="flex h-1.5 gap-1" aria-hidden>
                {day.income > 0 && <span className={cn("size-1.5 rounded-full", selected === day ? "bg-[var(--ink)]" : "bg-[var(--light)]")} />}
                {day.spending > 0 && <span className={cn("size-1.5 rounded-full", selected === day ? "bg-rose-700" : "bg-rose-300")} />}
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold tracking-tight">{selected ? t.scheduledTitle : t.rules}</h2>
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">{visible.length}</span>
          {selected && <button className="py-2 text-sm font-medium text-primary hover:underline" onClick={() => setDate(null)}>{dict.dashboard.viewAll}</button>}
        </div>
        {editable && rules.length > 0 && (
          <Button variant="outline" className="h-10 rounded-xl" disabled={running}
            onClick={() =>
              startRun(async () => {
                const res = await runRecurringNow();
                if (res.ok) {
                  toast.success(
                    res.created
                      ? fmt(
                          res.created === 1 ? t.toast.postedOne : t.toast.postedOther,
                          { count: res.created }
                        )
                      : t.toast.nothingDue
                  );
                } else {
                  toast.error(res.error ?? t.toast.couldNotRun);
                }
              })
            }
          >
            {running ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Play className="size-4" />
            )}
            {t.runDueNow}
          </Button>
        )}
      </div>
      {dueCount > 0 && <p className="text-sm font-semibold text-warning">{fmt(t.dueNow, { count: dueCount })}</p>}

      {visible.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed bg-card px-5 py-12 text-center">
          <Repeat2 className="size-12 rounded-2xl bg-primary/10 p-3 text-primary" />
          <p className="text-sm font-medium">{selected ? t.emptyDay : t.empty}</p>
        </div>
      )}

      {Array.from(groups, ([label, items]) => (
        <section key={label} className="overflow-hidden rounded-2xl border bg-card">
          <h3 className="flex items-center gap-2 bg-primary/7 px-4 py-2.5 text-xs font-semibold text-primary">
            <CalendarDays className="size-4" /> {label}
          </h3>
          <div className="divide-y">
            {items.map(r => (
              <button key={r.id} type="button" disabled={!editable}
                onClick={() => { setEditing(r.edit); setOpen(true); }}
                className="flex w-full items-center gap-2.5 px-3 py-4 text-start transition-colors enabled:hover:bg-accent sm:gap-4 sm:px-5">
                <CategoryIcon icon={r.iconKey} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold sm:text-base">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground sm:text-sm">
                    {r.account} · {t.cadence[r.edit.cadence]}
                  </span>
                </span>
                <span className="flex max-w-[43%] flex-col items-end gap-1">
                  <bdi dir="ltr" className={cn("text-sm font-semibold tabular-nums [overflow-wrap:anywhere] sm:text-base",
                    r.type === "INCOME" ? "text-positive-strong dark:text-positive" : "text-negative")}>
                    <MoneyValue>{r.type === "INCOME" ? "+" : "-"}{formatCents(r.amountCents, currency)}</MoneyValue>
                  </bdi>
                  {r.due && (!selected || r.edit.nextRun === selected.key) && (
                    <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">{t.dueBadge}</span>
                  )}
                </span>
                {editable && <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />}
              </button>
            ))}
          </div>
        </section>
      ))}

      {open && (
        <RecurringDialog
          open
          onOpenChange={setOpen}
          accounts={accounts}
          categories={categories}
          initial={editing}
        />
      )}
    </div>
  );
}
