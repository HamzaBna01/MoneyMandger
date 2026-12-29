"use client";

import { MoneyInput } from "@/components/money-visibility";
import { useActionState, useEffect, useCallback, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2, Pencil, Ban, Trash2, Wallet } from "lucide-react";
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

function NetworkBadge({ value }: { value: typeof cardNetworks[number] }) {
  const marks = {
    Visa: <span className="font-black italic" style={{ color: "#193898" }}>VISA</span>,
    Mastercard: <span className="flex -space-x-1.5" dir="ltr"><span className="size-3 rounded-full bg-red-600" /><span className="size-3 rounded-full bg-orange-400/90" /></span>,
    "American Express": <span className="rounded bg-blue-600 px-0.5" style={{ color: "white" }}>AMEX</span>,
    Discover: <span className="size-3 rounded-full bg-gradient-to-br from-orange-300 to-orange-600" />,
    UnionPay: <span className="flex -skew-x-12" dir="ltr"><span className="h-3 w-2 rounded-s-sm bg-red-600" /><span className="h-3 w-2 bg-blue-700" /><span className="h-3 w-2 rounded-e-sm bg-teal-600" /></span>,
    Other: <Pencil className="size-3.5" />,
    None: <Ban className="size-3.5" />,
  };
  return (
    <span aria-hidden className="grid h-6 w-9 shrink-0 place-items-center rounded-md border bg-white text-[9px] font-bold text-slate-600">
      {marks[value]}
    </span>
  );
}

function SubmitButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  const d = useDict().accounts.dialog;
  return (
    <Button type="submit" disabled={pending} className="min-h-12 flex-1 rounded-2xl px-4 font-semibold sm:flex-none">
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
  const networks = cardNetworks.map(value => ({
    value,
    label: value === "Other" ? t.otherNetwork : value === "None" ? t.noLogo : value,
  }));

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
  const dialog = useRef<HTMLDivElement>(null);

  // Mobile keyboards can shrink and pan the visual viewport without changing dvh.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) return;
    function resize() {
      const el = dialog.current;
      if (!el || !viewport || viewport.scale !== 1) return;
      el.style.setProperty("--visible-height", viewport.height + "px");
      el.style.setProperty("--visible-top", viewport.offsetTop + "px");
    }
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [open]);

  const observeFields = useCallback((scroller: HTMLDivElement | null) => {
    if (!scroller) return;
    const observer = new ResizeObserver(() => {
      const field = document.activeElement;
      if (!field?.matches("input, select, [role=combobox]") || !scroller.contains(field)) return;
      const bounds = scroller.getBoundingClientRect();
      const rect = field.getBoundingClientRect();
      if (rect.bottom > bounds.bottom || rect.top < bounds.top) {
        scroller.scrollTop += rect.top - bounds.top - (bounds.height - rect.height) / 2;
      }
    });
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={dialog}
        initialFocus={dialog}
        className="flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-clip rounded-3xl p-0 sm:max-w-[min(56rem,calc(100vw-2rem))] max-sm:top-[var(--visible-top,0px)] max-sm:h-[var(--visible-height,100dvh)] max-sm:max-h-none max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-none max-sm:pt-[env(safe-area-inset-top)] [&>[data-slot=dialog-close]]:size-11 [&>[data-slot=dialog-close]]:top-[calc(.375rem+env(safe-area-inset-top))] rtl:[&>[data-slot=dialog-close]]:right-auto rtl:[&>[data-slot=dialog-close]]:left-2"
      >
        <DialogHeader className="shrink-0 gap-1 border-b px-4 py-3 pe-14 sm:ps-6">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <Wallet className="size-8 rounded-xl bg-primary/10 p-1.5 text-primary" />{editing ? d.editTitle : d.newTitle}</DialogTitle>
          <DialogDescription className="max-sm:sr-only">{d.description}</DialogDescription>
        </DialogHeader>

        <form action={formAction} className="flex min-h-0 flex-col max-sm:flex-1">
          <div ref={observeFields} className="grid min-h-0 flex-auto grid-cols-1 content-start gap-5 overflow-y-auto overscroll-contain scroll-py-4 p-4 md:grid-cols-[minmax(0,.9fr)_minmax(0,1fr)] md:p-6 [&_[data-slot=input]]:h-12 [&_[data-slot=input]]:rounded-xl [&_[data-slot=input]]:bg-background/60">
            <div className="min-w-0 space-y-4">
              {editing && <input type="hidden" name="id" value={initial!.id} />}
              <input type="hidden" name="isPrimary" value={isPrimary ? "1" : ""} />

              <p className="text-xs leading-relaxed text-muted-foreground sm:hidden" aria-hidden>{d.description}</p>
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

              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-end gap-3">
                <div className="flex min-w-0 flex-col gap-2">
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
                    <SelectTrigger id="account-type" className="w-full rounded-xl bg-background/60 data-[size=default]:h-12">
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

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border bg-muted/40 p-3 has-checked:border-primary/40 has-checked:bg-primary/5">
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
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium">{t.design}</legend>
                <div className="grid grid-cols-3 gap-2">
                  {cardDesigns.map(option => (
                    <label key={option} className="relative flex min-h-12 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-center text-xs font-medium sm:flex-row sm:px-2 has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring">
                      <input className="sr-only" type="radio" name="cardDesign" value={option} checked={design === option} onChange={() => setDesign(option)} />
                      <span className="grid h-5 w-8 shrink-0 place-items-center rounded-md border border-black/15 shadow-sm sm:size-5" style={{ background: `linear-gradient(135deg, ${finishes[option].shine}, ${finishes[option].base})` }}>
                        {design === option && <Check className="size-4" style={{ color: finishes[option].ink }} />}
                      </span>
                      {option}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="relative space-y-2">
                <Label htmlFor="card-network">{t.network}</Label>
                <Select name="cardNetwork" items={networks} value={network}
                  onValueChange={value => {
                    setNetwork(networkOf(value));
                    if (value === "Other") {
                      requestAnimationFrame(() => dialog.current?.querySelector("#network-name")?.scrollIntoView({ block: "nearest" }));
                    }
                  }}>
                  <SelectTrigger id="card-network" className="w-full gap-3 rounded-xl bg-background/60 data-[size=default]:h-12">
                    <NetworkBadge value={network} />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent sideOffset={6} className="rounded-2xl shadow-xl">
                    {networks.map(({ value, label }) => (
                      <SelectItem key={value} value={value} className="cursor-pointer rounded-xl sm:min-h-11">
                        <span className="flex items-center gap-3">
                          <NetworkBadge value={value} />
                          {label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {network === "Other" && <div className="space-y-2">
                <Label htmlFor="network-name">{t.customNetwork}</Label>
                <Input id="network-name" name="cardNetworkName" value={customName} onChange={e => setCustomName(e.target.value)} required maxLength={24} />
              </div>}
            </div>
          </div>
          <footer className="flex shrink-0 items-center justify-end gap-2 border-t bg-popover px-4 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] sm:py-3">
            {editing && (
              <Button
                type="button"
                variant="destructive"
                className="min-h-11 max-sm:size-11 sm:me-auto"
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
                <span className="max-sm:sr-only">{dict.common.delete}</span>
              </Button>
            )}
            <DialogClose render={<Button type="button" variant="outline" className="min-h-12 rounded-2xl max-sm:hidden" />}>{dict.common.cancel}</DialogClose>
            <SubmitButton editing={editing} />
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
