"use client";

import { useTransition } from "react";
import { CalendarDays, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDict } from "@/components/i18n-provider";

export function MonthSelect({ value, options, cadence, today }: {
  value: string;
  options: { value: string; label: string }[];
  cadence: "MONTHLY" | "WEEKLY" | "DAILY";
  today: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const dict = useDict();
  const switchPeriod = (key: string) =>
    startTransition(() => router.replace(`/reports?month=${key}`, { scroll: false }));

  return (
    <header className="flex flex-wrap items-center justify-between gap-3" aria-busy={pending}>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{dict.reports.title}</h1>
      <div className="order-last grid w-full grid-cols-3 rounded-full border bg-muted/80 p-1 xl:order-none xl:w-auto">
        {(["MONTHLY", "WEEKLY", "DAILY"] as const).map(tab => (
          <button key={tab} type="button" aria-pressed={tab === cadence}
            className="min-h-10 rounded-full px-1 text-xs font-semibold text-muted-foreground aria-pressed:bg-popover aria-pressed:text-primary aria-pressed:shadow-sm sm:px-6 sm:text-sm"
            onClick={() => {
              if (tab !== cadence) switchPeriod(tab === "MONTHLY" ? today.slice(0, 7) : (tab === "WEEKLY" ? "week-" : "day-") + today);
            }}>
            {dict.recurring.cadence[tab]}
          </button>
        ))}
      </div>
      <Select value={value} onValueChange={key => { if (key) switchPeriod(key); }} items={options}>
        <SelectTrigger aria-label={dict.recurring.cadence[cadence]}
          className="w-auto max-w-full rounded-xl bg-card px-3 text-xs font-medium data-[size=default]:h-10 sm:text-sm">
          {pending ? <LoaderCircle className="size-4 animate-spin" /> : <CalendarDays className="size-4 text-primary" />}
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </header>
  );
}
