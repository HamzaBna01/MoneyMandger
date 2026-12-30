import { test } from "node:test";
import assert from "node:assert/strict";
import { anniversary, countdown, observeHawl, readHawl, recordPayment, reminder } from "./hawl";

test("Hijri anniversaries include leap years and clamp a missing day 30", () => {
  const cal = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { dateStyle: "long", timeZone: "UTC" });
  const durations = new Set<number>();
  let shorter = false;
  for (let i = 0; i < 1500; i++) {
    const start = new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10);
    const { due, remaining } = countdown(start, start);
    durations.add(remaining);
    const before = cal.format(new Date(start));
    const after = cal.format(new Date(due));
    if (before.includes(" 30,") && after.includes(" 29,")) shorter = true;
    assert.equal(before.split(",")[0].replace(/ 30$/, " 29"), after.split(",")[0].replace(/ 30$/, " 29"));
  }
  assert.ok(shorter && durations.has(354) && durations.has(355));
});

const start = "2025-03-01";
const due = anniversary(start);
const hawl = { ...readHawl({}, start), reminders: true };
const before = (n: number) => new Date(Date.parse(due) - n * 86400000).toISOString().slice(0, 10);

test("legacy dates, automatic starts, optional resets, missing prices and overdue reviews", () => {
  assert.equal(hawl.start, start);
  assert.equal(observeHawl(readHawl({}, null), start, true).start, start);
  assert.equal(observeHawl(hawl, before(3), false).start, start);
  const reset = { ...hawl, reset: true };
  assert.equal(observeHawl(reset, before(3), false).start, null);
  assert.equal(observeHawl(reset, before(3), null).start, start);
  assert.equal(observeHawl(reset, due, false).start, start);
});

test("reminders are opt-in and deduplicated, payments advance from the review date", () => {
  for (const n of [30, 7, 1, 0]) {
    const alert = reminder(hawl, before(n))!;
    assert.equal(alert.days, n);
    assert.equal(reminder({ ...hawl, lastAlert: alert.key }, before(n)), null);
  }
  assert.equal(reminder(hawl, before(2)), null);
  assert.equal(reminder({ ...hawl, reminders: false }, due), null);
  const payment = { due, paidOn: before(-3), cents: 5000 };
  assert.equal(recordPayment(hawl, payment, due), null);
  const next = recordPayment(hawl, payment, payment.paidOn)!;
  assert.equal(next.start, due);
  assert.deepEqual(next.history, [payment]);
  assert.equal(recordPayment(next, payment, payment.paidOn), null);
});
