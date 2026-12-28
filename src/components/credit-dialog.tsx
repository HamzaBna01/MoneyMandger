"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { ArrowDownLeft, ArrowUpRight, History, Loader2, Pencil, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { MoneyAmount, MoneyInput } from "@/components/money-visibility";
import { useDict } from "@/components/i18n-provider";
import { centsToInput, parseToCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import { saveCredit, addPayment, deleteCredit, getCreditPayments } from "@/app/(dashboard)/credits/actions";
import type { CreditView, CreditAccount } from "./credits-client";

export type CreditMode = "edit" | "payment" | "details";

function AccountPicker({ accounts, credit, currency, direction, paying }: {
  accounts: CreditAccount[];
  credit?: CreditView;
  currency: string;
  direction: CreditView["direction"];
  paying: boolean;
}) {
  const dict = useDict();
  const t = dict.credits;
  const eligible = accounts.filter(account => account.currency === currency);
  // Never apply a historical principal just because the user edited the note.
  const defaultId = credit && !paying ? credit.accountId : credit?.accountId ?? eligible[0]?.id;
  const [id, setId] = useState(defaultId ?? "");
  const selected = eligible.find(account => account.id === id);
  const changingAccount = credit && !paying && id !== (credit.accountId ?? "");
  const changingDirection = credit && !paying && direction !== credit.direction;
  const incoming = paying ? direction === "LENT" : direction === "BORROWED";
  const Arrow = incoming ? ArrowDownLeft : ArrowUpRight;
  const items = eligible.map(account => ({ value: account.id, label: account.name }));
  items.push({ value: "", label: t.unlinked });

  return (
    <div className="space-y-2">
      <Label id="credit-account-label">{incoming ? t.receivingAccount : t.payingAccount}</Label>
      <input type="hidden" name="accountId" value={id} />
      <Select value={id} items={items} onValueChange={value => { if (value !== null) setId(value); }}>
        <SelectTrigger aria-labelledby="credit-account-label" className="w-full gap-2 rounded-xl px-3 data-[size=default]:h-12">
          <Wallet className="size-4 text-primary" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {eligible.map(account => (
            <SelectItem key={account.id} value={account.id}>
              <span className="flex flex-wrap items-center justify-between gap-x-2">
                <span>{account.name}{account.isPrimary && <span className="text-xs text-primary"> · {dict.accounts.dialog.mainAccount}</span>}</span>
                <bdi dir="ltr" className="text-xs tabular-nums"><MoneyAmount cents={account.balanceCents} currency={currency} /></bdi>
              </span>
            </SelectItem>
          ))}
          <SelectItem value="">{t.unlinked}</SelectItem>
        </SelectContent>
      </Select>
      {selected ? (
        <p className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Arrow className={cn("size-4", incoming ? "text-primary" : "text-amber-700 dark:text-warning")} />
            {incoming ? t.increase : t.decrease}
          </span>
          <bdi dir="ltr" className="font-semibold tabular-nums"><MoneyAmount cents={selected.balanceCents} currency={currency} /></bdi>
        </p>
      ) : !changingAccount && !changingDirection && (
        <p className="text-xs text-muted-foreground">{eligible.length ? t.trackingOnly : t.noAccounts}</p>
      )}
      {(changingAccount || changingDirection) && (
        <p role="status" className="rounded-lg bg-warning/10 p-2 text-xs">
          {changingAccount && !id ? t.unlinkWarning : t.recalculate}
          {changingDirection && credit.paidCents > 0 && <> {t.reversePayments}</>}
        </p>
      )}
    </div>
  );
}

function PaymentHistory({ credit, accounts }: { credit: CreditView; accounts: CreditAccount[] }) {
  const dict = useDict();
  const t = dict.credits;
  const [payments, setPayments] = useState<Awaited<ReturnType<typeof getCreditPayments>>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getCreditPayments(credit.id).then(
      result => { if (active) setPayments(result); },
      () => { if (active) setFailed(true); }
    );
    return () => { active = false; };
  }, [credit.id]);

  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 font-semibold"><History className="size-4 text-primary" />{t.history}</h3>
      {failed ? <p role="alert">{t.historyFailed}</p> : !payments ? (
        <p role="status" className="py-2 text-sm text-muted-foreground">{dict.common.loading}…</p>
      ) : payments.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{t.noPayments}</p>
      ) : (
        <ul className="max-h-56 divide-y overflow-y-auto overscroll-contain">
          {payments.map(payment => (
            <li key={payment.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0 text-xs text-muted-foreground">
                {payment.date} · {accounts.find(a => a.id === payment.accountId)?.name ?? t.unlinked}
                {payment.note && <p dir="auto" className="mt-1 text-sm text-foreground [overflow-wrap:anywhere]">{payment.note}</p>}
              </div>
              <bdi dir="ltr" className="font-semibold tabular-nums"><MoneyAmount cents={payment.amountCents} currency={credit.currency} /></bdi>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CreditDialog({ mode: initialMode, credit, currency, accounts, editable, onClose, onSaved }: {
  mode: CreditMode;
  accounts: CreditAccount[];
  credit?: CreditView;
  currency: string;
  editable: boolean;
  onClose: () => void;
  onSaved: (settled: boolean) => void;
}) {
  const dict = useDict();
  const t = dict.credits;
  const d = t.dialog;
  const [mode, setMode] = useState<CreditMode | "delete">(initialMode);
  const [direction, setDirection] = useState(credit?.direction ?? "LENT");
  const [payment, setPayment] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const remaining = credit ? credit.totalCents - credit.paidCents : 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !editable) return;
    const data = new FormData(event.currentTarget);
    const amount = parseToCents(String(data.get(mode === "payment" ? "amount" : "total")));
    setError("");
    if (mode === "payment" && amount > remaining) return setError(t.exceeds);
    if (mode === "edit" && credit && amount < credit.paidCents) return setError(t.belowPaid);

    start(async () => {
      try {
        if (mode === "delete" && credit) {
          const result = await deleteCredit(credit.id, credit.version);
          if (!result.ok) return setError(result.error ?? dict.common.couldNotDelete);
          toast.success(t.toast.deleted);
        } else if (mode === "payment" && credit) {
          const result = await addPayment(credit.id, credit.version, data);
          if (!result.ok) return setError(result.error ?? t.toast.paymentFailed);
          toast.success(t.toast.paymentAdded);
        } else if (mode === "edit") {
          const result = await saveCredit({}, data);
          if (!result.ok) return setError(result.error ?? dict.common.couldNotUpdate);
          toast.success(credit ? t.toast.updated : t.toast.added);
        }
        // Commit the dialog and filter change with the refreshed server list.
        start(() => {
          if (mode === "payment") onSaved(amount === remaining);
          if (mode === "edit") onSaved(amount === credit?.paidCents);
          onClose();
        });
      } catch {
        setError(dict.common.couldNotUpdate);
      }
    });
  }

  const title = {
    edit: credit ? d.editTitle : d.newTitle,
    details: t.details,
    payment: t.recordPayment,
    delete: t.deleteTitle,
  }[mode];
  const field = "h-12 rounded-xl px-3";
  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) onClose(); }}>
      <DialogContent className="max-h-[92dvh] gap-5 overflow-y-auto rounded-3xl p-5 sm:max-w-md sm:p-6">
        <DialogHeader className="px-6 text-center">
          <DialogTitle className="text-xl leading-snug font-semibold">{title}</DialogTitle>
          <DialogDescription className={mode === "details" ? "sr-only" : "leading-relaxed"}>
            {mode === "delete" ? t.deleteHint : mode === "payment" ? t.paymentDescription : d.description}
          </DialogDescription>
        </DialogHeader>

        {credit && mode !== "edit" && (
          <div className="space-y-3 rounded-2xl border bg-muted/50 p-4">
            <div className="space-y-1 [overflow-wrap:anywhere]">
              <p dir="auto" className="text-base font-semibold">{credit.contactName}</p>
              <p className="text-xs text-muted-foreground">
                {credit.direction === "LENT" ? t.direction.lent : t.direction.borrowed}
                {credit.dueLabel && <> · {t.due} {credit.dueLabel}</>}
              </p>
              <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground"><Wallet className="size-3.5" />{accounts.find(a => a.id === credit.accountId)?.name ?? t.unlinked}</p>
              {credit.description && <p dir="auto" className="pt-1">{credit.description}</p>}
            </div>
            <dl className="space-y-2 border-t pt-3">
              {([["total", credit.totalCents], ["paid", credit.paidCents], ["remaining", remaining]] as const).map(([key, cents]) => (
                <div key={key} className="flex flex-wrap justify-between gap-1 text-sm last:font-semibold">
                  <dt>{t[key]}</dt>
                  <dd dir="ltr" className="tabular-nums"><MoneyAmount cents={cents} currency={currency} /></dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {mode === "details" && credit ? (
          <>
            <PaymentHistory credit={credit} accounts={accounts} />
            {editable && (
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive" className="size-11 rounded-xl" aria-label={dict.common.delete}
                  title={dict.common.delete} onClick={() => setMode("delete")}><Trash2 /></Button>
                <Button variant="outline" className="h-11 flex-1 rounded-xl" onClick={() => setMode("edit")}><Pencil />{t.edit}</Button>
                {remaining > 0 && <Button className="h-11 flex-auto rounded-xl" onClick={() => setMode("payment")}>{t.recordPayment}</Button>}
              </div>
            )}
          </>
        ) : editable && (
          <form key={mode} onSubmit={submit} className="space-y-4">
            {mode === "edit" && (
              <>
                {credit && (
                  <>
                    <input type="hidden" name="id" value={credit.id} />
                    <input type="hidden" name="version" value={credit.version} />
                  </>
                )}
                <fieldset aria-label={d.direction} className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1">
                  {(["LENT", "BORROWED"] as const).map(value => {
                    const lent = value === "LENT";
                    const Arrow = lent ? ArrowDownLeft : ArrowUpRight;
                    return (
                      <label key={value} className={cn("flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring",
                        direction === value ? "bg-popover shadow-sm" : "text-muted-foreground")}>
                        <input type="radio" name="direction" className="sr-only" value={value} checked={direction === value} onChange={() => setDirection(value)} />
                        <Arrow className={cn("size-4", lent ? "text-primary" : "text-warning")} />
                        {lent ? t.direction.lent : t.direction.borrowed}
                      </label>
                    );
                  })}
                </fieldset>
                <div className="space-y-2">
                  <Label htmlFor="contactName">{d.contact}</Label>
                  <Input id="contactName" name="contactName" defaultValue={credit?.contactName} className={field} required />
                </div>
                <AccountPicker accounts={accounts} credit={credit} currency={currency} direction={direction} paying={false} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="total">{d.amount} ({currency})</Label>
                    <MoneyInput id="total" name="total" className={field} defaultValue={credit ? centsToInput(credit.totalCents) : ""} required />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="dueDate">{d.dueDate}</Label>
                    <Input id="dueDate" name="dueDate" className={field} type="date" defaultValue={credit?.dueDate} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">{d.descriptionLabel}</Label>
                  <Input id="description" name="description" className={field} maxLength={280} defaultValue={credit?.description ?? ""} />
                </div>
              </>
            )}
            {mode === "payment" && (
              <>
                <AccountPicker accounts={accounts} credit={credit} currency={currency} direction={direction} paying />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <Label htmlFor="amount">{d.amount} ({currency})</Label>
                    <Button type="button" variant="link" className="px-0 text-xs" onClick={() => setPayment(centsToInput(remaining))}>{t.fullBalance}</Button>
                  </div>
                  <MoneyInput id="amount" name="amount" className={field} required value={payment} onChange={e => setPayment(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="note">{t.note} ({dict.common.optional})</Label>
                  <Input id="note" name="note" className={field} maxLength={280} />
                </div>
              </>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-3 pt-1">
              {mode === "delete" && <Button type="button" variant="outline" className="h-12 flex-1 rounded-xl" disabled={pending}
                onClick={() => { setError(""); setMode("details"); }}>{dict.common.cancel}</Button>}
              <Button type="submit" variant={mode === "delete" ? "destructive" : "default"} disabled={pending} className="h-12 flex-1 rounded-xl font-semibold">
                {pending && <Loader2 className="animate-spin" />}
                {mode === "delete" ? dict.common.delete : mode === "payment" ? t.recordPayment : credit ? d.submitSave : d.submitAdd}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
