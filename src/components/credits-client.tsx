"use client";

import dynamic from "next/dynamic";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Bell, BellRing, CalendarDays, Check, ChevronRight, HandCoins, History, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyAmount } from "@/components/money-visibility";
import { useDict } from "@/components/i18n-provider";
import { outstandingBalances, type CreditDirection, type CreditStatus } from "@/lib/credits";
import { cn } from "@/lib/utils";
import type { ReminderSettings } from "./device-notifications";
import { CreditReminders } from "./credit-reminders";
import type { CreditMode } from "./credit-dialog";

export interface CreditAccount {
  id: string;
  currency: string;
  name: string;
  isPrimary: boolean;
  balanceCents: number;
}

export interface CreditView {
  accountId: string | null;
  version: string;
  id: string;
  contactName: string;
  direction: CreditDirection;
  description: string | null;
  totalCents: number;
  paidCents: number;
  status: CreditStatus;
  currency: string;
  dueDate?: string;
  dueLabel?: string;
  dueToday: boolean;
  upcoming: boolean;
}

const CreditDialog = dynamic(() => import("./credit-dialog").then(m => m.CreditDialog));

const filters = ["open", "overdue", "settled"] as const;
type Filter = typeof filters[number];

function CreditOverview({ credits, currency }: { credits: CreditView[]; currency: string }) {
  const t = useDict().credits;
  const balances = outstandingBalances(credits, currency);
  return (
    <section aria-label={t.remaining} className="relative isolate flex min-h-44 items-center overflow-hidden rounded-3xl border border-primary/20 bg-linear-to-br from-[var(--hero-start)] to-[var(--hero-end)] text-white shadow-lg shadow-black/10 sm:min-h-48">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_20%,var(--hero-haze),transparent_62%)] rtl:-scale-x-100" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[repeating-radial-gradient(ellipse_at_88%_134%,transparent_0_9px,var(--etch)_10px,transparent_11px_17px)] mask-l-from-15% rtl:-scale-x-100" />
      <dl className="grid min-w-0 flex-1 gap-4 py-5 ps-5 sm:ps-8 md:grid-cols-2 md:items-start md:gap-6">
        {(["LENT", "BORROWED"] as const).map(key => {
          const incoming = key === "LENT";
          const Arrow = incoming ? ArrowDownLeft : ArrowUpRight;
          return (
            <div key={key} className="min-w-0 md:last:border-s md:last:border-white/20 md:last:ps-6">
              <dt className="flex items-center gap-2 text-[13px] font-medium text-white/90 sm:text-sm">
                <Arrow className={cn("size-6 shrink-0 rounded-full p-1", incoming ? "bg-[var(--light)] text-[color:var(--hero-end)]" : "bg-[#ffd38a] text-[#663909]")} />
                {incoming ? t.receivable : t.payable}
              </dt>
              {balances.map(balance => (
                <dd key={balance.currency} className="mt-1 text-[clamp(1.15rem,5.6vw,1.55rem)] leading-tight font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] xl:text-3xl">
                  <bdi dir="ltr"><MoneyAmount cents={balance[key]} currency={balance.currency} /></bdi>
                </dd>
              ))}
            </div>
          );
        })}
      </dl>
      <div aria-hidden className="me-[3%] w-[38%] max-w-60 self-stretch palette-art bg-[url(/credit-scale.svg)] bg-contain bg-center bg-no-repeat sm:my-3 md:w-[27%] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-90 motion-safe:duration-500" />
    </section>
  );
}

function CreditProgress({ credit }: { credit: CreditView }) {
  const t = useDict().credits;
  const paid = credit.status === "PAID";
  const percent = Math.min(100, Math.floor((credit.paidCents * 100) / credit.totalCents));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{paid ? t.total : t.remaining}</p>
          <bdi dir="ltr" className="text-xl font-bold tracking-tight tabular-nums [overflow-wrap:anywhere]">
            <MoneyAmount cents={paid ? credit.totalCents : credit.totalCents - credit.paidCents} currency={credit.currency} />
          </bdi>
        </div>
        <span className="mb-1 text-xs font-semibold text-muted-foreground">{t.paid} <bdi dir="ltr">{percent === 0 && credit.paidCents > 0 ? "<1" : percent}%</bdi></span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500 motion-safe:starting:w-0!",
          paid || credit.direction === "LENT" ? "bg-primary" : "bg-warning")} style={{ width: percent + "%" }} />
      </div>
    </div>
  );
}

