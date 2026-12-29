"use client";

import { useState } from "react";
import { DirectionProvider } from "@base-ui/react/direction-provider";
import { Tabs } from "@base-ui/react/tabs";
import { ArrowDownUp, CalendarDays, ChevronRight, Plus, Target, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BudgetDialog } from "@/components/budget-dialog";
import { CategoryIcon } from "@/components/category-icon";
import { MoneyAmount, useAmountsHidden, useMoneyFormatter } from "@/components/money-visibility";
import { useDict, useLocale } from "@/components/i18n-provider";
import { localeDirOf } from "@/lib/i18n/config";
import { tCategory } from "@/lib/i18n/get-dictionary";
import { fmt } from "@/lib/i18n/interpolate";
import { budgetUsage, groupBudgets, type BudgetCategory, type LimitedCategory } from "@/lib/budgets";
import { cn } from "@/lib/utils";

const panel = "min-w-0 overflow-hidden rounded-3xl border bg-popover/90 shadow-[0_12px_36px_-26px_var(--shadow-tint)]";
const sortOptions = {
  budgeted: ["usage", "spent", "name"],
  notBudgeted: ["spent", "name"],
} as const;
type BudgetTab = keyof typeof sortOptions;
type SortOrders = { [K in BudgetTab]: (typeof sortOptions)[K][number] };

const tones = {
  onTrack: { bar: "bg-primary", label: "bg-primary/10 text-primary" },
  nearLimit: { bar: "bg-warning", label: "bg-warning/12 text-amber-800 dark:text-warning" },
  atLimit: { bar: "bg-warning", label: "bg-warning/12 text-amber-800 dark:text-warning" },
  overLimit: { bar: "bg-negative", label: "bg-negative/10 text-destructive" },
};

function Overview({ spent, limit, currency }: { spent: number; limit: number; currency: string }) {
  const t = useDict().budgets;
  const { remaining, fill, label } = budgetUsage(spent, limit);
  const over = remaining < 0;
  return (
    <section className="relative isolate grid grid-cols-[minmax(0,1fr)_32%] items-center gap-x-2 gap-y-4 overflow-hidden rounded-3xl border border-primary/20 bg-linear-to-br from-[var(--hero-start)] to-[var(--hero-end)] p-5 text-white shadow-lg shadow-black/10 sm:grid-cols-[minmax(0,1fr)_min(32%,10rem)] sm:gap-x-4 sm:px-7 xl:grid-cols-[1fr_1.2fr_11rem] xl:gap-9 xl:px-9">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_95%_0%,var(--hero-haze),transparent_63%)] rtl:-scale-x-100" />
      <div aria-hidden className="absolute inset-y-0 end-0 -z-10 w-3/4 bg-[repeating-radial-gradient(ellipse_at_100%_145%,transparent_0_9px,var(--etch)_10px,transparent_11px_16px)] mask-l-from-20% rtl:-scale-x-100" />
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-sm font-medium text-white/85">
          <Wallet className={cn("size-4 shrink-0", over ? "text-rose-300" : "text-[color:var(--light)]")} />
          {over ? t.overLimit : t.remaining}
        </h2>
        <p dir="ltr" className={cn("mt-1.5 text-[clamp(1.45rem,7vw,2.25rem)] leading-tight font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] rtl:text-right", over && "text-rose-300")}>
          <MoneyAmount cents={Math.abs(remaining)} currency={currency} />
        </p>
      </div>

      <dl className="col-span-2 grid min-w-0 grid-cols-2 gap-3 border-t border-white/15 pt-3.5 sm:col-span-1 sm:col-start-1 sm:row-start-2 sm:border-0 sm:pt-0 xl:col-start-2 xl:row-start-1 xl:gap-7">
        {([["spent", spent], ["totalLimit", limit]] as const).map(([key, value]) => (
          <div key={key} className="min-w-0 last:border-s last:border-white/15 last:ps-4 xl:border-s xl:border-white/15 xl:ps-7 xl:last:ps-7">
            <dt className="flex items-center gap-1.5 text-xs text-white/75 xl:text-sm">
              <span className={cn("size-1.5 shrink-0 rounded-full", key === "spent" ? "bg-[var(--light)]" : "bg-white/65")} />
              {t[key]}
            </dt>
            <dd className="mt-1 text-sm font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere] sm:text-base xl:text-xl">
              <bdi dir="ltr"><MoneyAmount cents={value} currency={currency} /></bdi>
            </dd>
          </div>
        ))}
      </dl>

      <div className="relative col-start-2 row-start-1 -my-2 aspect-square w-full self-center justify-self-end sm:row-[1/3] xl:col-start-3 xl:row-[1/2]" dir="ltr">
        <svg aria-hidden viewBox="0 0 128 128" className="size-full">
          <g fill="none" strokeWidth="10" strokeLinecap="round" transform="rotate(135 64 64)">
            <circle cx="64" cy="64" r="51" pathLength="100" stroke="white" strokeOpacity="0.13" strokeDasharray="75 100" />
            {fill > 0 && (
              <circle cx="64" cy="64" r="51" pathLength="100" stroke={over ? "#ff7888" : "var(--light)"}
                strokeDasharray={`${fill * 0.75} 100`} className="motion-safe:transition-[stroke-dasharray] motion-safe:duration-500" />
            )}
          </g>
          {Array.from({ length: 31 }, (_, i) => (
            <path key={i} d={i % 5 === 0 ? "M64 3v4" : "M64 4v2"} transform={`rotate(${i * 9 - 135} 64 64)`}
              stroke="white" strokeOpacity={i % 5 === 0 ? 0.75 : 0.32} strokeWidth="1.3" />
          ))}
          <circle cx="64" cy="13" r="4.5" transform={`rotate(${fill * 2.7 - 135} 64 64)`}
            stroke="white" strokeWidth="2" fill={over ? "#e2445c" : "var(--ink)"} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("font-bold tracking-tight tabular-nums", label.length > 4 ? "text-sm sm:text-xl" : "text-lg sm:text-3xl")}>{label}</span>
          <span className="text-[11px] text-white/75 sm:text-xs" dir="auto">{t.used}</span>
        </div>
      </div>
    </section>
  );
}

