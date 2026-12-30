"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, ChartNoAxesColumn, ChevronRight,
} from "lucide-react";
import { iconFor } from "@/lib/categories";
import { fmt } from "@/lib/i18n/interpolate";
import { formatSignedCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useDict } from "./i18n-provider";
import { MoneyAmount, MoneyValue, useAmountsHidden } from "./money-visibility";

type Totals = { income: number; expense: number };
type Period = Totals & { label: string; fullLabel: string };
type Category = { id: string; name: string; icon: string; value: number };

const panel = "min-w-0 rounded-3xl border bg-card p-4 shadow-[0_8px_32px_-20px_var(--shadow-tint)] sm:p-6";
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });

export function CashFlow({ periods, currency }: {
  periods: Period[]; currency: string;
}) {
  const t = useDict().reports;
  const [active, setActive] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const index = hovered ?? active ?? periods.length - 1;
  const { income, expense } = periods[index];
  const net = income - expense;
  const previous = periods[index - 1];
  const rate = income ? percent.format(Math.abs(net) / income) : "";
  let insight = expense ? t.noIncome : t.noActivity;
  if (income) {
    insight = net === 0 ? t.breakEven : fmt(net > 0 ? t.remaining : t.excess, { rate });
  }

  const peakIncome = Math.max(1, ...periods.map(m => m.income));
  const maxAmount = Math.max(1, income, expense);
  const hidden = useAmountsHidden();
  const balances = periods.map(m => m.income - m.expense);
  const low = Math.min(0, ...balances);
  const high = Math.max(0, ...balances);
  const height = (n: number) => high === low ? 50 : 10 + 80 * (high - n) / (high - low);
  const points = balances.map((n, i) => ({ x: i * 100 / (periods.length - 1), y: height(n) }));
  // Horizontal tangents keep the curve within the actual range of each pair.
  const path = points.map(({ x, y }, i) => {
    if (!i) return `M0 ${y}`;
    const prev = points[i - 1];
    const bend = (x - prev.x) * 0.36;
    return `C${prev.x + bend} ${prev.y} ${x - bend} ${y} ${x} ${y}`;
  }).join(" ");

  return (
    <div className="grid min-w-0 gap-3 sm:gap-5 xl:grid-cols-[1.25fr_1fr]">
      <section className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-linear-to-br from-[var(--hero-start)] to-[var(--hero-end)] px-5 pt-5 pb-4 text-white shadow-lg shadow-black/10 sm:px-7 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-1 text-sm text-white/75">
          <h2 className="font-medium">{t.cashFlow}</h2>
          <span className="text-xs">{periods[index].fullLabel}</span>
        </div>
        <p className="mt-1.5 text-[clamp(1.6rem,4vw,2.25rem)] leading-tight font-bold tracking-tight tabular-nums [overflow-wrap:anywhere]">
          <bdi dir="ltr"><MoneyValue>{formatSignedCents(net, currency)}</MoneyValue></bdi>
        </p>
        <p className={cn("mt-1.5 text-sm font-medium", net < 0 ? "text-rose-300" : "text-[color:var(--light)]")}>{insight}</p>
        <div dir="ltr" className="relative mx-1 mt-4 mb-7 h-28 sm:h-36" onMouseLeave={() => setHovered(null)}>
          <svg aria-hidden className="absolute size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="net-fill" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="var(--light)" stopOpacity=".42" />
                <stop offset="1" stopColor="var(--light)" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <path d={path + " L100 100 H0 Z"} fill="url(#net-fill)" />
            <path d={`M0 ${height(0)} H100`} stroke="white" strokeOpacity=".36" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
            <path d={path} fill="none" stroke="var(--light)" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </svg>
          <span aria-hidden className="absolute bottom-0 w-px bg-linear-to-b from-white/70 to-white/0"
            style={{ left: points[index].x + "%", top: points[index].y + "%" }} />
          {periods.map((period, i) => (
            <button key={period.fullLabel} type="button" aria-pressed={index === i}
              onPointerEnter={e => { if (e.pointerType === "mouse") setHovered(i); }}
              onClick={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
              onKeyDown={e => { if (e.key === "Escape") { setActive(null); setHovered(null); } }}
              className="absolute inset-y-0 w-1/6 -translate-x-1/2 rounded-md outline-offset-0 focus-visible:outline-2 focus-visible:outline-white"
              style={{ left: points[i].x + "%" }}>
              <span aria-hidden style={{ top: points[i].y + "%" }}
                className={cn("absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full",
                  i === index ? "size-3 bg-white shadow-[0_0_12px_white] ring-4 ring-white/20" : "size-1.5 bg-[var(--light)]")} />
              <span aria-hidden className={cn("absolute top-full left-1/2 mt-2 -translate-x-1/2 text-[10px] sm:text-xs",
                i === index ? "font-bold text-white" : "text-white/65")}>{period.label}</span>
              <span className="sr-only">{period.fullLabel} {t.net} <MoneyAmount cents={balances[i]} currency={currency} /></span>
            </button>
          ))}
        </div>
      </section>
      <div className="grid min-w-0 grid-cols-2 gap-3 sm:gap-5">
        {(["income", "expense"] as const).map(kind => {
          const incoming = kind === "income";
          const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
          return (
            <section key={kind} className={cn(panel, "flex flex-col px-3.5 dark:bg-secondary")}>
              <h2 className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <Icon className={cn("size-6 rounded-full p-1", incoming ? "bg-primary/10 text-primary" : "bg-rose-400/15 text-rose-600 dark:text-rose-300")} />
                {t[kind]}
              </h2>
              <p className="mt-2 text-lg font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-2xl">
                <bdi dir="ltr"><MoneyAmount cents={periods[index][kind]} currency={currency} /></bdi>
              </p>
              <div className="mt-1 mb-4 text-xs text-muted-foreground [&_bdi]:inline-block">
                {index !== periods.length - 1 ? periods[index].fullLabel : previous && (
                  <>{previous.fullLabel} · <bdi dir="ltr"><MoneyAmount cents={previous[kind]} currency={currency} /></bdi></>
                )}
              </div>
              {incoming ? (
                <div dir="ltr" className="mt-auto flex h-16 items-end justify-between gap-1.5 sm:h-24" aria-hidden>
                  {periods.map((m, i) => (
                    <span key={m.fullLabel} className={cn("max-w-6 flex-1 rounded-full", i === index ? "bg-primary" : "bg-primary/20 dark:bg-white/15")}
                      style={{ height: m.income ? `max(4px, ${m.income / peakIncome * 100}%)` : "2px" }} />
                  ))}
                </div>
              ) : (
                <div className="mt-auto space-y-2 text-[11px] font-medium text-muted-foreground sm:space-y-4 sm:text-xs">
                  {[income, expense].map((amount, i) => (
                    <div key={i}>
                      <div className="flex flex-wrap justify-between gap-1 [overflow-wrap:anywhere]">
                        {i ? t.expense : t.income}
                        {i === 1 && income > 0 && !hidden && <span>{percent.format(expense / income)}</span>}
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-muted sm:h-3">
                        <div className={cn("h-full rounded-full", i ? "bg-rose-500 dark:bg-rose-400" : "bg-primary")}
                          style={{ width: `${amount / maxAmount * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

const colors = ["var(--chart-1)", "#de8952", "#32a39c", "#8c80d9", "#d8ac36", "#d76e8d", "#538dcc", "#90a07e"];

export function SpendingBreakdown({ data, currency, month, label }: {
  data: Category[]; currency: string; month: string; label: string;
}) {
  const dict = useDict();
  const t = dict.reports;
  const [active, setActive] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const offsets = [0];
  for (const item of data) offsets.push(offsets[offsets.length - 1] + item.value);
  const total = offsets[offsets.length - 1];
  const selected = active === null ? null : data[active];
  const path = `/transactions?month=${month}`;
  const visibleCount = 5;
  const rows = expanded ? data : data.slice(0, visibleCount);

  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight sm:text-lg">{t.spendingByCategory}</h2>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
        <Link href={path} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline sm:text-sm">
          {dict.transactions.title} <ArrowRight className="size-4 rtl:rotate-180" />
        </Link>
      </div>
      {!total ? <Empty text={t.noSpending} /> : (
        <div className="mt-4 grid items-center gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
          <div className="relative mx-auto grid w-full max-w-48 place-items-center lg:max-w-60">
            <svg className="size-full -rotate-90" viewBox="0 0 200 200" aria-hidden>
              {data.map(({ id, value }, i) => {
                const share = value / total * 100;
                const gap = data.length === 1 ? 0 : Math.min(0.6, share / 5);
                const offset = offsets[i] / total * 100;
                return (
                  <circle key={id} cx="100" cy="100" r="84" pathLength="100" fill="none"
                    stroke={colors[i % colors.length]} strokeWidth={active === i ? 29 : 23}
                    strokeDasharray={`${share - gap} 100`} strokeDashoffset={-offset - gap / 2}
                    opacity={selected && active !== i ? 0.35 : 1}
                    onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute w-[65%] text-center">
              <p className="truncate text-xs text-muted-foreground">{selected?.name ?? t.totalSpent}</p>
              <p className="mt-1 text-lg font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] lg:text-xl">
                <bdi dir="ltr"><MoneyAmount cents={selected?.value ?? total} currency={currency} /></bdi>
              </p>
              {selected && <p className="text-sm text-muted-foreground">{percent.format(selected.value / total)}</p>}
            </div>
          </div>
          <div className="min-w-0">
            <h3 className="mb-1 text-sm font-semibold">{dict.dashboard.topSpending}</h3>
            <ul className="divide-y">
              {rows.map(({ id, name, icon, value }, i) => {
                const color = colors[i % colors.length];
                const Icon = iconFor(icon);
                const content = (
                  <>
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `color-mix(in srgb, ${color} 13%, transparent)` }}>
                      <Icon className="size-[18px]" style={{ color }} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 text-sm font-semibold">
                        <span className="truncate" title={name}>{name}</span>
                        <bdi dir="ltr" className="max-w-[68%] shrink-0 text-end tabular-nums [overflow-wrap:anywhere]"><MoneyAmount cents={value} currency={currency} /></bdi>
                      </span>
                      <span className="mt-1 flex items-center gap-3">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <span className="block h-full rounded-full" style={{ width: `${value / total * 100}%`, backgroundColor: color }} />
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">{percent.format(value / total)}</span>
                      </span>
                    </span>
                    <ChevronRight className={cn("size-4 text-muted-foreground rtl:rotate-180", !id && "invisible")} />
                  </>
                );
                const row = "flex items-center gap-2.5 rounded-xl py-2.5 sm:gap-4";
                return (
                  <li key={id} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
                    {id ? (
                      <Link href={`${path}&categoryId=${encodeURIComponent(id)}`} prefetch={false}
                        onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                        className={cn(row, "hover:bg-muted/50")}>{content}</Link>
                    ) : <div className={row}>{content}</div>}
                  </li>
                );
              })}
            </ul>
            {data.length > visibleCount && (
              <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
                className="w-full rounded-xl bg-muted py-2.5 text-sm font-medium hover:bg-accent">
                {expanded ? t.showLess : dict.dashboard.viewAll}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex min-h-40 flex-1 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      <ChartNoAxesColumn className="size-8 opacity-60" /> {text}
    </div>
  );
}
