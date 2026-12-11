import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReceipt, splitReceipt } from "./receipt.ts";

test("parses items and tax while ignoring receipt totals", () => {
  assert.deepEqual(parseReceipt("Cafe\nCoffee 4.25\nCake $5.50\nSubtotal 9.75\nSales Tax 0.78\nTotal 10.53"), {
    items: [{ name: "Coffee", cents: 425, people: [] }, { name: "Cake", cents: 550, people: [] }], taxCents: 78,
  });
});

test("splits shared items and proportional tax without losing cents", () => {
  const shares = splitReceipt([
    { name: "A", cents: 101, people: ["A", "B"] },
    { name: "B", cents: 200, people: ["B"] },
  ], 31);
  assert.deepEqual([...shares], [
    ["A", { subtotal: 51, tax: 5, tip: 0, fee: 0, discount: 0, total: 56 }],
    ["B", { subtotal: 250, tax: 26, tip: 0, fee: 0, discount: 0, total: 276 }],
  ]);
});

test("parses quantities, tips, fees, and discounts and splits them cleanly", () => {
  const parsed = parseReceipt(
    "2x Tacos 10.00\nBurrito 10.00\nDelivery Fee 4.00\nDiscount -2.00\nTax 1.60\nTip 3.60\nTotal 27.20",
  );
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].name, "2x Tacos");
  assert.equal(parsed.feeCents, 400);
  assert.equal(parsed.discountCents, 200);
  assert.equal(parsed.taxCents, 160);
  assert.equal(parsed.tipCents, 360);

  const shares = splitReceipt(
    [
      { name: "2x Tacos", cents: 1000, people: ["A"] },
      { name: "Burrito", cents: 1000, people: ["B"] },
    ],
    160,
    { tipCents: 360, feeCents: 400, discountCents: 200, extraSplitMode: "equal" },
  );
  assert.equal(shares.get("A")?.total, 1360);
  assert.equal(shares.get("B")?.total, 1360);
});

test("rejects unassigned items", () => {
  assert.throws(() => splitReceipt([{ name: "A", cents: 100, people: [] }], 0));
});