import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPaymentLink, simplifyDebts } from "./debt.ts";

test("simplifyDebts collapses transitive chains into a single transfer", () => {
  // Alice owes Bob $12, Bob owes Charlie $12 -> Alice pays Charlie $12
  const res = simplifyDebts([
    { fromUserId: "alice", toUserId: "bob", amountCents: 1200 },
    { fromUserId: "bob", toUserId: "charlie", amountCents: 1200 },
  ]);
  assert.deepEqual(res, [{ fromUserId: "alice", toUserId: "charlie", amountCents: 1200 }]);
});

test("simplifyDebts nets out mutual debts", () => {
  const res = simplifyDebts([
    { fromUserId: "alice", toUserId: "bob", amountCents: 1500 },
    { fromUserId: "bob", toUserId: "alice", amountCents: 500 },
  ]);
  assert.deepEqual(res, [{ fromUserId: "alice", toUserId: "bob", amountCents: 1000 }]);
});

test("buildPaymentLink recognizes Venmo and Cash App handles", () => {
  const venmo = buildPaymentLink("@alice", "12.50", "Dinner");
  assert.ok(venmo?.href.includes("venmo.com/alice"));
  const cash = buildPaymentLink("$alice", "12.50", "Dinner");
  assert.ok(cash?.href.includes("cash.app/%24alice/12.50"));
  assert.equal(buildPaymentLink("", "12.50", "Dinner"), null);
});
