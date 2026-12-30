import type { LucideIcon } from "lucide-react";
import { ArrowUp, ArrowDown } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface MetricDelta {
  /** Already-formatted text, e.g. "12% vs last month". */
  text: string;
  /** Arrow direction — the actual change (up = larger than last month). */
  up: boolean;
  /** Colour semantics — whether the change is good or bad for this metric. */
  tone: "positive" | "negative";
}

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone,
  delta,
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone: "positive" | "negative";
  delta?: MetricDelta;
}) {
  const Arrow = delta?.up ? ArrowUp : ArrowDown;
  const income = tone === "positive";
  return (
    <Link href="/reports" data-slot="card" className={cn(
      "relative isolate flex min-w-0 flex-col gap-2 overflow-hidden rounded-2xl border bg-card p-3 transition-colors hover:border-primary/40 sm:p-4",
      income ? "border-positive/20" : "border-negative/20",
    )}>
      <span aria-hidden className={cn("absolute -end-10 -top-10 -z-10 size-32 rounded-full blur-2xl", income ? "bg-positive/10" : "bg-negative/10")} />
      <span className="flex flex-1 items-center gap-2 text-xs font-medium leading-tight text-muted-foreground">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl", income ? "bg-positive/12 text-positive-strong" : "bg-negative/12 text-destructive")}>
          <Icon className="size-4" />
        </span>
        {label}
      </span>
      <bdi dir="ltr" className="font-display text-base font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] min-[380px]:text-lg sm:text-xl">{value}</bdi>
      {delta && (
        <span className={cn("flex items-center gap-1 text-xs tabular-nums", delta.tone === "positive" ? "text-positive-strong" : "text-destructive")}>
          <Arrow className="size-3 shrink-0" />{delta.text}
        </span>
      )}
    </Link>
  );
}
