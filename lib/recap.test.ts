import test from "node:test";
import assert from "node:assert/strict";
import { computeMonthlyRecap } from "./recap.ts";

test("computeMonthlyRecap returns New grade and 0 XP when month is empty", () => {
  const recap = computeMonthlyRecap({
    month: "2026-12",
    today: "2026-12-20",
    transactions: [],
    prevMonthTotalCents: 0,
    categoryBreakdown: [],
    savingsAddedCents: 0,
  });

  assert.equal(recap.grade, "New");
  assert.equal(recap.xp, 0);
  assert.equal(recap.level, 1);
  assert.equal(recap.txCount, 0);
  assert.equal(recap.elapsedDays, 20);
  assert.equal(recap.noSpendDays, 20);
  assert.equal(recap.badges.filter((b) => b.unlocked).length, 0);
});

test("computeMonthlyRecap computes streaks, no-spend days, top category, delta, and badges", () => {
  const recap = computeMonthlyRecap({
    month: "2026-12",
    today: "2026-12-15",
    transactions: [
      { amountCents: 1500, categoryName: "Food", categoryEmoji: "🍜", date: "2026-12-01", note: "Ramen" },
      { amountCents: 2500, categoryName: "Food", categoryEmoji: "🍜", date: "2026-12-02", note: "Dinner" },
      { amountCents: 5000, categoryName: "Transit", categoryEmoji: "🚇", date: "2026-12-03", note: "Pass" },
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
  assert.equal(recap.activeDays, 4);
  assert.equal(recap.noSpendDays, 11);
  assert.equal(recap.longestStreak, 3);
  assert.equal(recap.biggestPurchase?.amountCents, 5000);
  assert.equal(recap.biggestPurchase?.note, "Pass");
  assert.equal(recap.budgetsTracked, 2);
  assert.equal(recap.budgetsUnder, 2);
  assert.equal(recap.badges.filter((b) => b.unlocked).length, 6);
  assert.equal(recap.grade, "S");
  assert.ok(recap.xp >= 700);
});
