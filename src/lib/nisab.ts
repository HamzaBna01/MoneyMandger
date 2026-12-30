import { z } from "zod";

const amount = z.number().int().min(0).max(999_999_999_999);
export const trackerSchema = z.object({
  method: z.enum(["gold", "silver", "custom"]),
  custom: amount,
  accounts: z.array(z.string().min(1).max(191)).max(500),
  assets: amount,
  debts: amount,
  alerts: z.boolean(),
}).refine(s => s.method !== "custom" || s.custom > 0);

export type Tracker = z.infer<typeof trackerSchema>;
export type Quote = { gold: number; silver: number; asOf: Date };
export type Balance = { id: string; balanceCents: number };
export const grams = { gold: 85, silver: 595 };

export function calculateNisab(s: Tracker, accounts: Balance[], quote: Quote | null) {
  const selected = new Set(s.accounts);
  const balance = accounts.reduce((sum, a) =>
    selected.has(a.id) ? sum + Math.max(0, a.balanceCents) : sum, 0);
  const wealth = Math.max(0, balance + s.assets - s.debts);
  const threshold = s.method === "custom" ? s.custom || null
    : quote ? quote[s.method] * grams[s.method] : null;
  const reached = threshold !== null && wealth >= threshold;
  return { wealth, threshold, reached, estimate: reached ? Math.round(wealth / 40) : 0 };
}

export function metalCents(usdPerOunce: number, madPerDollar: number) {
  const cents = Math.round(usdPerOunce * madPerDollar * 100 / 31.1034768);
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 2_147_483_647) throw Error("Invalid metal price");
  return cents;
}
