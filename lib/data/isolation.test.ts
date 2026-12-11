import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { installTestDb } from "./testdb.ts";

const { db, client } = await installTestDb();
const { users } = await import("../db/schema.ts");
const { createCategory, listCategories, updateCategory, deleteCategory } =
  await import("./categories.ts");
const {
  createTransaction,
  listTransactions,
  updateTransaction,
  deleteTransaction,
  monthlyTotalCents,
  breakdownByCategory,
} = await import("./transactions.ts");
const { createGoal, listGoals, updateGoal, archiveGoal, addContribution, listContributions } =
  await import("./savings.ts");

let alice: string;
let bob: string;

before(async () => {
  const [a] = await db.insert(users).values({ username: "alice", passwordHash: "!" }).returning();
  const [b] = await db.insert(users).values({ username: "bob", passwordHash: "!" }).returning();
  alice = a.id;
  bob = b.id;
});
after(() => client.close());

test("user B cannot read, modify, or delete user A's categories, transactions, or savings", async () => {
  const aCat = await createCategory(alice, { name: "Food" });
  const aTx = await createTransaction(alice, {
    amountCents: 1500,
    categoryId: aCat.id,
    date: "2026-12-01",
    note: "Alice lunch",
  });
  const aGoal = await createGoal(alice, { name: "Car", targetCents: 50000 });
  await addContribution(alice, { goalId: aGoal.id, amountCents: 10000, date: "2026-12-01" });

  // Reads are completely isolated
  assert.equal((await listCategories(bob)).length, 0);
  assert.equal((await listTransactions(bob)).length, 0);
  assert.equal(await monthlyTotalCents(bob, "2026-12"), 0);
  assert.equal((await breakdownByCategory(bob, "2026-12")).length, 0);
  assert.equal((await listGoals(bob)).length, 0);
  assert.equal((await listContributions(bob, aGoal.id)).length, 0);

  // Cross-user category reference is rejected
  await assert.rejects(
    createTransaction(bob, { amountCents: 500, categoryId: aCat.id, date: "2026-12-01" }),
  );
  await assert.rejects(addContribution(bob, { goalId: aGoal.id, amountCents: 500 }));

  // Cross-user by-id mutations do nothing
  assert.equal(await updateCategory(bob, aCat.id, { name: "Hacked" }), undefined);
  await deleteCategory(bob, aCat.id);
  assert.equal(await updateTransaction(bob, aTx.id, { amountCents: 1 }), undefined);
  await deleteTransaction(bob, aTx.id);
  assert.equal(await updateGoal(bob, aGoal.id, { name: "Hacked" }), undefined);
  await archiveGoal(bob, aGoal.id);

  // Alice's data is completely intact
  const aliceCats = await listCategories(alice);
  assert.equal(aliceCats.find((c) => c.id === aCat.id)?.name, "Food");
  const aliceTxs = await listTransactions(alice);
  assert.equal(aliceTxs.find((t) => t.id === aTx.id)?.amountCents, 1500);
  const aliceGoals = await listGoals(alice);
  assert.equal(aliceGoals.find((g) => g.id === aGoal.id)?.name, "Car");
});
