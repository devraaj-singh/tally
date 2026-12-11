import { test, after } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { installTestDb } from "./testdb.ts";

const { db, client } = await installTestDb();
const { createGoal, updateGoal, listGoals, archiveGoal, addContribution, listContributions } =
  await import("./savings.ts");
const { savingsGoals, savingsContributions, users } = await import("../db/schema.ts");
const [u] = await db.insert(users).values({ username: "savtest", passwordHash: "!" }).returning();
const uid = u.id;
after(() => client.close());

test("listGoals sums contributions and computes pct", async () => {
  const g = await createGoal(uid, { name: "Trip", targetCents: 100000, emoji: "✈️" });
  await addContribution(uid, { goalId: g.id, amountCents: 20000, date: "2026-11-01" });
  await addContribution(uid, { goalId: g.id, amountCents: 5000, date: "2026-11-05", note: "bonus" });
  const found = (await listGoals(uid)).find((x) => x.id === g.id)!;
  assert.equal(found.savedCents, 25000);
  assert.equal(found.pct, 0.25);
  const contribs = await listContributions(uid, g.id);
  assert.deepEqual(contribs.map((c) => c.amountCents), [5000, 20000]); // newest first
});

test("goal with no contributions has savedCents 0", async () => {
  const g = await createGoal(uid, { name: "Empty", targetCents: 500 });
  const found = (await listGoals(uid)).find((x) => x.id === g.id)!;
  assert.equal(found.savedCents, 0);
  assert.equal(found.pct, 0);
});

test("pct guards divide-by-zero when target is 0", async () => {
  const [g] = await db
    .insert(savingsGoals)
    .values({ userId: uid, name: "Zero", targetCents: 0 })
    .returning();
  await addContribution(uid, { goalId: g.id, amountCents: 100 });
  const found = (await listGoals(uid)).find((x) => x.id === g.id)!;
  assert.equal(found.pct, 0);
  assert.equal(found.savedCents, 100);
});

test("addContribution defaults date to today", async () => {
  const g = await createGoal(uid, { name: "Today", targetCents: 1000 });
  const c = await addContribution(uid, { goalId: g.id, amountCents: 100 });
  assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/);
});

test("archiveGoal hides goal from listGoals but keeps contributions", async () => {
  const g = await createGoal(uid, { name: "Old", targetCents: 1000 });
  await addContribution(uid, { goalId: g.id, amountCents: 300 });
  await archiveGoal(uid, g.id);
  assert.equal((await listGoals(uid)).some((x) => x.id === g.id), false);
  assert.equal((await listContributions(uid, g.id)).length, 1);
});

test("deleting a goal cascades its contributions", async () => {
  const g = await createGoal(uid, { name: "Gone", targetCents: 1000 });
  await addContribution(uid, { goalId: g.id, amountCents: 300 });
  await db.delete(savingsGoals).where(eq(savingsGoals.id, g.id));
  const rows = await db.select().from(savingsContributions).where(eq(savingsContributions.goalId, g.id));
  assert.equal(rows.length, 0);
});

test("updateGoal edits fields", async () => {
  const g = await createGoal(uid, { name: "A", targetCents: 1000 });
  const u2 = await updateGoal(uid, g.id, { name: "B", targetCents: 2000 });
  assert.equal(u2?.name, "B");
  assert.equal(u2?.targetCents, 2000);
});

test("cents are validated as positive integers", async () => {
  const g = await createGoal(uid, { name: "V", targetCents: 1000 });
  for (const bad of [0, -5, 1.5, NaN]) {
    await assert.rejects(createGoal(uid, { name: "x", targetCents: bad }), /positive integer/);
    await assert.rejects(addContribution(uid, { goalId: g.id, amountCents: bad }), /positive integer/);
    await assert.rejects(updateGoal(uid, g.id, { targetCents: bad }), /positive integer/);
  }
});
