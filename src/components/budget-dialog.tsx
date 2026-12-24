"use client";

import { useActionState, useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CategoryIcon } from "@/components/category-icon";
import { MoneyAmount, MoneyInput } from "@/components/money-visibility";
import { useDict } from "@/components/i18n-provider";
import { centsToInput } from "@/lib/money";
import type { BudgetCategory } from "@/lib/budgets";
import { saveBudget, deleteBudget, type ActionState } from "@/app/(dashboard)/budgets/actions";

export function BudgetDialog({ initial, categories, currency, onClose }: {
  initial: BudgetCategory;
  categories: BudgetCategory[];
  currency: string;
  onClose: () => void;
}) {
  const [categoryId, setCategoryId] = useState(initial.id);
  const [amount, setAmount] = useState(() => initial.limitCents === null ? "" : centsToInput(initial.limitCents));
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDelete] = useTransition();
  const dict = useDict();
  const t = dict.budgets;
  const d = t.dialog;
  const editing = initial.limitCents !== null;
  const selected = categories.find(c => c.id === categoryId) ?? initial;
  const [state, formAction, saving] = useActionState<ActionState, FormData>(async (prev, data) => {
    const result = await saveBudget(prev, data);
    if (result.ok) {
      toast.success(t.toast.saved);
      onClose();
    }
    return result;
  }, {});

  function remove() {
    startDelete(async () => {
      const result = await deleteBudget(initial.id);
      if (result.ok) {
        toast.success(t.toast.removed);
        onClose();
      } else {
        toast.error(result.error ?? dict.common.couldNotRemove);
      }
    });
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] gap-5 overflow-y-auto rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader className="px-5 text-center">
          <DialogTitle className="text-xl font-semibold">
            {confirming ? t.removeTitle : editing ? d.editTitle : d.newTitle}
          </DialogTitle>
          <DialogDescription>{confirming ? t.removeHint : d.description}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-2xl border bg-muted/50 p-3">
          <CategoryIcon icon={selected.icon} className="rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{selected.name}</p>
            <p className="text-xs text-muted-foreground">{t.spentThisMonth}</p>
          </div>
          <bdi dir="ltr" className="max-w-[45%] font-semibold tabular-nums [overflow-wrap:anywhere]">
            <MoneyAmount cents={selected.spentCents} currency={currency} />
          </bdi>
        </div>

        {confirming ? (
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-11 rounded-xl" onClick={() => setConfirming(false)} disabled={deleting}>
              {dict.common.cancel}
            </Button>
            <Button variant="destructive" className="h-11 rounded-xl" onClick={remove} disabled={deleting}>
              {deleting && <Loader2 className="size-4 animate-spin" />}
              {dict.common.remove}
            </Button>
          </div>
        ) : (
          <form action={formAction} className="space-y-5">
            <input type="hidden" name="categoryId" value={selected.id} />
            {!editing && (
              <div className="space-y-2">
                <Label id="budget-category-label">{d.category}</Label>
                <Select value={selected.id} onValueChange={v => v && setCategoryId(v)}
                  items={categories.map(c => ({ value: c.id, label: c.name }))}>
                  <SelectTrigger className="w-full rounded-xl px-3 data-[size=default]:h-12" aria-labelledby="budget-category-label">
                    <SelectValue placeholder={d.selectCategory} />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        <CategoryIcon icon={c.icon} size="sm" className="size-7" />{c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="amount">{d.monthlyLimit}</Label>
              <div className="relative">
                <MoneyInput id="amount" name="amount" placeholder="0.00" required
                  className="h-13 rounded-xl ps-4 pe-16 font-semibold tabular-nums md:text-lg"
                  value={amount} onChange={e => setAmount(e.target.value)} />
                <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-xs font-semibold text-muted-foreground">
                  {currency}
                </span>
              </div>
              {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {editing && (
                <Button type="button" variant="destructive" className="h-12 rounded-xl px-3"
                  disabled={saving} onClick={() => setConfirming(true)}>
                  <Trash2 className="size-4" />{dict.common.remove}
                </Button>
              )}
              <Button type="submit" disabled={saving} className="h-12 flex-1 rounded-xl font-semibold">
                {saving && <Loader2 className="size-4 animate-spin" />}
                {editing ? d.submitSave : d.submitSet}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