function BudgetRow({ category, currency, onEdit }: {
  category: LimitedCategory;
  currency: string;
  onEdit?: () => void;
}) {
  const t = useDict().budgets;
  const hidden = useAmountsHidden();
  const money = useMoneyFormatter();
  const { spentCents, limitCents, icon, name } = category;
  const { fill, label, status, remaining } = budgetUsage(spentCents, limitCents);
  const tone = tones[status];
  const Tag = onEdit ? "button" : "div";
  const balance = remaining === 0 ? t.atLimit : fmt(remaining > 0 ? t.left : t.over, {
    // Keep the amount and currency together inside right-to-left labels.
    amount: `\u2066${money(Math.abs(remaining), currency)}\u2069`,
  });

  return (
    <Tag onClick={onEdit} aria-haspopup={onEdit ? "dialog" : undefined} className={cn("flex w-full items-center gap-3 px-4 py-4 text-start sm:gap-4 sm:px-5",
      onEdit && "cursor-pointer transition-colors hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset focus-visible:outline-none")}>
      <CategoryIcon icon={icon} className="rounded-2xl sm:size-12" />
      <span className="min-w-0 flex-1 space-y-2">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold sm:text-base">{name}</span>
          <span dir="ltr" className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", tone.label)}>{label}</span>
        </span>
        <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-muted sm:h-2">
          <span className={cn("block h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500", tone.bar)}
            style={{ width: `${fill}%` }} />
        </span>
        <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums [overflow-wrap:anywhere] sm:text-[13px]">
          {hidden ? t[status] : (
            <>
              <bdi dir="ltr">
                <span className="sr-only">{t.spent} </span>
                <span className="font-medium text-foreground">{money(spentCents, "").trim()}</span>
                <span aria-hidden> / </span><span className="sr-only"> {t.totalLimit} </span>
                {money(limitCents, currency)}
              </bdi>
              <span className={cn("font-medium", status === "overLimit" && "text-destructive",
                (status === "nearLimit" || status === "atLimit") && "text-amber-800 dark:text-warning")}>
                {balance}
              </span>
            </>
          )}
        </span>
      </span>
      {onEdit && <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" />}
    </Tag>
  );
}

export function BudgetsClient({ monthLabel, currency, editable, categories }: {
  monthLabel: string;
  currency: string;
  editable: boolean;
  categories: BudgetCategory[];
}) {
  const [selected, setSelected] = useState<BudgetCategory | null>(null);
  const [orders, setOrders] = useState<SortOrders>({ budgeted: "usage", notBudgeted: "spent" });
  const dict = useDict();
  const locale = useLocale();
  const t = dict.budgets;
  const { budgets, unbudgeted, limit, spent, unbudgetedSpent } = groupBudgets(
    categories.map(c => ({ ...c, name: tCategory(dict, c.name) }))
  );
  const [tab, setTab] = useState<BudgetTab>(
    budgets.length || !unbudgeted.length ? "budgeted" : "notBudgeted"
  );
  const showingBudgets = tab === "budgeted";
  const active = showingBudgets ? budgets : unbudgeted;
  const order = orders[tab];
  if (order === "spent") active.sort((a, b) => b.spentCents - a.spentCents);
  if (order === "name") active.sort((a, b) => a.name.localeCompare(b.name, locale));
  const sorts = sortOptions[tab];
  const tabs = [["budgeted", budgets.length], ["notBudgeted", unbudgeted.length]] as const;
  const Tag = editable ? "button" : "div";

  return (
    <div className="space-y-5 pb-4 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl">{t.title}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-4 text-primary" />{monthLabel}
          </p>
        </div>
        {editable && unbudgeted.length > 0 && (
          <Button onClick={() => setSelected(unbudgeted[0])} className="h-11 gap-1.5 rounded-full px-4 font-semibold shadow-sm sm:px-5">
            <Plus className="size-4.5" />{t.add}
          </Button>
        )}
      </header>

      {budgets.length > 0 && <Overview spent={spent} limit={limit} currency={currency} />}

      <DirectionProvider direction={localeDirOf(locale)}>
        <Tabs.Root value={tab} onValueChange={value => setTab(value === "budgeted" ? "budgeted" : "notBudgeted")}>
          <div className="mb-4 flex items-center justify-between gap-2 sm:gap-4">
            <Tabs.List aria-label={t.byCategory}
              className="relative isolate grid min-w-0 flex-1 grid-cols-2 rounded-full bg-muted p-1 ring-1 ring-border/60 sm:max-w-sm">
              <span aria-hidden className={cn(
                "absolute inset-y-1 start-1 -z-10 w-[calc(50%-0.25rem)] rounded-full bg-primary shadow-sm motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out",
                !showingBudgets && "translate-x-full rtl:-translate-x-full"
              )} />
              {tabs.map(([key, count]) => (
                <Tabs.Tab key={key} value={key}
                  className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-1 text-xs font-semibold text-muted-foreground outline-offset-2 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-active:text-primary-foreground min-[365px]:text-[13px] sm:gap-2 sm:text-sm">
                  {t[key]}
                  <span className="min-w-5 rounded-full bg-current/10 px-1.5 py-0.5 text-[11px] font-bold tabular-nums sm:text-xs">{count}</span>
                </Tabs.Tab>
              ))}
            </Tabs.List>
            {categories.length > 1 && (
              <Select value={order} onValueChange={value => value && setOrders({ ...orders, [tab]: value })}
                items={sorts.map(value => ({ value, label: t[value] }))}>
                <SelectTrigger disabled={active.length < 2} aria-label={t.sort} title={t[order]}
                  className="shrink-0 gap-2 rounded-full bg-popover text-xs font-medium data-[size=default]:h-11 max-sm:w-11 max-sm:justify-center max-sm:px-0 sm:px-4 max-sm:[&>svg:last-child]:hidden">
                  <ArrowDownUp className="size-4 text-primary" /><SelectValue className="max-sm:sr-only" />
                </SelectTrigger>
                <SelectContent align="end" className="min-w-40">
                  {sorts.map(key => <SelectItem key={key} value={key}>{t[key]}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          <Tabs.Panel value="budgeted" className={cn(panel, "divide-y")}>
            {budgets.length === 0 && (
              <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
                <Target className="size-14 rounded-full bg-primary/10 p-3 text-primary" />
                <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{editable ? t.empty : t.noLimits}</p>
              </div>
            )}
            {budgets.map(b => (
              <BudgetRow key={b.id} category={b} currency={currency}
                onEdit={editable ? () => setSelected(b) : undefined} />
            ))}
          </Tabs.Panel>
          <Tabs.Panel value="notBudgeted" className={cn(panel, "divide-y")}>
            {unbudgeted.length === 0 && (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">{t.allBudgeted}</p>
            )}
            {unbudgetedSpent > 0 && (
              <p className="flex flex-wrap items-center justify-between gap-1 bg-primary/5 px-4 py-3 text-sm">
                <span className="text-muted-foreground">{t.spent}</span>
                <bdi dir="ltr"><MoneyAmount cents={unbudgetedSpent} currency={currency} className="font-semibold tabular-nums" /></bdi>
              </p>
            )}
            {unbudgeted.map(c => (
              <Tag key={c.id} aria-haspopup={editable ? "dialog" : undefined} onClick={editable ? () => setSelected(c) : undefined}
                className={cn("flex w-full items-center gap-3 px-4 py-3 text-start text-sm",
                  editable && "group cursor-pointer hover:bg-primary/5 focus-visible:outline-primary focus-visible:-outline-offset-2")}>
                <CategoryIcon icon={c.icon} size="sm" className="rounded-xl" />
                <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                {c.spentCents > 0 && <bdi dir="ltr" className="max-w-[45%] text-xs text-muted-foreground tabular-nums [overflow-wrap:anywhere]">
                  <MoneyAmount cents={c.spentCents} currency={currency} />
                </bdi>}
                {editable && <Plus aria-label={t.add} className="size-7 shrink-0 rounded-full bg-primary/10 p-1.5 text-primary group-hover:bg-primary group-hover:text-primary-foreground" />}
              </Tag>
            ))}
          </Tabs.Panel>
        </Tabs.Root>
      </DirectionProvider>
      {selected && editable && (
        <BudgetDialog initial={selected} categories={selected.limitCents === null ? unbudgeted : [selected]}
          currency={currency} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
