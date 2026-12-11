import { test, after } from "node:test";
import assert from "node:assert/strict";
import { installTestDb } from "./testdb.ts";

const { db, client } = await installTestDb();
const { users } = await import("../db/schema.ts");
const { createRecurring, deleteRecurring, listRecurring, logRecurringForMonth } =
  await import("./recurring.ts");
const { listTransactions } = await import("./transactions.ts");

const [u] = await db.insert(users).values({ username: "rectest", passwordHash: "!" }).returning();
const uid = u.id;
after(() => client.close());

test("recurring bill creates, logs once per month, and deletes cleanly", async () => {
  const created = await createRecurring(uid, {
    amountCents: 1500,
    categoryName: "Bills",
    note: "Music",
    dayOfMonth: 5,
  });
  assert.ok("id" in created);

  const list = await listRecurring(uid);
  assert.equal(list.length, 1);
  assert.equal(list[0].categoryName, "Bills");

  const logged = await logRecurringForMonth(uid, created.id, "2026-12");
  assert.deepEqual(logged, { ok: true });

  // Second log in same month is prevented
  const dup = await logRecurringForMonth(uid, created.id, "2026-12");
  assert.ok("error" in dup);

  const txs = await listTransactions(uid, { month: "2026-12" });
  assert.equal(txs.length, 1);
  assert.equal(txs[0].date, "2026-12-05");

  await deleteRecurring(uid, created.id);
  assert.equal((await listRecurring(uid)).length, 0);
});
