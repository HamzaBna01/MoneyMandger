import { randomUUID } from "node:crypto";
import { format, parseISO } from "date-fns";
import { prisma } from "./prisma";
import { reminderOptions, reminderWindow } from "./credit-reminders";
import { sendPush } from "./web-push";
import { fmt } from "./i18n/interpolate";
import { defaultLocale, isLocale } from "./i18n/config";
import { dateLocale } from "./i18n/date-locale";
import { getDictionary } from "./i18n/get-dictionary";

type Recipient = { id: string; membership: { householdId: string }; reminderDays: number };

async function deliver(device: Recipient, now: Date, send: typeof sendPush) {
  const { id: deviceId, membership: { householdId }, reminderDays } = device;
  const { gte, lt } = reminderWindow(reminderDays, now);
  const unpaid = { householdId, paidCents: { lt: prisma.credit.fields.totalCents } };
  const credits = await prisma.credit.findMany({
    where: {
      ...unpaid,
      dueDate: { gt: gte, lt },
    },
    select: { id: true, dueDate: true },
    orderBy: { id: "asc" },
  });
  if (!credits.length) return false;

  // The composite key also arbitrates concurrent cron invocations. Never hold
  // a database transaction open while talking to a push service.
  const batchId = randomUUID();
  const { count } = await prisma.pushDelivery.createMany({
    data: credits.map(c => ({ deviceId, creditId: c.id, dueDate: c.dueDate!, batchId })),
    skipDuplicates: true,
  });
  if (!count) return false;

  let delivered = false;
  try {
    const recipient = await prisma.pushDevice.findFirst({
      where: { id: deviceId, membership: { householdId }, reminderDays },
      select: {
        endpoint: true, auth: true, p256dh: true, authVersion: true,
        membership: { select: { user: { select: { authVersion: true, locale: true } } } },
        deliveries: {
          where: { batchId, credit: unpaid },
          select: { creditId: true, dueDate: true, credit: { select: { dueDate: true } } },
          orderBy: { dueDate: "asc" },
        },
      },
    });
    if (!recipient) return false;
    const due = recipient.deliveries.filter(r => r.credit.dueDate?.getTime() === r.dueDate.getTime());
    if (!due.length) return false;
    if (due.length !== count) {
      await prisma.pushDelivery.deleteMany({
        where: { batchId, creditId: { notIn: due.map(r => r.creditId) } },
      });
    }

    const { user } = recipient.membership;
    if (user.authVersion !== recipient.authVersion) {
      await prisma.pushDevice.deleteMany({ where: { id: deviceId, authVersion: recipient.authVersion } });
      return false;
    }
    const lang = isLocale(user.locale) ? user.locale : defaultLocale;
    const t = (await getDictionary(lang)).credits.reminders;
    const date = format(parseISO(due[0].dueDate.toISOString().slice(0, 10)), "d MMM", { locale: dateLocale(lang) });
    const payload = JSON.stringify({
      title: "Barakah · " + t.title,
      body: fmt(t.body, { count: due.length, date }),
      lang,
    });
    const result = await send({
      endpoint: recipient.endpoint,
      keys: { auth: recipient.auth, p256dh: recipient.p256dh },
    }, payload);
    if (result === "expired") {
      await prisma.pushDevice.deleteMany({ where: { id: deviceId, auth: recipient.auth } });
      return false;
    }
    delivered = true;
    await prisma.pushDelivery.updateMany({ where: { batchId }, data: { sentAt: new Date() } });
    return true;
  } finally {
    if (!delivered) await prisma.pushDelivery.deleteMany({ where: { batchId } });
  }
}

export async function runCreditReminders(now = new Date(), send = sendPush, householdId?: string) {
  // Recover unfinished claims after a crashed worker.
  await prisma.pushDelivery.deleteMany({
    where: {
      sentAt: null,
      claimedAt: { lt: new Date(Date.now() - 15 * 60_000) },
      ...(householdId && { device: { membership: { householdId } } }),
    },
  });
  let sent = 0;
  let failed = 0;
  let after = "";
  const { gte, lt } = reminderWindow(Math.max(...reminderOptions), now);
  while (true) {
    const devices = await prisma.pushDevice.findMany({
      where: {
        id: { gt: after },
        reminderDays: { in: [...reminderOptions] },
        membership: { householdId, household: { credits: { some: { dueDate: { gt: gte, lt } } } } },
      },
      select: { id: true, membership: { select: { householdId: true } }, reminderDays: true },
      orderBy: { id: "asc" },
      take: 50,
    });
    if (!devices.length) break;
    // Limit concurrent push requests and avoid blocking everyone on one slow send.
    for (let i = 0; i < devices.length; i += 4) {
      const results = await Promise.allSettled(
        devices.slice(i, i + 4).map(device => deliver(device, now, send))
      );
      for (const result of results) {
        if (result.status === "rejected") failed++;
        else if (result.value) sent++;
      }
    }
    after = devices[devices.length - 1].id;
  }
  return { sent, failed };
}
