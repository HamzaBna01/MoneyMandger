"use client";

import { useState, useSyncExternalStore } from "react";
import { Layers, Pencil, Plus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accountMeta } from "@/lib/accounts";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  AccountDialog,
  type AccountInitial,
} from "@/components/account-dialog";
import { useDict } from "@/components/i18n-provider";
import { fmt } from "@/lib/i18n/interpolate";
import { CountUp } from "@/components/fx/count-up";

export interface AccountView {
  id: string;
  name: string;
  type: string;
  balanceCents: number;
  amountInput: string;
  isPrimary: boolean;
}

const ACCENTS: Record<string, string> = {
  BANK: "var(--chart-2)",
  SAVINGS: "var(--chart-3)",
  CASH: "var(--positive)",
  CREDIT_CARD: "var(--chart-4)",
};

function subscribeOrder(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("wallet-order", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("wallet-order", onChange);
  };
}

function readOrder(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function orderedCards(accounts: AccountView[], saved: string | null) {
  const fallback = [...accounts].reverse();
  if (!saved) return fallback;
  try {
    const ids: unknown = JSON.parse(saved);
    if (!Array.isArray(ids)) return fallback;
    const remaining = new Map(fallback.map((account) => [account.id, account]));
    const ordered: AccountView[] = [];
    for (const id of ids) {
      const account = remaining.get(id);
      if (account) {
        ordered.push(account);
        remaining.delete(id);
      }
    }
    return [...remaining.values(), ...ordered];
  } catch {
    return fallback;
  }
}

const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

export function AccountsClient({
  accounts,
  currency,
  householdId,
  total,
}: {
  accounts: AccountView[];
  currency: string;
  householdId: string;
  total: number;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AccountInitial | null>(null);
  const dict = useDict();
  const t = dict.accounts;

  const storageKey = `barakah:wallet-order:${householdId}`;
  const savedOrder = useSyncExternalStore(subscribeOrder, () => readOrder(storageKey), () => null);
  const [temporaryOrder, setTemporaryOrder] = useState<string | null>(null);
  const cards = orderedCards(accounts, temporaryOrder ?? savedOrder);
  const front = cards.at(-1);

  function moveCard(card: AccountView) {
    const rest = cards.filter((other) => other.id !== card.id);
    const next = card.id === front?.id ? [card, ...rest] : [...rest, card];
    const order = JSON.stringify(next.map((item) => item.id));
    try {
      localStorage.setItem(storageKey, order);
      setTemporaryOrder(null);
      window.dispatchEvent(new Event("wallet-order"));
    } catch {
      setTemporaryOrder(order);
    }
  }

  function editCard(card: AccountView) {
    setEditing({ ...card, amount: card.amountInput });
    setOpen(true);
  }

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };

  // Share of the money each account holds (accounts in debt don't take a slice).
  const positiveTotal = accounts.reduce((s, a) => s + Math.max(0, a.balanceCents), 0);
  const slices = accounts
    .filter((a) => a.balanceCents > 0)
    .map((a) => ({ ...a, share: a.balanceCents / positiveTotal }));

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_1.1fr]">
      {/* ── Header: total + allocation ── */}
      <section
        className="reveal relative isolate overflow-hidden rounded-3xl border bg-card/50 p-6 backdrop-blur-xl sm:p-8"
        style={stagger(0)}
      >
        <div className="hero-floor -z-10 opacity-30" />
        <div className="pointer-events-none absolute -inset-e-20 -top-24 -z-10 size-72 rounded-full bg-neon/15 blur-3xl" />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{t.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {fmt(accounts.length === 1 ? t.summaryOne : t.summaryOther, {
                amount: formatCents(total, currency),
                count: accounts.length,
              })}
            </p>
          </div>
          <Button
            size="lg"
            className="neon-glow h-11 rounded-full px-5 text-sm font-semibold transition-transform hover:scale-[1.03]"
            onClick={openNew}
          >
            <Plus className="size-4" />
            {t.add}
          </Button>
        </div>

        <div className="mt-6">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            {dict.dashboard.totalBalance}
          </p>
          <CountUp
            cents={total}
            currency={currency}
            duration={1800}
            className={cn(
              "font-display mt-1 block text-4xl font-bold tabular-nums sm:text-5xl",
              total < 0 && "text-negative"
            )}
          />
        </div>

        {slices.length > 0 && (
          <div className="mt-6 space-y-3">
            <div className="flex h-3 w-full gap-1 overflow-hidden rounded-full">
              {slices.map((s, i) => (
                <div
                  key={s.id}
                  className="bar-fill h-full min-w-1.5 rounded-full"
                  style={
                    {
                      flex: `${s.share} 1 0%`,
                      background: ACCENTS[s.type] ?? ACCENTS.BANK,
                      color: ACCENTS[s.type] ?? ACCENTS.BANK,
                      "--i": i,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
              {slices.map((s) => (
                <li key={s.id} className="flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full"
                    style={{
                      background: ACCENTS[s.type] ?? ACCENTS.BANK,
                      boxShadow: `0 0 8px ${ACCENTS[s.type] ?? ACCENTS.BANK}`,
                    }}
                  />
                  <span className="text-muted-foreground">{s.name}</span>
                  <span className="font-semibold tabular-nums">{Math.round(s.share * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {front && (
        <section className="mx-auto w-full max-w-lg px-1 py-2 sm:px-4">
          <div className="isolate grid items-start">
            {cards.map((card, index) => {
              const isFront = card.id === front.id;
              const action = cards.length === 1 ? t.dialog.editTitle : isFront ? t.sendBack : t.bringForward;
              const Icon = accountMeta(card.type).icon;
              return (
                <article
                  key={card.id}
                  className={cn(
                    "col-start-1 row-start-1 overflow-hidden rounded-2xl border bg-popover text-foreground shadow-sm transition-[margin] duration-300 motion-reduce:transition-none",
                    isFront ? "border-primary/30 bg-linear-to-br from-popover to-secondary shadow-lg" : "border-input"
                  )}
                  style={{
                    marginTop: index * 44,
                    marginInline: Math.min(cards.length - 1 - index, 3) * 4,
                  }}
                >
                  <button
                    type="button"
                    title={action}
                    aria-label={`${card.name} — ${action}`}
                    onClick={() => cards.length === 1 ? editCard(card) : moveCard(card)}
                    className="block min-h-16 w-full px-4 text-start focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring sm:px-5"
                  >
                    <span className="flex min-h-11 items-center gap-2">
                      <Icon className="size-4 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1 truncate font-semibold">{card.name}</span>
                      {card.isPrimary && <Star aria-label={t.mainBadge} className="size-4 shrink-0 fill-current text-primary" />}
                    </span>
                    {isFront && (
                      <span className="block pb-5">
                        <span className="block text-sm text-muted-foreground">{t.types[card.type as keyof typeof t.types]}</span>
                        <span className="mt-5 block text-xs text-muted-foreground">{t.dialog.balance}</span>
                        <bdi dir="ltr" className="block text-3xl font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]">{formatCents(card.balanceCents, currency)}</bdi>
                      </span>
                    )}
                  </button>
                  {isFront && (
                    <div className="flex flex-wrap items-center gap-2 border-t px-4 py-3 sm:px-5">
                      <button type="button" onClick={() => editCard(card)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                        <Pencil className="size-4" />{t.dialog.editTitle}
                      </button>
                      {cards.length > 1 && (
                        <button type="button" title={t.sendBack} aria-label={t.sendBack} onClick={() => moveCard(card)} className="ms-auto grid size-11 place-items-center rounded-full border border-primary/25 bg-primary/10 text-primary hover:bg-primary/20">
                          <Layers className="size-5" />
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          {cards.length > 1 && <p className="mt-4 px-2 text-center text-xs leading-relaxed text-muted-foreground">{t.stackHint}</p>}
        </section>
      )}

      <AccountDialog open={open} onOpenChange={setOpen} initial={editing} />
    </div>
  );
}
