import test from "node:test";
import assert from "node:assert/strict";
import { computeMonthlyFishBowl } from "./fishbowl.ts";

test("computeMonthlyFishBowl returns Quiet Bowl when no logs exist", () => {
  const bowl = computeMonthlyFishBowl({
    month: "2026-12",
    today: "2026-12-20",
    dates: [],
  });

  assert.equal(bowl.stage.index, 0);
  assert.equal(bowl.stage.name, "Quiet Bowl");
  assert.equal(bowl.activations, 0);
  assert.equal(bowl.currentStreak, 0);
  assert.equal(bowl.recentDays.length, 7);
});

test("computeMonthlyFishBowl unlocks Electric Eel and Tortoise as activations grow", () => {
  const eelBowl = computeMonthlyFishBowl({
    month: "2026-12",
    today: "2026-12-10",
    dates: [
      "2026-12-01", "2026-12-01",
      "2026-12-02", "2026-12-02",
      "2026-12-03", "2026-12-03",
      "2026-12-04", "2026-12-04",
    ],
  });
  assert.equal(eelBowl.activations, 8);
  assert.equal(eelBowl.stage.index, 3);
  assert.ok(eelBowl.stage.creatures.includes("Electric Eel"));

  const tortoiseBowl = computeMonthlyFishBowl({
    month: "2026-12",
    today: "2026-12-15",
    dates: [
      "2026-12-01", "2026-12-01",
      "2026-12-02", "2026-12-02",
      "2026-12-03", "2026-12-03",
      "2026-12-04", "2026-12-04",
      "2026-12-05", "2026-12-05",
      "2026-12-06", "2026-12-06",
      "2026-12-07", "2026-12-07",
    ],
  });
  assert.equal(tortoiseBowl.activations, 14);
  assert.equal(tortoiseBowl.stage.index, 4);
  assert.ok(tortoiseBowl.stage.creatures.includes("Tortoise"));
});
