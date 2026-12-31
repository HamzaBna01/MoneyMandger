import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSavingsProjection } from "./savings";
import { savingsGoalSchema } from "./validations";

const goal = {
  currentCents: 400000, monthlyTargetCents: 50000, monthlyAvgCents: 10000,
  goalStart: new Date("2026-12-15"), goalDeadline: new Date("2027-02-10"),
  goalNetCents: 20000,
};

test("dated savings keep a fixed target across months and year boundaries", () => {
  for (const day of ["2026-12-15", "2027-01-20", "2027-02-10"]) {
    const result = buildSavingsProjection({ ...goal, now: new Date(day) }).goal!;
    assert.equal(result.targetCents, 150000);
    assert.equal(result.remainingCents, 130000);
    assert.equal(result.active, true);
  }
  assert.equal(buildSavingsProjection({ ...goal, now: new Date("2026-12-14") }).goal?.savedCents, 0);
  assert.equal(buildSavingsProjection({ ...goal, now: new Date("2027-02-11") }).goal?.active, false);
});

test("allow one-day goals and reject reversed or impossible dates", () => {
  const valid = (deadline: string) => savingsGoalSchema.safeParse({ amount: "500", start: "2027-02-10", deadline }).success;
  assert.ok(valid("2027-02-10"));
  assert.ok(!valid("2027-02-09"));
  assert.ok(!valid("2027-02-29"));
});
