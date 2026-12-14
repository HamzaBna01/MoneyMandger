"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { ArrowDownLeft, ArrowUpRight, ArrowRightLeft, Loader2, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogClose,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDict } from "@/components/i18n-provider";
import { tCategory } from "@/lib/i18n/get-dictionary";
import { fmt } from "@/lib/i18n/interpolate";
import { cn } from "@/lib/utils";
import {
  saveTransaction,
  deleteTransaction,
  type ActionState,
} from "@/app/(dashboard)/transactions/actions";

export interface AccountOption {
  id: string;
  name: string;
}
export interface CategoryOption {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
}

export interface TxInitial {
  id?: string;
  type: "EXPENSE" | "INCOME" | "TRANSFER";
  amount: string;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  date: string; // yyyy-MM-dd
  note?: string;
}

const TYPE_OPTIONS = [
  { value: "EXPENSE", Icon: ArrowUpRight },
  { value: "INCOME", Icon: ArrowDownLeft },
  { value: "TRANSFER", Icon: ArrowRightLeft },
] as const;

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function SubmitButton({ editing, deleting }: { editing: boolean; deleting: boolean }) {
  const { pending } = useFormStatus();
  const d = useDict().transactions.dialog;
  return (
    <Button type="submit" className="h-11 flex-1 rounded-xl sm:flex-none" disabled={pending || deleting}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      {editing ? d.submitSave : d.submitAdd}
    </Button>
  );
}

export function TransactionDialog({
  open,
  onOpenChange,
  accounts,
  categories,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: AccountOption[];
  categories: CategoryOption[];
  initial?: TxInitial | null;
}) {
  const [state, formAction, saving] = useActionState<ActionState, FormData>(saveTransaction, {});
  const [deleting, startDelete] = useTransition();
  const dict = useDict();
  const d = dict.transactions.dialog;
  const typeLabel: Record<TxInitial["type"], string> = {
    EXPENSE: d.typeExpense,
    INCOME: d.typeIncome,
    TRANSFER: d.typeTransfer,
  };

  const [type, setType] = useState<TxInitial["type"]>(initial?.type ?? "EXPENSE");
  const [accountId, setAccountId] = useState(initial?.accountId ?? accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(initial?.toAccountId ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [amount, setAmount] = useState(initial?.amount ?? "");
  const [date, setDate] = useState(initial?.date ?? todayKey());
  const [note, setNote] = useState(initial?.note ?? "");

  useEffect(() => {
    if (state.ok) {
      toast.success(
        initial?.id
          ? dict.transactions.toast.updated
          : dict.transactions.toast.added
      );
      onOpenChange(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const visibleCategories = useMemo(
    () =>
      categories.filter((c) =>
        type === "INCOME" ? c.kind === "INCOME" : c.kind === "EXPENSE"
      ),
    [categories, type]
  );

  const editing = !!initial?.id;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="shrink-0 gap-1 border-b bg-primary/5 px-4 py-4 pe-12 sm:px-6 sm:pe-12">
          <div className="flex items-center gap-2 text-primary">
            <Wallet aria-hidden className="size-5" />
            <DialogTitle className="text-lg font-semibold text-foreground">{editing ? d.editTitle : d.newTitle}</DialogTitle>
          </div>
          <DialogDescription>{d.description}</DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex min-h-0 flex-col">
          <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            {editing && <input type="hidden" name="id" value={initial!.id} />}
            <input type="hidden" name="type" value={type} />

            {/* Type segmented control */}
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
              {TYPE_OPTIONS.map(({ value, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={type === value}
                  onClick={() => {
                    if (type === value) return;
                    setType(value);
                    setCategoryId("");
                  }}
                  className={cn(
                    "flex min-h-11 items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold transition-colors sm:text-sm",
                    type === value
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {typeLabel[value]}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">{d.amount}</Label>
              <Input
                id="amount"
                name="amount"
                inputMode="decimal"
                placeholder="0.00"
                className="h-14 rounded-xl bg-primary/5 px-4 text-2xl font-semibold tabular-nums md:text-2xl"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tx-account">{type === "TRANSFER" ? d.fromAccount : d.account}</Label>
                <Select
                  name="accountId"
                  value={accountId}
                  onValueChange={(v) => {
                    setAccountId(v ?? "");
                    if (v === toAccountId) setToAccountId("");
                  }}
                  items={accounts.map((a) => ({ value: a.id, label: a.name }))}
                >
                  <SelectTrigger id="tx-account" className="w-full min-w-0 rounded-xl data-[size=default]:h-11">
                    <SelectValue placeholder={d.selectAccount} />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {type === "TRANSFER" ? (
                <div className="space-y-2">
                  <Label htmlFor="tx-to-account">{d.toAccount}</Label>
                  <Select
                    name="toAccountId"
                    value={toAccountId}
                    onValueChange={(v) => setToAccountId(v as string)}
                    items={accounts.map((a) => ({ value: a.id, label: a.name }))}
                  >
                    <SelectTrigger id="tx-to-account" className="w-full min-w-0 rounded-xl data-[size=default]:h-11">
                      <SelectValue placeholder={d.selectAccount} />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts
                        .filter((a) => a.id !== accountId)
                        .map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="tx-category">{d.category}</Label>
                  <Select
                    name="categoryId"
                    value={categoryId}
                    onValueChange={(v) => setCategoryId(v as string)}
                    items={visibleCategories.map((c) => ({
                      value: c.id,
                      label: tCategory(dict, c.name),
                    }))}
                  >
                    <SelectTrigger id="tx-category" className="w-full min-w-0 rounded-xl data-[size=default]:h-11">
                      <SelectValue placeholder={d.selectCategory} />
                    </SelectTrigger>
                    <SelectContent>
                      {visibleCategories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {tCategory(dict, c.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="date">{d.date}</Label>
                <Input
                  id="date"
                  name="date"
                  type="date"
                  className="h-11 rounded-xl"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="note">
                  {fmt(d.note, { optional: dict.common.optional })}
                </Label>
                <Input
                  id="note"
                  name="note"
                  placeholder={d.notePlaceholder}
                  className="h-11 rounded-xl"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
          </div>
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-muted/30 px-4 py-3 sm:px-6">
            {editing && (
              <Button
                type="button"
                variant="destructive"
                className="me-auto h-11 rounded-xl"
                disabled={deleting || saving}
                onClick={() => {
                  startDelete(async () => {
                    const res = await deleteTransaction(initial!.id!);
                    if (res.ok) {
                      toast.success(dict.transactions.toast.deleted);
                      onOpenChange(false);
                    } else {
                      toast.error(res.error ?? dict.common.couldNotDelete);
                    }
                  });
                }}
              >
                {deleting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                {dict.common.delete}
              </Button>
            )}
            <DialogClose render={<Button type="button" variant="outline" className="h-11 rounded-xl" />}>
              {dict.common.cancel}
            </DialogClose>
            <SubmitButton editing={editing} deleting={deleting} />
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
