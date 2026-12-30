import { z } from "zod";
import { prisma } from "./prisma";
import { metalCents, type Quote } from "./nisab";

export function localDay(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Casablanca" }).format(now);
}

async function read(url: string) {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Error("Price feed unavailable");
  return response.json();
}

async function fetchQuote(): Promise<Quote> {
  const metal = z.object({ price: z.number().positive(), updatedAt: z.coerce.date() });
  const exchange = z.object({ rates: z.object({ MAD: z.number().positive() }), time_last_update_unix: z.number() });
  const [gold, silver, fx] = await Promise.all([
    read("https://api.gold-api.com/price/XAU").then(r => metal.parse(r)),
    read("https://api.gold-api.com/price/XAG").then(r => metal.parse(r)),
    read("https://open.er-api.com/v6/latest/USD").then(r => exchange.parse(r)),
  ]);
  // Markets close over weekends. Reject older or implausibly future-dated feeds.
  const dates = [+gold.updatedAt, +silver.updatedAt, fx.time_last_update_unix * 1000];
  if (dates.some(t => t < Date.now() - 72 * 3600000 || t > Date.now() + 900000)) throw Error("Stale price");
  return {
    gold: metalCents(gold.price, fx.rates.MAD),
    silver: metalCents(silver.price, fx.rates.MAD),
    asOf: new Date(Math.min(...dates)),
  };
}

export async function dailyQuote(day = localDay()): Promise<Quote | null> {
  const cached = await prisma.nisabQuote.findUnique({ where: { day } });
  if (cached?.gold && cached.silver && cached.asOf) {
    return { gold: cached.gold, silver: cached.silver, asOf: cached.asOf };
  }
  // Claim the day across concurrent page visits and cron workers. Back off after failures.
  const attemptedAt = new Date();
  const { count } = cached
    ? await prisma.nisabQuote.updateMany({
        where: { day, asOf: null, attemptedAt: { lt: new Date(Date.now() - 3600000) } },
        data: { attemptedAt },
      })
    : await prisma.nisabQuote.createMany({ data: [{ day, attemptedAt }], skipDuplicates: true });
  if (!count) return null;
  let quote;
  try {
    quote = await fetchQuote();
  } catch (error) {
    console.warn("Nisab quotes unavailable or stale", error instanceof Error ? error.name : "unknown");
    return null;
  }
  await prisma.nisabQuote.update({ where: { day }, data: quote });
  return quote;
}
