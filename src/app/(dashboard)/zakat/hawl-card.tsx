"use client";

import { useState, useTransition } from "react";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { countdown, type Hawl } from "@/lib/hawl";
import { parseToCents } from "@/lib/money";
import { useI18n } from "@/components/i18n-provider";
import { MoneyAmount, MoneyInput } from "@/components/money-visibility";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { markPaid } from "./actions";

export function HawlCard({ hawl, today, version, start, setStart, reset, setReset, dirty }: {
  hawl: Hawl; today: string; version: string | null; start: string; reset: boolean;
  setStart: (value: string) => void; setReset: (value: boolean) => void; dirty: boolean;
}) {
  const { dict, locale } = useI18n();
  const t = dict.zakat;
  const [open, setOpen] = useState(false);
  const [pending, submit] = useTransition();
  const min = hawl.history[0]?.due ?? "1900-01-01";
  const cycle = start && start >= min && start <= today && start.length === 10 ? countdown(start, today) : null;
  const date = (day: string, lunar = false) => new Intl.DateTimeFormat(locale === "ary" ? "ar-MA" : locale, {
    calendar: lunar ? "islamic-umalqura" : "gregory", timeZone: "UTC", dateStyle: "medium",
  }).format(new Date(day));

  return <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-semibold"><CalendarDays size={18} className="text-primary"/>{t.hawl}</h2>
      {cycle && <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
        {cycle.remaining > 0 ? <>{t.remaining} · {cycle.remaining}</> : t.review}
      </span>}
    </div>
    {cycle && <div className="h-2 overflow-hidden rounded-full bg-primary/10">
      <div style={{width: cycle.percent + "%"}} className="h-full rounded-full bg-primary"/>
    </div>}
    <div className="grid items-start gap-3 sm:grid-cols-2">
      <label className="grid min-w-0 gap-1 text-sm font-medium">{t.start}
        <input type="date" className="h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-base"
          min={min} max={today} value={start} onChange={e => setStart(e.target.value)}/>
        {cycle && <span className="text-xs text-muted-foreground">{date(start,true)}</span>}
      </label>
      {cycle ? <div className="grid gap-1 text-sm font-medium">{t.due}
        <strong className="flex h-11 items-center text-lg">{date(cycle.due)}</strong>
        <span className="text-xs text-muted-foreground">{date(cycle.due,true)}</span>
      </div> : <p className="self-center text-sm text-muted-foreground">{t.auto}</p>}
    </div>
    <p className="text-xs text-muted-foreground">{t.calendar}</p>
    <label className="flex items-center justify-between gap-3 text-sm">{t.resetHawl}
      <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={reset} onChange={e => setReset(e.target.checked)}/>
    </label>
    {cycle && cycle.remaining <= 0 && !dirty && <>
      <Button type="button" className="h-11 w-full rounded-full" onClick={() => setOpen(true)}>{t.record}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>{t.record} · {date(cycle.due)}</DialogTitle>
          <p className="text-sm text-muted-foreground">{t.paymentNote}</p>
          <form className="grid gap-4" onSubmit={e => {
            e.preventDefault();
            e.stopPropagation();
            const form = new FormData(e.currentTarget);
            const amount = String(form.get("amount"));
            const cents = parseToCents(amount);
            if (!/^\d{1,10}([.,]\d{1,2})?$/.test(amount) || !cents) {
              toast.error(t.paidAmount + " > 0 MAD");
              return;
            }
            submit(async () => {
              try {
                if (await markPaid({ due: cycle.due, paidOn: form.get("paidOn"), cents }, version)) {
                  setOpen(false);
                  return;
                }
              } catch { /* Show the same error for stale and failed saves. */ }
              toast.error(dict.common.couldNotUpdate);
            });
          }}>
            <label className="grid gap-2 text-sm">{t.paidOn}
              <input className="h-11 min-w-0 rounded-xl border bg-background px-3" type="date" name="paidOn"
                min={cycle.due} max={today} defaultValue={today} required/>
            </label>
            <label className="grid gap-2 text-sm">{t.paidAmount} (MAD)
              <MoneyInput name="amount" required className="h-11" />
            </label>
            <Button type="submit" disabled={pending}>{t.record}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>}
    {hawl.history.length > 0 && <details>
      <summary className="cursor-pointer text-sm font-medium">{t.history} ({hawl.history.length})</summary>
      {hawl.history.map(p => <div key={p.due} className="mt-2 flex flex-wrap justify-between gap-1 border-t pt-2 text-sm">
        <span>{date(p.paidOn)}</span><MoneyAmount cents={p.cents} currency="MAD"/>
      </div>)}
    </details>}
  </section>;
}