function CreditCard({ credit, editable, open }: {
  credit: CreditView; editable: boolean; open: (mode: CreditMode) => void;
}) {
  const t = useDict().credits;
  const lent = credit.direction === "LENT";
  const paid = credit.status === "PAID";
  const overdue = credit.status === "OVERDUE";
  const initials = credit.contactName.split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase();
  return (
    <li className="flex min-w-0 flex-col justify-between gap-4 rounded-3xl border bg-popover/95 p-4 shadow-[0_12px_32px_-25px_var(--shadow-tint)] transition-colors hover:border-primary/25 sm:p-5">
      <div className="flex items-center gap-2 min-[365px]:gap-2.5">
        <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-2xl text-sm font-bold min-[365px]:size-11",
          lent ? "bg-primary/12 text-primary" : "bg-warning/15 text-amber-800 dark:text-warning")}>{initials}</span>
        <div className="min-w-0 flex-1">
          <h2 dir="auto" className="line-clamp-2 font-semibold leading-tight [overflow-wrap:anywhere]">{credit.contactName}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {lent ? t.direction.lent : t.direction.borrowed}
            {credit.description && <> · <bdi>{credit.description}</bdi></>}
          </p>
        </div>
        <span className={cn("flex max-w-[40%] items-center gap-1 rounded-full px-2.5 py-1 text-center text-xs font-semibold",
          overdue ? "bg-negative/10 text-destructive" : paid ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
          {paid && <Check className="size-3.5" />}{t.statuses[credit.status]}
        </span>
      </div>
      <CreditProgress credit={credit} />
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-t pt-2 text-xs">
        <span className={cn("flex min-h-9 items-center gap-1.5 text-muted-foreground", overdue && "text-destructive")}>
          {credit.upcoming ? <BellRing className="size-3.5 text-primary" /> : <CalendarDays className="size-3.5" />}
          {credit.dueToday && !paid ? t.today : credit.dueLabel ? t.due + " " + credit.dueLabel : t.noDue}
        </span>
        <button type="button" aria-haspopup="dialog" onClick={() => open("details")}
          className="flex min-h-10 cursor-pointer items-center gap-1 rounded-lg font-semibold text-primary hover:underline">
          <History className="size-3.5" />{t.details}<ChevronRight className="size-3.5 rtl:rotate-180" />
          <span className="sr-only">{credit.contactName}</span>
        </button>
      </div>
      {editable && !paid && (
        <Button aria-haspopup="dialog" className="-mt-2 h-11 w-full rounded-2xl bg-primary/10 font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
          onClick={() => open("payment")}>
          <Plus className="size-4" />{t.recordPayment}<span className="sr-only">{credit.contactName}</span>
        </Button>
      )}
    </li>
  );
}

