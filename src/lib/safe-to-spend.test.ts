import assert from "node:assert/strict";
import { test } from "node:test";
import { spendingEstimate, spendingPlan, spendingWindow } from "./safe-to-spend";

const today = new Date(2026, 11, 30);
const goal = { target: 0, baseline: 0, monthlyNet: 0, deadline: null };

test("includes today, excludes payday and clamps short months", () => {
  assert.equal(spendingWindow(today, 0), 2);
  assert.equal(spendingWindow(today, 31), 1);
  assert.equal(spendingWindow(today, 1), 2);
  assert.equal(spendingWindow(today, 30), 31);
  assert.equal(spendingWindow(new Date(2028, 1, 27), 31), 2);
  assert.equal(spendingWindow(new Date(2026, 1, 28), 31), 31);
});

test("excludes savings and credit limits, deducts outstanding debt and remaining savings once", () => {
  const plan = spendingPlan(today, [
    { type: "BANK", balanceCents: 1100000 }, { type: "CASH", balanceCents: 120000 },
    { type: "CREDIT_CARD", balanceCents: 900000 }, { type: "CREDIT_CARD", balanceCents: -20000 },
    { type: "SAVINGS", balanceCents: 50000 },
  ], [{ cadence: "MONTHLY", nextRun: today, amountCents: 300000 }], [
    { dueDate: new Date(2026, 10, 10), totalCents: 120000, paidCents: 5000 },
    { dueDate: null, totalCents: 10000, paidCents: 0 },
    { dueDate: new Date(2027, 0, 19), totalCents: 200000, paidCents: 0 },
  ], { ...goal, monthlyNet: 50000, target: 350000 });
  assert.equal(plan.undated, 10000);
  assert.deepEqual(spendingEstimate(plan, 20), {
    available: 485000, perDay: 24250, shortfall: 0, bills: 300000, debt: 115000,
  });
});

test("counts repeat occurrences and reports a gap without a negative allowance", () => {
  const plan = spendingPlan(today, [{ type: "BANK", balanceCents: 1000 }], [
    { cadence: "DAILY", nextRun: today, amountCents: 100 },
    { cadence: "WEEKLY", nextRun: today, amountCents: 200 },
  ], [], { ...goal, target: 500, deadline: new Date(2026, 10, 30) });
  assert.equal(spendingEstimate(plan, 3).perDay, 166);
  assert.deepEqual(spendingEstimate(plan, 8), {
    available: 0, perDay: 0, shortfall: 200, bills: 1200, debt: 0,
  });
});
