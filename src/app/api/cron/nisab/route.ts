import { prisma } from "@/lib/prisma";
import { calculateNisab, trackerSchema, type Quote } from "@/lib/nisab";
import { dailyQuote, localDay } from "@/lib/nisab-quotes";
import { pushConfig, sendPush } from "@/lib/web-push";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import type { NisabTracker } from "@prisma/client";

export const maxDuration = 60;

async function check(row: NisabTracker, day: string, quote: Quote | null) {
  const settings = trackerSchema.parse(row.settings);
  const { membershipId, updatedAt } = row;
  const member = await prisma.membership.findUnique({
    where: { id: membershipId },
    select: {
      user: { select: { locale: true, authVersion: true } },
      household: { select: {
        baseCurrency: true,
        accounts: {
          where: { id: { in: settings.accounts }, type: { not: "CREDIT_CARD" }, currency: "MAD" },
          select: { id: true, balanceCents: true },
        },
      } },
    },
  });
  if (!member || member.household.baseCurrency !== "MAD") return;
  const { reached, threshold } = calculateNisab(settings, member.household.accounts, quote);
  if (!threshold || reached === !!row.reachedOn) return;

  // Claim the crossing once, without overwriting concurrent preference edits.
  const { count } = await prisma.nisabTracker.updateMany({
    where: { membershipId, updatedAt, reachedOn: row.reachedOn },
    data: { reachedOn: reached ? day : null },
  });
  if (!count || !reached || !settings.alerts || !pushConfig()) return;
  const lang = isLocale(member.user.locale) ? member.user.locale : defaultLocale;
  const devices = await prisma.pushDevice.findMany({
    where: { membershipId, authVersion: member.user.authVersion },
  });
  if (!devices.length) return;
  const payload = JSON.stringify({ title: "Barakah", body: (await getDictionary(lang)).zakat.push, lang, nisab: true });
  const results = await Promise.allSettled(devices.map(async device => {
    const result = await sendPush({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, payload);
    if (result === "expired") {
      await prisma.pushDevice.deleteMany({ where: { id: device.id, auth: device.auth } });
    }
  }));
  if (results.every(r => r.status === "rejected")) {
    await prisma.nisabTracker.updateMany({ where: { membershipId, reachedOn: day }, data: { reachedOn: null } });
    throw Error("Nisab notification failed");
  }
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret?.trim() || request.headers.get("authorization") !== "Bearer " + secret) {
    return new Response(null, { status: 401 });
  }
  const day = localDay();
  const quote = await dailyQuote(day);
  let cursor = "";
  let failed = 0;
  while (true) {
    const batch = await prisma.nisabTracker.findMany({
      where: { membershipId: { gt: cursor } }, orderBy: { membershipId: "asc" }, take: 10,
    });
    if (!batch.length) break;
    const results = await Promise.allSettled(batch.map(row => check(row, day, quote)));
    failed += results.filter(r => r.status === "rejected").length;
    cursor = batch[batch.length - 1].membershipId;
  }
  return Response.json({ prices: !!quote, failed }, { status: failed || !quote ? 503 : 200 });
}
