import test from "node:test";
import assert from "node:assert/strict";
import { computeMonthlyPlant } from "./plant.ts";

test("computeMonthlyPlant returns Dormant Seed when no logs exist", () => {
  const plant = computeMonthlyPlant({
    month: "2026-12",
    today: "2026-12-20",
    dates: [],
  });

  assert.equal(plant.stage.index, 0);
  assert.equal(plant.stage.name, "Dormant Seed");
  assert.equal(plant.activations, 0);
  assert.equal(plant.currentStreak, 0);
  assert.equal(plant.recentDays.length, 7);
  assert.equal(plant.recentDays[6].isToday, true);
});

test("computeMonthlyPlant grows through stages and tracks consecutive streak", () => {
  const plant = computeMonthlyPlant({
    month: "2026-12",
    today: "2026-12-20",
    dates: [
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-18", // 2nd entry on same day = +1 bonus activation
      "2026-12-19",
      "2026-12-20",
      "2026-12-20",
    ],
  });

  assert.equal(plant.activeDays, 5);
  assert.equal(plant.activations, 7); // 5 days + 2 bonus days
  assert.equal(plant.currentStreak, 5);
  assert.equal(plant.longestStreak, 5);
  assert.equal(plant.stage.index, 2); // Leafy Seedling (4..7)
  assert.equal(plant.activationsToNext, 1); // needs 8 for Growing Sapling
});

test("computeMonthlyPlant preserves active streak if logged yesterday", () => {
  const plant = computeMonthlyPlant({
    month: "2026-12",
    today: "2026-12-20",
    dates: ["2026-12-17", "2026-12-18", "2026-12-19"],
  });

  assert.equal(plant.currentStreak, 3);
  assert.equal(plant.recentDays[5].active, true);
  assert.equal(plant.recentDays[6].active, false);
});
