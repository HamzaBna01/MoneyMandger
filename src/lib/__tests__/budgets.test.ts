import test from "node:test";
import assert from "node:assert/strict";
import { budgetUsage, groupBudgets } from "../budgets";

test("usage keeps near, reached and over-limit budgets distinct", () => {
  assert.equal(budgetUsage(0, 10000).label, "0%");
  assert.equal(budgetUsage(1, 10000).label, "<1%");
  assert.equal(budgetUsage(29, 100).label, "29%");
  assert.equal(budgetUsage(7999, 10000).status, "onTrack");
  assert.equal(budgetUsage(8000, 10000).status, "nearLimit");
  assert.equal(budgetUsage(9999, 10000).label, "99%");
  assert.equal(budgetUsage(10000, 10000).status, "atLimit");
  assert.deepEqual(budgetUsage(10001, 10000), {
    status: "overLimit", label: ">100%", fill: 100, remaining: -1,
  });
});

test("monthly totals separate spending without limits and count overspending in full", () => {
  const category = { icon: "home", name: "Housing" };
  const result = groupBudgets([
    { ...category, id: "a", spentCents: 100, limitCents: 1000 },
    { ...category, id: "b", spentCents: 0, limitCents: null },
    { ...category, id: "c", spentCents: 2500, limitCents: 1000 },
    { ...category, id: "d", spentCents: 800, limitCents: null },
  ]);
  assert.deepEqual(result.budgets.map(b => b.id), ["c", "a"]);
  assert.deepEqual(result.unbudgeted.map(c => c.id), ["d", "b"]);
  assert.equal(result.spent, 2600);
  assert.equal(result.limit, 2000);
  assert.equal(result.unbudgetedSpent, 800);
  assert.equal(groupBudgets([]).limit, 0);
});
