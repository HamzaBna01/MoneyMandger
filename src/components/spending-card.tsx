"use client";

import { useState, useSyncExternalStore } from "react";
import { addDays, format, parseISO } from "date-fns";
import { CalendarDays, ChevronDown, ShieldCheck, TriangleAlert } from "lucide-react";
import { useI18n } from "./i18n-provider";
import { MoneyAmount, useAmountsHidden } from "./money-visibility";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { dateLocale } from "@/lib/i18n/date-locale";
import { fmt } from "@/lib/i18n/interpolate";
import { spendingEstimate, spendingWindow, type spendingPlan } from "@/lib/safe-to-spend";

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("payday-change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("payday-change", listener);
  };
}

export function SpendingCard({ plan, currency, todayKey, preferenceKey }: {
  plan: ReturnType<typeof spendingPlan>; currency: string; todayKey: string; preferenceKey: string;
}) {
  const { dict, locale } = useI18n();
  const t = dict.spend;
  const hidden = useAmountsHidden();
  const [temporaryPayday, setTemporaryPayday] = useState<number | null>(null);
  const savedPayday = useSyncExternalStore(subscribe, () => {
    try { return Number(localStorage.getItem(preferenceKey)); } catch { return 0; }
  }, () => 0);
  const payday = temporaryPayday ?? savedPayday;
  const today = parseISO(todayKey);
  const days = spendingWindow(today, payday);
  const end = format(addDays(today, days - 1), "d MMM", { locale: dateLocale(locale) });
  const { bills, debt, available, shortfall, perDay } = spendingEstimate(plan, days);
  const choices = [t.monthEnd, ...Array.from({ length: 31 }, (_, i) => fmt(t.day, { day: i + 1 }))];
  const segments = [
    { name: t.available, amount: available, color: "var(--primary)" },
    { name: t.bills, amount: bills, color: "var(--chart-2)" },
    { name: t.debt, amount: debt, color: "var(--warning)" },
    { name: t.savings, amount: plan.savings, color: "var(--chart-3)" },
  ];
  const money = (cents: number) => <bdi dir="ltr" className="tabular-nums"><MoneyAmount cents={cents} currency={currency} /></bdi>;

  return (
    <section data-slot="card" aria-labelledby="spending-title" className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-3xl border border-primary/25 bg-card p-4 sm:p-6 lg:min-h-88">
      <div aria-hidden className="pointer-events-none absolute -end-12 -top-36 -z-10 size-80 rounded-full bg-primary/20 blur-3xl" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="spending-title" className="flex items-center gap-2 font-display text-lg font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="size-5" /></span>
          {t.title}
        </h2>
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <CalendarDays className="size-4" />{fmt(t.through, { date: end, days })}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 sm:mt-6">
        <p className="min-w-0 font-display text-[2rem] font-bold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-[2.65rem]">{money(available)}</p>
        {shortfall && !hidden ? (
          <p className="flex flex-wrap items-center gap-1.5 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive">
            <TriangleAlert className="size-4" />{t.shortfall} {money(shortfall)}
          </p>
        ) : (
          <p className="rounded-xl bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">{money(perDay)} {t.daily}</p>
        )}
      </div>
      <div aria-hidden className="mt-5 flex h-3 gap-1 overflow-hidden rounded-full bg-muted">
        {!hidden && segments.filter(s => s.amount > 0).map(s => (
          <span key={s.name} style={{ flex: s.amount, background: s.color }} className="rounded-full" />
        ))}
      </div>
      <dl className="mt-4 mb-4 grid grid-cols-2 gap-3 sm:mb-6 sm:gap-5">
        {segments.map(s => (
          <div key={s.name}>
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} />{s.name}
            </dt>
            <dd className="mt-1 break-words text-sm font-semibold">{money(s.amount)}</dd>
          </div>
        ))}
      </dl>
      {plan.undated > 0 && (
        <p className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium">
          <TriangleAlert className="size-4 text-warning" />{t.undated} {money(plan.undated)}
        </p>
      )}
      <details className="group mt-auto border-t">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 pt-3 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
          {t.details}<ChevronDown className="size-4 group-open:rotate-180" />
        </summary>
        <div className="mt-3 space-y-3 rounded-2xl bg-muted/60 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="payday">{t.payday}</label>
            <Select value={String(choices[payday] ? payday : 0)} items={choices.map((label, i) => ({ label, value: String(i) }))}
              onValueChange={value => {
                if (!value) return;
                try {
                  localStorage.setItem(preferenceKey, value);
                  setTemporaryPayday(null);
                  window.dispatchEvent(new Event("payday-change"));
                } catch {
                  setTemporaryPayday(Number(value));
                }
              }}>
              <SelectTrigger id="payday" className="min-w-36 rounded-xl bg-popover data-[size=default]:h-11"><SelectValue /></SelectTrigger>
              <SelectContent>{choices.map((label, i) => <SelectItem key={i} value={String(i)}>{label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <p className="flex flex-wrap justify-between gap-2 font-semibold">{t.balance} {money(plan.balance)}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{t.explanation}</p>
        </div>
      </details>
    </section>
  );
}
