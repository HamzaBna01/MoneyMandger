export type CreditDirection = "LENT" | "BORROWED";
export type CreditStatus = "PENDING" | "PARTIALLY_PAID" | "PAID" | "OVERDUE";

interface CreditBalance {
  totalCents: number;
  paidCents: number;
}

export interface CreditStatusInput extends CreditBalance {
  dueDate?: Date | null;
}

export function describeCreditStatus(
  { totalCents, paidCents, dueDate }: CreditStatusInput,
  now = new Date()
): CreditStatus {
  if (paidCents >= totalCents) return "PAID";
  // Date inputs are stored as midnight UTC. The entire due date is still on time.
  if (dueDate && dueDate.toISOString().slice(0, 10) < now.toISOString().slice(0, 10)) return "OVERDUE";
  if (paidCents > 0) return "PARTIALLY_PAID";
  return "PENDING";
}

export function outstandingBalances(
  credits: (CreditBalance & { currency: string; direction: CreditDirection })[],
  baseCurrency: string
) {
  const totals = new Map<string, Record<CreditDirection, number>>();
  for (const credit of credits) {
    const remaining = credit.totalCents - credit.paidCents;
    if (remaining <= 0) continue;
    const balance = totals.get(credit.currency) ?? { LENT: 0, BORROWED: 0 };
    balance[credit.direction] += remaining;
    totals.set(credit.currency, balance);
  }
  if (!totals.size) totals.set(baseCurrency, { LENT: 0, BORROWED: 0 });
  return Array.from(totals, ([currency, amounts]) => ({ currency, ...amounts }));
}

interface CreditPosting {
  direction: CreditDirection;
  accountId: string | null;
  totalCents: number;
}

interface RepaymentPosting {
  accountId: string | null;
  amountCents: number;
}

export function repaymentDelta(direction: CreditDirection, amountCents: number) {
  return direction === "LENT" ? amountCents : -amountCents;
}

// Reverse the old credit and apply its replacement. Repayments stay on the
// accounts where they happened, even if the original account is changed.
export function creditBalanceChanges(
  before: CreditPosting | null,
  after: CreditPosting | null,
  payments: RepaymentPosting[] = []
) {
  const deltas = new Map<string, number>();
  function add(accountId: string | null, amount: number) {
    if (accountId) deltas.set(accountId, (deltas.get(accountId) ?? 0) + amount);
  }
  function apply(credit: CreditPosting, sign: number) {
    add(credit.accountId, -sign * repaymentDelta(credit.direction, credit.totalCents));
    for (const payment of payments) {
      add(payment.accountId, sign * repaymentDelta(credit.direction, payment.amountCents));
    }
  }
  if (before) apply(before, -1);
  if (after) apply(after, 1);
  // Net first, then lock accounts in a consistent order.
  return [...deltas].filter(([, amount]) => amount !== 0).sort(([a], [b]) => a.localeCompare(b));
}