export function CreditsClient({ credits, accounts, currency, editable, reminders }: {
  reminders: ReminderSettings;
  accounts: CreditAccount[];
  credits: CreditView[]; currency: string; editable: boolean;
}) {
  const t = useDict().credits;
  const [showReminders, setShowReminders] = useState(reminders.open);
  const upcoming = credits.filter(c => c.upcoming);
  const ReminderIcon = upcoming.length ? BellRing : Bell;
  const [dialog, setDialog] = useState<{ mode: CreditMode; credit?: CreditView } | null>(null);
  const [filter, setFilter] = useState<Filter>("open");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = credits.filter(c => [c.contactName, c.description, c.direction === "LENT" ? t.direction.lent : t.direction.borrowed]
    .some(value => value?.toLowerCase().includes(needle)));
  const groups = {
    open: matches.filter(c => c.status !== "PAID"),
    overdue: matches.filter(c => c.status === "OVERDUE"),
    settled: matches.filter(c => c.status === "PAID"),
  };

  return (
    <div className="space-y-5 pb-4 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight min-[375px]:text-[1.75rem] sm:text-3xl">{t.title}</h1>
        <div className="flex items-center gap-2">
          <button type="button" aria-haspopup="dialog" onClick={() => setShowReminders(true)}
            title={t.reminders.title}
            className="relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border bg-popover text-primary hover:bg-primary/10">
            <ReminderIcon className="size-5" />
            <span className="sr-only">{t.reminders.title}</span>
            {upcoming.length > 0 && (
              <span className="absolute -end-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-xs leading-5 font-bold text-primary-foreground">
                {upcoming.length}
              </span>
            )}
          </button>
          {editable && <Button className="h-11 rounded-full px-3 text-xs font-semibold shadow-sm min-[375px]:px-4 min-[375px]:text-sm sm:px-5"
            aria-haspopup="dialog" onClick={() => setDialog({ mode: "edit" })}><Plus className="size-4.5" />{t.add}</Button>}
        </div>
      </header>
      <CreditOverview credits={credits} currency={currency} />

      {credits.length > 0 && (
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <fieldset aria-label={t.title} className="flex min-w-0 flex-1 rounded-full bg-muted p-1 ring-1 ring-border/60 md:max-w-lg">
            {filters.map(key => (
              <label key={key} className={cn(
                "flex min-h-10 flex-auto cursor-pointer items-center justify-center gap-1 rounded-full px-1 text-xs font-semibold transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring min-[380px]:gap-1.5 sm:text-sm",
                filter === key ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}>
                <input type="radio" name="credit-filter" value={key} checked={filter === key} onChange={() => setFilter(key)} className="sr-only" />
                {t[key]}
                <span className={cn("rounded-full bg-current/10 px-1.5 py-0.5 text-[11px] tabular-nums",
                  key === "overdue" && groups.overdue.length > 0 && filter !== key && "bg-negative/10 text-destructive")}>{groups[key].length}</span>
              </label>
            ))}
          </fieldset>
          <div className="relative flex items-center md:w-2/5 md:max-w-xs">
            <Search className="pointer-events-none absolute start-4 size-4 text-muted-foreground" />
            <Input className="h-12 rounded-2xl bg-popover px-11 placeholder:text-sm" value={query}
              onChange={e => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search}
              onKeyDown={e => { if (e.key === "Escape") setQuery(""); }} />
            {query && <button type="button" aria-label={t.clear} className="absolute end-0 grid size-11 place-items-center rounded-full"
              onClick={() => setQuery("")}><X className="size-4" /></button>}
          </div>
        </div>
      )}

      {groups[filter].length > 0 ? (
        <ul key={filter} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups[filter].map(credit => (
            <CreditCard key={credit.id} credit={credit} editable={editable}
              open={mode => setDialog({ mode, credit })} />
          ))}
        </ul>
      ) : (
        <div role="status" className="flex flex-col items-center gap-3 rounded-3xl border bg-popover/80 p-9 text-center text-sm text-muted-foreground">
          <HandCoins className="size-14 rounded-full bg-primary/10 p-3 text-primary" />
          {needle ? t.noResults : !credits.length ? t.empty : t.emptyGroups[filter]}
          {needle && <Button variant="outline" className="h-10 rounded-full px-4" onClick={() => setQuery("")}>{t.clear}</Button>}
        </div>
      )}

      {showReminders && <CreditReminders settings={reminders} upcoming={upcoming}
        onClose={() => setShowReminders(false)}
        onDetails={credit => { setShowReminders(false); setDialog({ mode: "details", credit }); }} />}
      {dialog && <CreditDialog {...dialog} accounts={accounts} currency={dialog.credit?.currency ?? currency} editable={editable}
        onClose={() => setDialog(null)} onSaved={paid => { setFilter(paid ? "settled" : "open"); setQuery(""); }} />}
    </div>
  );
}
