"use client";

import { MoneyInput } from "@/components/money-visibility";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Trash2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { PhysicalCard } from "./physical-card";
import { cardDesigns, cardNetworks, designOf, finishes, networkOf, type CardAppearance } from "@/lib/card-appearance";
import { formatCents, parseToCents } from "@/lib/money";
import { ACCOUNT_TYPES } from "@/lib/accounts";
import { useDict } from "@/components/i18n-provider";
import {
  saveAccount,
  deleteAccount,
  type ActionState,
} from "@/app/(dashboard)/accounts/actions";

export interface AccountInitial extends CardAppearance {
  id?: string;
  name: string;
  type: string;
  amount: string;
  isPrimary?: boolean;
}

function SubmitButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  const d = useDict().accounts.dialog;
  return (
    <Button type="submit" disabled={pending} className="min-h-11 flex-1 sm:flex-none">
      {pending && <Loader2 className="size-4 animate-spin" />}
      {editing ? d.submitSave : d.submitAdd}
    </Button>
  );
}

export function AccountDialog({
  open,
  onOpenChange,
  initial,
  currency,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: AccountInitial | null;
  currency: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(saveAccount, {});
  const [deleting, startDelete] = useTransition();
  const [type, setType] = useState(initial?.type ?? "BANK");
  const [isPrimary, setIsPrimary] = useState(initial?.isPrimary ?? false);
  const dict = useDict();
  const t = dict.accounts;
  const d = t.dialog;

  const [name, setName] = useState(initial?.name ?? "");
  const [amount, setAmount] = useState(initial?.amount ?? "0");
  const [design, setDesign] = useState(designOf(initial?.cardDesign));
  const [network, setNetwork] = useState(networkOf(initial ? initial.cardNetwork : "Visa"));
  const [customName, setCustomName] = useState(initial?.cardNetworkName ?? "");
  const cents = parseToCents(amount);

  useEffect(() => {
    if (state.ok) {
      toast.success(initial?.id ? t.toast.updated : t.toast.added);
      onOpenChange(false);
    } else if (state.error) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const editing = !!initial?.id;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="shrink-0 border-b px-4 py-3 pe-12 sm:px-6">
          <DialogTitle>{editing ? d.editTitle : d.newTitle}</DialogTitle>
          <DialogDescription>{d.description}</DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex min-h-0 flex-col">
          <div className="grid min-h-0 gap-5 overflow-y-auto overscroll-contain p-4 md:grid-cols-[.9fr_1fr] md:p-6">
            <div className="min-w-0 space-y-4">
              {editing && <input type="hidden" name="id" value={initial!.id} />}
              <input type="hidden" name="isPrimary" value={isPrimary ? "1" : ""} />

              <div className="space-y-2">
                <Label htmlFor="name">{d.name}</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder={d.namePlaceholder}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  maxLength={80}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="account-type">{d.type}</Label>
                  <Select
                    name="type"
                    value={type}
                    onValueChange={(v) => setType(v as string)}
                    items={ACCOUNT_TYPES.map((at) => ({
                      value: at.value,
                      label: t.types[at.value],
                    }))}
                  >
                    <SelectTrigger id="account-type" className="w-full">
                      <SelectValue placeholder={d.type} />
                    </SelectTrigger>
                    <SelectContent>
                      {ACCOUNT_TYPES.map((at) => (
                        <SelectItem key={at.value} value={at.value}>
                          {t.types[at.value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="amount">
                    {editing ? d.balance : d.startingBalance} ({currency})
                  </Label>
                  <MoneyInput
                    id="amount"
                    name="amount"
                    placeholder="0.00"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    required
                  />
                </div>
              </div>

              <label className="flex items-start justify-between gap-3 rounded-lg border p-3">
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium">{d.mainAccount}</span>
                  <span className="block text-xs text-muted-foreground">
                    {d.mainAccountHint}
                  </span>
                </span>
                <Switch checked={isPrimary} onCheckedChange={setIsPrimary} />
              </label>

            </div>
            <div className="min-w-0 space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">{t.preview}</h3>
                <PhysicalCard name={name.trim() || t.previewName} main={isPrimary}
                  amount={Number.isFinite(cents) ? formatCents(cents, currency) : "—"}
                  balanceLabel={editing ? d.balance : d.startingBalance}
                  typeLabel={t.types[type as keyof typeof t.types]}
                  cardDesign={design} cardNetwork={network} cardNetworkName={customName} />
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">{t.design}</legend>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {cardDesigns.map(option => (
                    <label key={option} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-2 text-xs has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring">
                      <input className="sr-only" type="radio" name="cardDesign" value={option} checked={design === option} onChange={() => setDesign(option)} />
                      <span className="size-4 shrink-0 rounded-sm border border-black/15" style={{ background: `linear-gradient(135deg, ${finishes[option].shine}, ${finishes[option].base})` }} />
                      {option}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-2">
                <Label htmlFor="card-network">{t.network}</Label>
                <select id="card-network" name="cardNetwork" value={network} onChange={e => setNetwork(networkOf(e.target.value))}
                  className="h-11 w-full rounded-lg border border-input bg-popover px-3">
                  {cardNetworks.map(option => <option key={option} value={option}>{option === "Other" ? t.otherNetwork : option === "None" ? t.noLogo : option}</option>)}
                </select>
              </div>
              {network === "Other" && <div className="space-y-2">
                <Label htmlFor="network-name">{t.customNetwork}</Label>
                <Input id="network-name" name="cardNetworkName" value={customName} onChange={e => setCustomName(e.target.value)} required maxLength={24} />
              </div>}
            </div>
          </div>
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-4 py-3">
            {editing && (
              <Button
                type="button"
                variant="destructive"
                className="sm:me-auto"
                disabled={deleting}
                onClick={() => {
                  startDelete(async () => {
                    const res = await deleteAccount(initial!.id!);
                    if (res.ok) {
                      toast.success(t.toast.deleted);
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
            <DialogClose render={<Button type="button" variant="outline" />}>{dict.common.cancel}</DialogClose>
            <SubmitButton editing={editing} />
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
