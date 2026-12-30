import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateNisab, metalCents, trackerSchema, type Tracker } from "./nisab";

const tracker: Tracker = { method: "gold", custom: 100000, assets: 0, debts: 0, accounts: ["bank"], alerts: false };
const quote = { gold: 100000, silver: 1500, asOf: new Date() };

test("gold and silver thresholds, troy ounce conversion and malformed quotes", () => {
  assert.equal(metalCents(31.1034768, 10), 1000);
  assert.throws(() => metalCents(NaN, 10));
  assert.equal(calculateNisab(tracker, [], quote).threshold, 8500000);
  assert.equal(calculateNisab({ ...tracker, method: "silver" }, [], quote).threshold, 892500);
  assert.equal(calculateNisab(tracker, [], null).threshold, null);
});

test("custom threshold works offline and includes only selected positive balances once", () => {
  const settings = { ...tracker, method: "custom" as const, assets: 10000, debts: 20000, accounts: ["bank","bank","overdrawn"] };
  const accounts = [{ id: "bank", balanceCents: 110000 }, { id: "cash", balanceCents: 999999 }, { id: "overdrawn", balanceCents: -500 }];
  assert.deepEqual(calculateNisab(settings, accounts, null), { wealth: 100000, reached: true, threshold: 100000, estimate: 2500 });
  assert.equal(calculateNisab({ ...settings, debts: 20001 }, accounts, null).reached, false);
  assert.equal(trackerSchema.safeParse({ ...settings, custom: 0 }).success, false);
  assert.equal(trackerSchema.safeParse({ ...settings, assets: -1 }).success, false);
});
