"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, ArrowUpDown, CalendarDays, CreditCard, Grid2X2, Plus, Search, Wallet, Wifi, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { deleteTransaction } from "@/app/(dashboard)/transactions/actions";
import { toast } from "sonner";
import type { TxRowData } from "@/components/transaction-row";
import {
  TransactionDialog,
  type AccountOption,
  type CategoryOption,
  type TxInitial,
} from "@/components/transaction-dialog";
import { formatSignedCents } from "@/lib/money";
import { useDict } from "@/components/i18n-provider";
import { tCategory } from "@/lib/i18n/get-dictionary";

export interface TxGroup {
  label: string;
  items: { row: TxRowData; edit: TxInitial }[];
}

const ALL = "all";

export function TransactionsClient({
  groups,
  sort,
  income,
  expense,
  currency,
  accounts,
  categories,
  months,
  filters,
  autoNew,
}: {
  groups: TxGroup[];
  sort: "newest" | "oldest";
  income: number;
  expense: number;
  currency: string;
  accounts: AccountOption[];
  categories: CategoryOption[];
  months: { value: string; label: string }[];
  filters: { q: string; accountId: string; categoryId: string; month: string };
  autoNew: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const dict = useDict();
  const t = dict.transactions;

  const [open, setOpen] = useState(autoNew);
  const [editing, setEditing] = useState<TxInitial | null>(null);
  const [q, setQ] = useState(filters.q);

  const [openRow, setOpenRow] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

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
    if (!value || value === ALL) params.delete(key);
    else params.set(key, value);
    params.delete("new");
    startTransition(() => router.replace(`/transactions?${params.toString()}`, { scroll: false }));
  }

  // Debounced search.
  useEffect(() => {
    const id = setTimeout(() => {
      if (q !== filters.q) setParam("q", q);
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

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
      <header className="relative isolate overflow-hidden rounded-2xl border border-emerald-800/15 bg-[#edf6e8] p-4 text-[#163e2d] sm:p-6 dark:border-white/10 dark:bg-[#19382b] dark:text-emerald-50">
        <div aria-hidden="true" className="pointer-events-none absolute -end-2 -top-5 -z-10 h-32 w-28 rounded-full bg-lime-300/25 sm:end-10 sm:top-2 sm:scale-150">
          <div className="absolute start-2 top-14 h-12 w-20 rotate-12 rounded-lg bg-emerald-950 shadow-md" />
          <div className="absolute start-0 top-11 h-12 w-20 -rotate-12 rounded-lg border border-white/30 bg-linear-to-br from-lime-400 via-green-500 to-emerald-700 p-2 shadow-lg">
            <div className="flex items-center justify-between"><i className="h-2 w-3 rounded-xs bg-amber-100" /><Wifi className="size-3 rotate-90 text-white" /></div>
            <div className="mt-3 h-1 w-8 rounded bg-white/85" />
          </div>
        </div>
        <div className="min-h-20 pe-20 sm:pe-48">
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{t.title}</h1>
          <p className="mt-1 max-w-md text-sm leading-snug opacity-80">{t.subtitle}</p>
        </div>
        <Button onClick={openAdd} className="mt-2 h-11 w-full rounded-xl bg-emerald-800 font-semibold text-white hover:bg-emerald-900 sm:w-auto">
          <Plus className="size-4" />{t.add}
        </Button>
      </header>

      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { label: t.income, value: income, Icon: ArrowDownLeft, tone: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
          { label: t.expense, value: -expense, Icon: ArrowUpRight, tone: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200" },
          { label: dict.reports.net, value: income - expense, Icon: Wallet, tone: "bg-muted text-foreground" },
        ].map(({ label, value, Icon, tone }) => (
          <div key={label} className={`min-w-0 rounded-xl p-2.5 ring-1 ring-inset ring-foreground/5 sm:p-4 ${tone}`}>
            <dt className="flex flex-wrap items-center gap-1 text-xs font-medium"><Icon className="size-4" />{label}</dt>
            <dd dir="ltr" className="mt-1.5 text-start text-sm font-bold tabular-nums [overflow-wrap:anywhere] sm:text-xl rtl:text-right">{formatSignedCents(value, currency)}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-[1.5fr_repeat(3,minmax(0,1fr))]">
          <div className="relative min-w-0 sm:col-span-3 lg:col-span-1">
            <Search className="absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.searchNotes}
              aria-label={t.searchNotes}
              className="h-11 rounded-xl bg-card ps-9"
            />
          </div>
          <FilterSelect
            icon={CalendarDays}
            value={filters.month || ALL}
            onChange={(v) => setParam("month", v)}
            placeholder={t.month}
            options={[{ value: ALL, label: t.allTime }, ...months]}
          />
          <FilterSelect
            icon={Grid2X2}
            value={filters.categoryId || ALL}
            onChange={(v) => setParam("categoryId", v)}
            placeholder={t.category}
            options={[
              { value: ALL, label: t.allCategories },
              ...categories.map((c) => ({ value: c.id, label: tCategory(dict, c.name) })),
            ]}
          />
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

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold leading-tight tracking-tight">{t.history}</h2>
        <div className="shrink-0">
          <FilterSelect icon={ArrowUpDown} value={sort} onChange={(v) => setParam("sort", v)} placeholder={t.sortOrder}
            options={[{ value: "newest", label: t.newest }, { value: "oldest", label: t.oldest }]} />
        </div>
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
              <p className="bg-emerald-50 px-3 py-2 text-xs font-semibold capitalize text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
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
      <SelectTrigger aria-label={placeholder} className="w-full min-w-0 rounded-xl bg-card px-3 data-[size=default]:h-11">
        <Icon className="size-4 text-emerald-700 dark:text-emerald-300" />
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
