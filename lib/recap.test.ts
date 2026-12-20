import test from "node:test";
import assert from "node:assert/strict";
import { computeMonthlyRecap } from "./recap.ts";

test("computeMonthlyRecap returns Blank Canvas when month is empty", () => {
  const recap = computeMonthlyRecap({
    month: "2026-12",
    today: "2026-12-20",
    transactions: [],
    prevMonthTotalCents: 0,
    categoryBreakdown: [],
    savingsAddedCents: 0,
  });

  assert.equal(recap.persona, "Blank Canvas");
  assert.equal(recap.shortMonth, "December");
  assert.equal(recap.txCount, 0);
  assert.equal(recap.elapsedDays, 20);
  assert.equal(recap.noSpendDays, 20);
  assert.equal(recap.topCategory, null);
  assert.equal(recap.busiestWeekday, null);
});

test("computeMonthlyRecap computes top categories, busiest weekday, no-spend days, and delta", () => {
  const recap = computeMonthlyRecap({
    month: "2026-12",
    today: "2026-12-15",
    transactions: [
      { amountCents: 1500, categoryName: "Food", categoryEmoji: "🍜", date: "2026-12-05", note: "Ramen" },
      { amountCents: 2500, categoryName: "Food", categoryEmoji: "🍜", date: "2026-12-05", note: "Dinner" },
      { amountCents: 5000, categoryName: "Transit", categoryEmoji: "🚇", date: "2026-12-06", note: "Pass" },
      { amountCents: 1000, categoryName: "Food", categoryEmoji: "🍜", date: "2026-12-10", note: "Coffee" },
    ],
    prevMonthTotalCents: 20000,
    categoryBreakdown: [
      { name: "Food", emoji: "🍜", color: "#10b981", totalCents: 5000, monthlyBudgetCents: 10000 },
      { name: "Transit", emoji: "🚇", color: "#3b82f6", totalCents: 5000, monthlyBudgetCents: 8000 },
    ],
    savingsAddedCents: 10000,
  });

  assert.equal(recap.totalCents, 10000);
  assert.equal(recap.deltaPct, -50);
  assert.equal(recap.activeDays, 3);
  assert.equal(recap.noSpendDays, 12);
  assert.equal(recap.topCategories.length, 2);
  assert.equal(recap.busiestWeekday?.day, "Sunday"); // 2026-12-06 is Sunday (5000 > Saturday 4000)
  assert.equal(recap.biggestPurchase?.amountCents, 5000);
  assert.equal(recap.biggestPurchase?.note, "Pass");
  assert.equal(recap.persona, "The Future Builder");
});
