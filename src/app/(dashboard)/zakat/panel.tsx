"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bell, Check, MoonStar, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { MoneyAmount, MoneyInput, useAmountsHidden } from "@/components/money-visibility";
import { Button } from "@/components/ui/button";
import { centsToInput, parseToCents } from "@/lib/money";
import { calculateNisab, grams, trackerSchema, type Tracker, type Quote, type Balance } from "@/lib/nisab";
import { saveTracker } from "./actions";
import type { Hawl } from "@/lib/hawl";
import { HawlCard } from "./hawl-card";

type Field = "custom" | "assets" | "debts";

export function NisabPanel({ initial, accounts, quote, devices, supported, today, hawl, version }: {
  today: string; hawl: Hawl; version: string | null;
  initial: Tracker | null; accounts: (Balance & { name: string })[];
  quote: Quote | null; devices: boolean; supported: boolean;
}) {
  const { dict, locale } = useI18n();
  const t = dict.zakat;
  const hidden = useAmountsHidden();
  const [pending, start] = useTransition();
  const [method, setMethod] = useState<Tracker["method"]>(initial?.method ?? "gold");
  const [selected, setSelected] = useState(() => accounts.filter(a => initial?.accounts.includes(a.id)).map(a => a.id));
  const [alerts, setAlerts] = useState(initial?.alerts ?? false);
  const [startDate, setStartDate] = useState(hawl.start ?? "");
  const [reset, setReset] = useState(hawl.reset);
  const [reminders, setReminders] = useState(hawl.reminders);
  const [dirty, setDirty] = useState(false);
  const prefill = (key: Field) => initial?.[key] ? centsToInput(initial[key]) : "";
  const [fields, setFields] = useState({ assets: prefill("assets"), debts: prefill("debts"), custom: prefill("custom") });
  const cents = (key: Field) => !fields[key] ? 0 : /^\d{1,10}([.,]\d{1,2})?$/.test(fields[key]) ? parseToCents(fields[key]) : NaN;
  const settings = { method, accounts: selected, alerts, custom: method === "custom" ? cents("custom") : 0,
    assets: cents("assets"), debts: cents("debts") };
  const valid = trackerSchema.safeParse(settings).success;
  const { wealth, threshold, reached, estimate } = calculateNisab(settings, accounts, quote);
  const rate = valid && threshold ? Math.min(100, Math.floor(100 * wealth / threshold)) : 0;
  const amount = (value: number) => <bdi><MoneyAmount cents={value} currency="MAD" /></bdi>;
  if (!supported) return <p>{t.mad}</p>;

  function save(value: Tracker | null) {
    start(async () => {
      try {
        if (await saveTracker(value, { start: startDate || null, reset, reminders }, version)) {
          if (value) toast.success(t.saved);
        } else toast.error(dict.common.couldNotUpdate);
      } catch {
        toast.error(dict.common.couldNotUpdate);
      }
    });
  }
  function field(key: Field) {
    return <label className="grid min-w-0 gap-2 text-sm font-medium">
      {key === "custom" ? t.threshold : t[key]} (MAD)
      <MoneyInput className="h-11 rounded-xl text-base" dir="ltr" placeholder="0" maxLength={13}
        value={fields[key]} onChange={e => setFields({ ...fields, [key]: e.target.value })}
        aria-invalid={!Number.isFinite(cents(key)) || (key === "custom" && !cents(key))} />
    </label>;
  }

  return <form className="mx-auto max-w-4xl space-y-5" onChange={e => {
    if (e.target.closest("form") === e.currentTarget) setDirty(true);
  }} onSubmit={e => {
    e.preventDefault();
    if (valid) save(settings);
    else toast.error(t.invalid);
  }}>
    <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight"><MoonStar className="text-primary" />{t.title}</h1>
    <section aria-live="polite" className="relative isolate overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card p-5 shadow-sm sm:p-8">
      <svg aria-hidden viewBox="-105 -105 210 210" className="pointer-events-none absolute -end-14 -top-20 -z-10 size-72 text-primary opacity-15" fill="none" stroke="currentColor" strokeWidth=".6">
        {Array.from({ length: 16 }, (_, i) => <g key={i} transform={`rotate(${i * 22.5})`}>
          <path d="M0 0 30 -50 0 -100 -30 -50Z M0 0 12 -50 0 -75 -12 -50Z" />
        </g>)}
      </svg>
      <p className="text-sm font-medium text-muted-foreground">{t.wealth}</p>
      <div className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{valid ? amount(wealth) : "—"}</div>
      {valid && threshold ? <>
        <div className="mt-6 flex flex-wrap justify-between gap-2 text-sm font-medium">
          <span>{t.threshold} · {amount(threshold)}</span>
          {reached ? <span className="flex items-center gap-1 font-semibold text-primary"><Check size={16}/>{t.reached}</span> : !hidden && <span>{rate}%</span>}
        </div>
        {!hidden && <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-primary/10">
          <div className="h-full rounded-full bg-primary motion-safe:transition-[width]" style={{ width: rate + "%" }} />
        </div>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          {reached ? t.estimate : t.left}
          <strong className="text-lg">{amount(reached ? estimate : threshold - wealth)}</strong>
        </div>
      </> : <p className="mt-4 text-sm">{valid ? t.unavailable : t.invalid}</p>}
      <p className="mt-3 max-w-xl text-xs leading-relaxed text-muted-foreground">{t.note}</p>
    </section>

    <HawlCard hawl={hawl} today={today} version={version} start={startDate} setStart={setStartDate}
      reset={reset} setReset={setReset}
      dirty={!initial || dirty || method !== initial.method} />
    <div className="grid items-start gap-4 md:grid-cols-2">
      <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-semibold"><SlidersHorizontal size={17} className="text-primary"/>{t.method}</h2>
        <div className="grid grid-cols-3 gap-2">
          {(["gold","silver","custom"] as const).map(key =>
            <button key={key} type="button" aria-pressed={method === key} onClick={() => setMethod(key)}
              className="grid min-h-16 place-content-center gap-0.5 rounded-2xl border text-sm font-semibold hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary">
              {t[key]}{key !== "custom" && <small dir="ltr">{grams[key]} g</small>}
            </button>)}
        </div>
        {method === "custom" ? field("custom") : quote && <div className="space-y-2 text-sm">
          <div className="flex flex-wrap justify-between gap-1">{t.price}<strong>{amount(quote[method])}</strong></div>
          <p className="text-xs text-muted-foreground">{t.daily} · {new Intl.DateTimeFormat(locale === "ary" ? "ar-MA" : locale, { dateStyle: "medium", timeZone: "Africa/Casablanca" }).format(quote.asOf)}</p>
          <p dir="ltr" className="text-xs text-muted-foreground underline-offset-2"><a className="underline" href="https://gold-api.com/">Gold API</a> · <a className="underline" href="https://www.exchangerate-api.com/">ExchangeRate-API</a></p>
        </div>}
      </section>
      <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-5">
        <h2 className="font-semibold">{t.accounts}</h2>
        <p className="text-sm text-muted-foreground">{t.select}</p>
        <div className="divide-y">{accounts.map(a =>
          <label key={a.id} className="flex min-h-12 cursor-pointer flex-wrap items-center gap-2 py-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={selected.includes(a.id)}
              onChange={e => setSelected(e.target.checked ? [...selected, a.id] : selected.filter(id => id !== a.id))} />
            <span className="min-w-0 flex-1 truncate">{a.name}</span>{amount(Math.max(0,a.balanceCents))}
          </label>)}</div>
        {field("assets")}{field("debts")}
      </section>
    </div>
    <section className="space-y-3 rounded-3xl border bg-card p-4 sm:p-5">
      <label className="flex items-center gap-3 text-sm"><Bell size={18} className="shrink-0 text-primary"/>{t.alerts}
        <input type="checkbox" className="ms-auto size-5 shrink-0 accent-primary" checked={alerts} onChange={e => setAlerts(e.target.checked)}/>
      </label>
      <label className="flex items-center gap-3 text-sm"><Bell size={18} className="shrink-0 text-primary"/>{t.remind}
        <input type="checkbox" className="ms-auto size-5 shrink-0 accent-primary" checked={reminders} onChange={e => setReminders(e.target.checked)}/>
      </label>
      {(alerts || reminders) && !devices && <Link href="/credits?reminders=1" className="block text-sm text-primary underline">{t.enable}</Link>}
      <Button type="submit" className="h-11 w-full rounded-full" disabled={pending}>{pending ? dict.common.loading : dict.common.save}</Button>
      {initial && <Button type="button" variant="ghost" className="w-full text-muted-foreground" disabled={pending}
        onClick={() => { if (window.confirm(t.confirm)) save(null); }}>{t.stop}</Button>}
    </section>
  </form>;
}
