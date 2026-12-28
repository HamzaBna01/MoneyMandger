import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { reminderWindow } from "../credit-reminders";
import { runCreditReminders } from "../reminder-delivery";
import { subscriptionSchema } from "../web-push";
import { prisma } from "../prisma";

const now = new Date("2026-12-30T23:59:59Z");

test("calendar window includes today through the selected day, even across years", () => {
  assert.deepEqual(reminderWindow(3, now), {
    gte: new Date("2026-12-30"), lt: new Date("2027-01-03"),
  });
  const off = reminderWindow(0, now);
  assert.deepEqual(off.gte, off.lt);
});

test("device subscriptions only accept HTTPS push services", () => {
  const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
  for (const endpoint of ["https://web.push.apple.com/token", "https://fcm.googleapis.com/fcm/send/token",
    "https://updates.push.services.mozilla.com/wpush/v2/token"]) {
    assert.ok(subscriptionSchema.safeParse({ keys, endpoint }).success);
  }
  for (const endpoint of ["malformed", "http://fcm.googleapis.com/send", "https://example.invalid", "https://127.0.0.1",
    "https://fcm.googleapis.com.example.invalid", "https://web.push.apple.com:4040/token"]) {
    assert.ok(!subscriptionSchema.safeParse({ keys, endpoint }).success);
  }
});

test("push reminders respect the recipient, date and outstanding balance", {
  skip: process.env.BARAKAH_REMINDER_TEST !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.equal(url.pathname, "/barakah_dev");
  const emails = [randomUUID() + "@example.invalid", randomUUID() + "@example.invalid"];
  const { id: householdId } = await prisma.household.create({ data: { name: "Temporary reminder test" } });
  try {
    for (const email of emails) {
      await prisma.user.create({ data: {
        name: "Test", email, locale: "fr",
        memberships: { create: { householdId } },
      } });
    }
    const user = await prisma.user.findUniqueOrThrow({ where: { email: emails[0] } });
    const { id: membershipId } = await prisma.membership.findFirstOrThrow({ where: { userId: user.id, householdId } });
    const register = (reminderDays: number) => prisma.pushDevice.create({ data: {
      membershipId, authVersion: user.authVersion, reminderDays,
      endpoint: "https://fcm.googleapis.com/fcm/send/" + randomUUID(), endpointHash: randomUUID(),
      auth: "a".repeat(22), p256dh: "B".repeat(87),
    } });
    const phone = await register(3);
    const { id: contactId } = await prisma.contact.create({ data: { name: "Private Name", householdId } });
    const make = (dueDate: Date | null, paidCents = 0) => prisma.credit.create({ data: {
      householdId, createdById: user.id, contactId, totalCents: 123456, paidCents, dueDate,
      direction: paidCents ? "BORROWED" : "LENT",
    } });
    const tomorrow = await make(new Date("2026-12-31"), 100);
    await make(new Date("2027-01-02"));
    await make(new Date("2027-01-06"));
    await make(new Date("2027-01-07"));
    await make(new Date("2026-12-31"), 123456);
    await make(new Date("2026-12-29"));
    await make(new Date("2026-12-30"));
    await make(null);

    const messages: string[] = [];
    const run = () => runCreditReminders(now, async (subscription, payload) => {
      assert.equal(subscription.endpoint, phone.endpoint);
      assert.match(payload, /Rappels de paiement/);
      assert.doesNotMatch(payload, /Private Name|123456|MAD|example.invalid/);
      messages.push(JSON.parse(payload).body);
      return "sent" as const;
    }, householdId);

    const fail = async () => { throw new Error("Simulated push error"); };
    assert.deepEqual(await runCreditReminders(now, fail, householdId), { sent: 0, failed: 1 });
    const runs = await Promise.all([run(), run()]);
    assert.equal(runs[0].sent + runs[1].sent, 1);
    assert.equal(runs[0].failed + runs[1].failed, 0);
    assert.equal(messages.length, 1);
    assert.match(messages[0], /· 2.*31 /);
    assert.deepEqual(await run(), { sent: 0, failed: 0 });

    const laptop = await register(1);
    const runLaptop = () => runCreditReminders(now, async (sub, payload) => {
      assert.equal(sub.endpoint, laptop.endpoint);
      assert.match(payload, /· 1.*31 /);
      return "sent" as const;
    }, householdId);
    assert.deepEqual(await runLaptop(), { sent: 1, failed: 0 });
    await prisma.credit.update({ where: { id: tomorrow.id }, data: { dueDate: new Date("2027-01-01") } });
    await prisma.pushDevice.update({ where: { id: phone.id }, data: { reminderDays: 7 } });
    assert.deepEqual(await run(), { sent: 1, failed: 0 });
    assert.match(messages[1], /· 2.*1 /);

    const stale = await register(7);
    await runCreditReminders(now, async () => "expired" as const, householdId);
    assert.equal(await prisma.pushDevice.findUnique({ where: { id: stale.id } }), null);
    assert.equal(await prisma.pushDevice.count({ where: { membershipId } }), 2);
  } finally {
    await prisma.household.delete({ where: { id: householdId } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.$disconnect();
  }
});
