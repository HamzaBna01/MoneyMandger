"use client";

import { ArrowDownLeft, ArrowUpRight, BellRing, ChevronRight } from "lucide-react";
import { DeviceNotifications, type ReminderSettings } from "./device-notifications";
import { cn } from "@/lib/utils";
import { useDict } from "./i18n-provider";
import { MoneyAmount } from "./money-visibility";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import type { CreditView } from "./credits-client";

export function CreditReminders({ settings, upcoming, onClose, onDetails }: {
  settings: ReminderSettings;
  upcoming: CreditView[];
  onClose: () => void;
  onDetails: (credit: CreditView) => void;
}) {
  const { credits } = useDict();
  const t = credits.reminders;
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92dvh] gap-5 overflow-y-auto rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader className="text-start">
          <DialogTitle className="flex items-center gap-2 pe-6">
            <BellRing className="size-5 shrink-0 text-primary" />{t.title}
          </DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>

        <section className="min-w-0 space-y-2">
          <h3 className="text-sm font-semibold">{t.upcoming}</h3>
          {upcoming.length ? (
            <ul className="max-h-[32dvh] divide-y overflow-y-auto rounded-2xl border bg-muted/30">
              {upcoming.map(credit => {
                const incoming = credit.direction === "LENT";
                const Arrow = incoming ? ArrowDownLeft : ArrowUpRight;
                return (
                  <li key={credit.id}>
                    <button type="button" onClick={() => onDetails(credit)}
                      className="flex w-full cursor-pointer items-center gap-2 p-3 text-start hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-inset">
                      <Arrow className={cn("size-8 shrink-0 rounded-xl p-1.5",
                        incoming ? "bg-primary/10 text-primary" : "bg-warning/15 text-amber-800 dark:text-warning")} />
                      <span className="min-w-0 flex-1">
                        <bdi className="block truncate text-sm font-semibold">{credit.contactName}</bdi>
                        <span className={cn("block text-xs text-muted-foreground", credit.dueToday && "font-semibold text-primary")}>
                          {credit.dueToday ? credits.today : credit.dueLabel}
                        </span>
                      </span>
                      <span className="max-w-[44%] text-end">
                        <span className="block text-xs text-muted-foreground">{incoming ? credits.receivable : credits.payable}</span>
                        <bdi dir="ltr" className="text-sm font-semibold tabular-nums [overflow-wrap:anywhere]">
                          <MoneyAmount cents={credit.totalCents - credit.paidCents} currency={credit.currency} />
                        </bdi>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">{t.empty}</p>}
        </section>

        <DeviceNotifications settings={settings} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
