import { prisma } from "@/lib/prisma";
import { calculateNisab, trackerSchema, type Quote } from "@/lib/nisab";
import { dailyQuote, localDay } from "@/lib/nisab-quotes";
import { observeHawl, readHawl, reminder } from "@/lib/hawl";
import { fmt } from "@/lib/i18n/interpolate";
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
  const previous = readHawl(row.settings, row.reachedOn);
  const hawl = observeHawl(previous, day, threshold ? reached : null);
  const reachedOn = !threshold ? row.reachedOn : reached ? row.reachedOn ?? day : null;
  const crossed = !!reachedOn && !row.reachedOn && settings.alerts;
  const alert = reminder(hawl, day);
  if (reachedOn === row.reachedOn && previous === hawl && !alert) return;

  // Claim each reminder once, without overwriting a simultaneous payment or edit.
  const claimedAt = new Date(Math.max(Date.now(), updatedAt.getTime() + 1));
  const { count } = await prisma.nisabTracker.updateMany({
    where: { membershipId, updatedAt, reachedOn: row.reachedOn },
    data: { reachedOn, updatedAt: claimedAt, settings: { ...settings,
      hawl: { ...hawl, lastAlert: alert?.key ?? hawl.lastAlert } } },
  });
  if (!count || (!crossed && !alert) || !pushConfig()) return;
  const lang = isLocale(member.user.locale) ? member.user.locale : defaultLocale;
  const devices = await prisma.pushDevice.findMany({
    where: { membershipId, authVersion: member.user.authVersion },
  });
  if (!devices.length) return;
  const t = (await getDictionary(lang)).zakat;
  const body = !alert ? t.push : alert.days ? fmt(t.upcoming, { days: alert.days }) : t.review;
  const payload = JSON.stringify({ title: "Barakah", body, lang, nisab: true });
  const results = await Promise.allSettled(devices.map(async device => {
    const result = await sendPush({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, payload);
    if (result === "expired") {
      await prisma.pushDevice.deleteMany({ where: { id: device.id, auth: device.auth } });
    }
  }));
  if (results.every(r => r.status === "rejected")) {
    await prisma.nisabTracker.updateMany({
      where: { membershipId, updatedAt: claimedAt },
      data: { reachedOn: row.reachedOn, settings: { ...settings, hawl } },
    });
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
