import test from "node:test";
import assert from "node:assert/strict";
import { describeCreditStatus, outstandingBalances, creditBalanceChanges, repaymentDelta } from "../credits";

test("describeCreditStatus marks overdue and paid states correctly", () => {
    const now = new Date("2026-07-10T12:00:00.000Z");

    assert.equal(
        describeCreditStatus({ totalCents: 100000, paidCents: 0, dueDate: new Date("2026-07-01T00:00:00.000Z") }, now),
        "OVERDUE"
    );
    assert.equal(
        describeCreditStatus({ totalCents: 100000, paidCents: 50000, dueDate: new Date("2026-07-20T00:00:00.000Z") }, now),
        "PARTIALLY_PAID"
    );
    assert.equal(
        describeCreditStatus({ totalCents: 100000, paidCents: 100000, dueDate: new Date("2026-07-20T00:00:00.000Z") }, now),
        "PAID"
    );
});

test("a due date stays open through the day, including partial repayments", () => {
  const credit = { totalCents: 100, paidCents: 25, dueDate: new Date("2026-07-10") };
  assert.equal(describeCreditStatus(credit, new Date("2026-07-10T23:59:59Z")), "PARTIALLY_PAID");
  assert.equal(describeCreditStatus(credit, new Date("2026-07-11")), "OVERDUE");
  assert.equal(describeCreditStatus({ ...credit, paidCents: 100 }, new Date("2026-07-11")), "PAID");
});

test("outstanding totals keep directions and currencies separate and exclude closed credits", () => {
  assert.deepEqual(outstandingBalances([
    { direction: "LENT", currency: "MAD", totalCents: 1200, paidCents: 400 },
    { direction: "LENT", currency: "MAD", totalCents: 200, paidCents: 0 },
    { direction: "BORROWED", currency: "MAD", totalCents: 950, paidCents: 50 },
    { direction: "BORROWED", currency: "EUR", totalCents: 400, paidCents: 0 },
    { direction: "LENT", currency: "USD", totalCents: 100, paidCents: 100 },
  ], "MAD"), [
    { currency: "MAD", LENT: 1000, BORROWED: 900 },
    { currency: "EUR", LENT: 0, BORROWED: 400 },
  ]);
  assert.deepEqual(outstandingBalances([], "EUR"), [{ currency: "EUR", LENT: 0, BORROWED: 0 }]);
});

const lent = { accountId: "bank", totalCents: 10000, direction: "LENT" as const };
const borrowed = { ...lent, direction: "BORROWED" as const };

test("principal and repayment move money in opposite directions", () => {
  assert.deepEqual(creditBalanceChanges(null, lent), [["bank", -10000]]);
  assert.deepEqual(creditBalanceChanges(null, borrowed), [["bank", 10000]]);
  assert.equal(repaymentDelta("LENT", 2500), 2500);
  assert.equal(repaymentDelta("BORROWED", 2500), -2500);
});

test("edits change only the difference and keep repayments on their chosen accounts", () => {
  const payments = [{ accountId: "cash", amountCents: 4000 }];
  assert.deepEqual(creditBalanceChanges(lent, lent, payments), []);
  assert.deepEqual(creditBalanceChanges(lent, { ...lent, totalCents: 12000 }, payments), [["bank", -2000]]);
  assert.deepEqual(creditBalanceChanges(lent, { ...lent, accountId: "cash" }, payments), [["bank", 10000], ["cash", -10000]]);
  assert.deepEqual(creditBalanceChanges(lent, borrowed, payments), [["bank", 20000], ["cash", -8000]]);
});

test("deletion reverses net postings and skips unlinked history", () => {
  const payments = [
    { accountId: "bank", amountCents: 1500 },
    { accountId: "cash", amountCents: 4000 },
    { accountId: null, amountCents: 1000 },
  ];
  assert.deepEqual(creditBalanceChanges(borrowed, null, payments), [["bank", -8500], ["cash", 4000]]);
  assert.deepEqual(creditBalanceChanges({ ...lent, accountId: null }, null, payments), [["bank", -1500], ["cash", -4000]]);
  assert.deepEqual(creditBalanceChanges(lent, null, [{ accountId: "bank", amountCents: 10000 }]), []);
});
