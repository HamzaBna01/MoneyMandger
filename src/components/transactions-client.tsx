"use client";

import dynamic from "next/dynamic";

import { MoneyValue } from "@/components/money-visibility";
import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown, CalendarDays, Wifi, CreditCard, Grid2X2, Plus, RotateCcw, Search, SlidersHorizontal, Wallet, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SwipeTransactionRow } from "@/components/swipe-transaction-row";
import { loadMoreTransactions } from "@/app/(dashboard)/transactions/load-more";
import { deleteTransaction } from "@/app/(dashboard)/transactions/actions";
import { toast } from "sonner";
import type { TxRowData } from "@/components/transaction-row";
import {
  type AccountOption,
  type CategoryOption,
  type TxInitial,
} from "@/components/transaction-dialog";
import { formatCents, formatSignedCents } from "@/lib/money";
import { useDict } from "@/components/i18n-provider";
import { tCategory } from "@/lib/i18n/get-dictionary";

const TransactionDialog = dynamic(() => import("./transaction-dialog").then(m => m.TransactionDialog));

export interface TxGroup {
  label: string;
  items: { row: TxRowData; edit: TxInitial }[];
}

const ALL = "all";

export function TransactionsClient({
  groups: firstGroups,
  nextCursor: firstCursor,
  income,
  expense,
  transferred,
  currency,
  accounts,
  categories,
  months,
  currentMonth,
  filters,
  autoNew,
}: {
  groups: TxGroup[];
  nextCursor: { date: Date; createdAt: Date; id: string } | null;
  transferred: number;
  income: number;
  expense: number;
  currency: string;
  accounts: AccountOption[];
  categories: CategoryOption[];
  currentMonth: string;
  months: { value: string; label: string }[];
  filters: { type: "all" | "INCOME" | "EXPENSE" | "TRANSFER"; q: string; accountId: string; categoryId: string; month: string };
  autoNew: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const dict = useDict();
  const t = dict.transactions;

  const [open, setOpen] = useState(autoNew);
  const [editing, setEditing] = useState<TxInitial | null>(null);
  const [q, setQ] = useState(filters.q);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [chooseMonth, setChooseMonth] = useState(false);
  const hasFilters = Boolean(filters.type !== ALL || filters.month !== currentMonth || filters.accountId || filters.categoryId);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  // A filter change or server revalidation starts a fresh history. Ignore
  // in-flight pages belonging to an earlier result, including after a save.
  const [history, setHistory] = useState({ firstGroups, groups: firstGroups, nextCursor: firstCursor });
  if (history.firstGroups !== firstGroups) {
    setHistory({ firstGroups, groups: firstGroups, nextCursor: firstCursor });
  }
  const { groups, nextCursor } = history;

  function loadMore() {
    if (!nextCursor || pending) return;
    startTransition(async () => {
      try {
        const batch = await loadMoreTransactions(filters, nextCursor);
        setHistory(current => {
          if (current.firstGroups !== firstGroups || current.nextCursor !== nextCursor) return current;
          // A transfer can straddle pages. Both legs resolve to the debit row ID.
          const seen = new Set(current.groups.flatMap(group => group.items.map(item => item.row.id)));
          const merged = [...current.groups];
          for (const group of batch.groups) {
            const items = group.items.filter(item => !seen.has(item.row.id));
            if (!items.length) continue;
            const last = merged.at(-1);
            if (last?.label === group.label) {
              merged[merged.length - 1] = { ...last, items: [...last.items, ...items] };
            } else merged.push({ ...group, items });
          }
          return { firstGroups, groups: merged, nextCursor: batch.nextCursor };
        });
      } catch {
        toast.error(t.loadFailed);
      }
    });
  }

  function remove(id: string) {
    if (window.matchMedia("(width < 48rem)").matches && !window.confirm(t.confirmDelete)) return;
    startDelete(async () => {
      const result = await deleteTransaction(id);
      if (result.ok) {
        toast.success(t.toast.deleted);
        setOpenRow(null);
        setOpen(false);
        if (autoNew) setParam("new", "");
      } else {
        toast.error(result.error ?? dict.common.couldNotDelete);
      }
    });
  }

  function setParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (!value || ((key === "categoryId" || key === "accountId" || key === "type") && value === ALL)
      || (key === "month" && value === currentMonth)) params.delete(key);
    else params.set(key, value);
    if (key === "type") {
      const category = categories.find(c => c.id === filters.categoryId);
      if (value !== ALL && category?.kind !== value) params.delete("categoryId");
      setOpenRow(null);
    }
    if (key !== "q" && q !== filters.q) {
      if (q) params.set("q", q);
      else params.delete("q");
    }
    params.delete("sort");
    params.delete("page");
    params.delete("new");
    startTransition(() => router.replace(`/transactions?${params.toString()}`, { scroll: false }));
  }

  function resetFilters() {
    setQ("");
    setOpenRow(null);
    setFiltersOpen(false);
    startTransition(() => router.replace("/transactions", { scroll: false }));
  }

  // Wait for navigation so a delayed search cannot restore cleared filters.
  useEffect(() => {
    if (pending || q === filters.q) return;
    const id = setTimeout(() => {
      setParam("q", q);
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filters.q, searchParams, pending]);

  function openAdd() {
    setOpenRow(null);
    setEditing(null);
    setOpen(true);
  }
  function openEdit(init: TxInitial) {
    setOpenRow(null);
    setEditing(init);
    setOpen(true);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="relative isolate overflow-hidden py-2 md:rounded-2xl md:border md:border-primary/15 md:bg-card md:bg-linear-to-br md:from-primary/5 md:to-primary/10 md:p-6 md:text-card-foreground dark:md:from-transparent dark:md:to-primary/5">
        <div aria-hidden="true" className="pointer-events-none absolute end-0 top-1/2 -z-10 h-24 w-32 -translate-y-1/2 select-none sm:end-2 md:end-10 md:scale-125">
          <div className="absolute inset-y-0 left-6 right-1 rounded-[40%_14%_20%_40%] bg-primary/10" />
          <div className="absolute left-11 top-10 h-12 w-20 rotate-12 rounded-[11px] border border-black/15 bg-linear-to-br from-[var(--ink)] to-[var(--hero-end)] dark:border-white/20 shadow-md" />
          <div className="absolute left-8 top-6 h-12 w-20 -rotate-12 rounded-[11px] border border-primary/25 bg-linear-to-br from-neon via-primary to-[var(--hero-start)] text-primary-foreground shadow-lg shadow-primary/20 dark:from-[var(--pale)] dark:to-neon">
            <span className="absolute left-2.5 top-2.5 h-2 w-3 rounded-xs bg-linear-to-br from-yellow-100 to-amber-200" />
            <Wifi className="absolute right-2 top-2 size-3.5 rotate-90" />
            <span className="absolute bottom-2.5 left-2.5 h-1 w-8 rounded-full bg-current" />
          </div>
          {[
            "left-5 top-2 size-4 -rotate-12",
            "left-1 top-10 size-3.5 -rotate-35 scale-y-75",
            "bottom-2 right-0 size-3 rotate-12",
          ].map((position) => (
            <span key={position} className={`absolute grid place-items-center rounded-full border border-primary/40 bg-linear-to-br from-[var(--pale)] via-neon to-primary shadow-sm shadow-primary/40 ${position}`}>
              <span className="h-1/2 w-2/5 rounded-full border border-primary-foreground/80" />
            </span>
          ))}
        </div>
        <div className="flex min-h-20 flex-col justify-center pe-32 md:block md:pe-48">
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{t.title}</h1>
          <p className="mt-1 hidden max-w-md text-sm md:block leading-snug text-muted-foreground">{t.subtitle}</p>
        </div>
        <Button onClick={openAdd} className="mt-2 hidden h-11 w-full rounded-xl md:inline-flex font-semibold sm:w-auto">
          <Plus className="size-4" />{t.add}
        </Button>
      </header>

      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { label: t.income, value: income, Icon: ArrowDown, chip: "bg-positive/15", tone: "bg-positive/5 text-positive-strong dark:text-positive" },
          { label: t.expense, value: -expense, Icon: ArrowUp, chip: "bg-negative/15", tone: "bg-negative/5 text-destructive" },
          { label: dict.reports.net, value: income - expense, Icon: Wallet, chip: "bg-primary/15 text-primary", tone: "bg-primary/7 text-foreground" },
        ].map(({ label, value, Icon, chip, tone }) => (
          <div key={label} className={`min-w-0 rounded-xl p-2 ring-1 ring-inset ring-border sm:p-4 ${tone}`}>
            <dt className="flex items-center gap-1.5 text-xs font-medium">
              <span className={`grid size-6 shrink-0 place-items-center rounded-full ${chip}`}><Icon aria-hidden className="size-3.5" /></span>
              {label}
            </dt>
            <dd dir="ltr" className="mt-1.5 text-start text-sm font-bold tabular-nums [overflow-wrap:anywhere] sm:text-xl rtl:text-right"><MoneyValue>{formatSignedCents(value, currency)}</MoneyValue></dd>
          </div>
        ))}
      </dl>

      <Button onClick={openAdd} className="flex h-11 w-full rounded-xl font-semibold md:hidden">
        <Plus aria-hidden className="size-4" />{t.add}
      </Button>

      <div className={filters.type === "TRANSFER" ? "grid gap-2 md:grid-cols-3 xl:grid-cols-[1.5fr_repeat(3,minmax(0,1fr))]" : "grid gap-2 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))]"}>
        <div className="flex min-w-0 gap-2 md:col-span-full xl:col-span-1">
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.searchNotes}
              aria-label={t.searchNotes}
              className="h-11 rounded-xl bg-card ps-10 dark:bg-card"
            />
          </div>
          {(hasFilters || q || filters.q) && (
            <Button type="button" variant="outline" aria-label={t.resetFilters} title={t.resetFilters}
              onClick={resetFilters} className="size-11 shrink-0 rounded-xl bg-card text-primary dark:bg-card">
              <RotateCcw aria-hidden className="size-4" />
            </Button>
          )}
          <Button type="button" variant="outline" aria-label={t.filters} title={t.filters}
            aria-expanded={filtersOpen} aria-controls="transaction-filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
            className="relative size-11 shrink-0 rounded-xl bg-card text-primary hover:bg-accent aria-expanded:bg-accent dark:bg-card dark:hover:bg-accent dark:aria-expanded:bg-accent md:hidden">
            <SlidersHorizontal aria-hidden className="size-5" />
            {hasFilters && <span aria-hidden className="absolute end-1.5 top-1.5 size-2 rounded-full bg-primary" />}
          </Button>
        </div>
        <div id="transaction-filters" className={`gap-2 md:contents ${filtersOpen ? "grid" : "hidden"}`}>
          <FilterSelect
            icon={CalendarDays}
            value={filters.month}
            onChange={v => v === "custom" ? setChooseMonth(true) : setParam("month", v)}
            placeholder={t.month}
            options={[...months, { value: "custom", label: t.chooseMonth }, { value: ALL, label: t.allTime }]}
          />
          <FilterSelect
            icon={ArrowUpDown}
            value={filters.type}
            onChange={value => setParam("type", value)}
            placeholder={t.typeFilter}
            options={[
              { value: ALL, label: t.allTypes },
              { value: "INCOME", label: t.income },
              { value: "EXPENSE", label: t.expense },
              { value: "TRANSFER", label: t.transfer },
            ]}
          />
          {filters.type !== "TRANSFER" && <FilterSelect
            icon={Grid2X2}
            value={filters.categoryId || ALL}
            onChange={(v) => setParam("categoryId", v)}
            placeholder={t.category}
            options={[
              { value: ALL, label: t.allCategories },
              ...categories.filter(c => filters.type === ALL || c.kind === filters.type).map((c) => ({ value: c.id, label: tCategory(dict, c.name) })),
            ]}
          />}
          <FilterSelect
            icon={CreditCard}
            value={filters.accountId || ALL}
            onChange={(v) => setParam("accountId", v)}
            placeholder={t.account}
            options={[
              { value: ALL, label: t.allAccounts },
              ...accounts.map((a) => ({ value: a.id, label: a.name })),
            ]}
          />
        </div>
      </div>

      {filters.type !== ALL && (
        <dl aria-live="polite" aria-busy={pending} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-3 sm:p-5">
          <dt className="flex items-center gap-2 text-sm font-medium">
            {filters.type === "INCOME" ? <ArrowDown className="size-5 text-positive-strong" />
              : filters.type === "EXPENSE" ? <ArrowUp className="size-5 text-destructive" />
              : <ArrowUpDown className="size-5 text-primary" />}
            {filters.type === "INCOME" ? t.totalIncome : filters.type === "EXPENSE" ? t.totalExpense : t.totalTransfer}
          </dt>
          <dd dir="ltr" className="font-display text-xl font-bold tabular-nums [overflow-wrap:anywhere] sm:text-2xl">
            <MoneyValue>{formatCents(filters.type === "INCOME" ? income : filters.type === "EXPENSE" ? expense : transferred, currency)}</MoneyValue>
          </dd>
        </dl>
      )}

      <Dialog open={chooseMonth} onOpenChange={setChooseMonth}>
        <DialogContent className="rounded-3xl p-5 sm:max-w-xs">
          <DialogTitle className="pe-6">{t.chooseMonth}</DialogTitle>
          <form className="grid gap-4" onSubmit={event => {
            event.preventDefault();
            const value = String(new FormData(event.currentTarget).get("month"));
            setChooseMonth(false);
            setParam("month", value);
          }}>
            <Input type="month" name="month" required aria-label={t.month} placeholder="YYYY-MM"
              pattern="[0-9]{4}-(0[1-9]|1[0-2])" min="0001-01" max="9999-12"
              defaultValue={/^\d{4}-\d{2}$/.test(filters.month) ? filters.month : currentMonth}
              className="h-11 min-w-0 rounded-xl" />
            <Button type="submit" className="h-11 rounded-full">{t.applyMonth}</Button>
          </form>
        </DialogContent>
      </Dialog>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold leading-tight tracking-tight">{t.history}</h2>
        <button type="button" aria-expanded={filtersOpen} aria-controls="transaction-filters"
          onClick={() => setFiltersOpen(!filtersOpen)}
          className="flex min-h-9 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-xs font-semibold text-primary md:hidden">
          <CalendarDays className="size-3.5" />
          {months.find(option => option.value === filters.month)?.label ?? t.allTime}
        </button>
      </div>
      {groups.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            {t.noMatch}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <section key={group.label} className="overflow-hidden rounded-xl border bg-card">
              <p className="bg-primary/7 px-3 py-2 text-xs font-semibold capitalize text-primary">
                {group.label}
              </p>
              <div className="divide-y px-1 sm:px-2">
                  {group.items.map((item) => (
                    <SwipeTransactionRow
                      key={item.row.id}
                      tx={item.row}
                      open={openRow === item.row.id}
                      onOpenChange={(next) => setOpenRow(next ? item.row.id : null)}
                      onEdit={() => openEdit(item.edit)}
                      onDelete={() => remove(item.row.id)}
                      deleting={deleting}
                    />
                  ))}
              </div>
            </section>
          ))}
          {nextCursor && (
            <Button variant="outline" className="w-full" disabled={pending}
              onClick={loadMore}>
              {pending ? dict.common.loading : t.loadMore}
            </Button>
          )}
        </div>
      )}

      {open && (
        <TransactionDialog
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (!nextOpen && autoNew) setParam("new", "");
          }}
          accounts={accounts}
          categories={categories}
          initial={editing}
          deleting={deleting}
          onDelete={remove}
        />
      )}
    </div>
  );
}

function FilterSelect({
  icon: Icon,
  value,
  onChange,
  placeholder,
  options,
}: {
  icon: LucideIcon;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange(v as string)}
      items={options}
    >
      <SelectTrigger aria-label={placeholder} className="w-full min-w-0 rounded-xl bg-card px-3 hover:bg-accent data-[size=default]:h-11 dark:bg-card dark:hover:bg-accent">
        <Icon className="size-4 text-primary" />
        <SelectValue className="min-w-0 truncate text-start" placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
