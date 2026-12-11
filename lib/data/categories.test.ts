import { test, after } from "node:test";
import assert from "node:assert/strict";
import { installTestDb } from "./testdb.ts";

const { db, client } = await installTestDb();
const { users } = await import("../db/schema.ts");
const { createCategory, listCategories, deleteCategory, ensureUncategorized, updateCategory, resolveCategoryByName } =
  await import("./categories.ts");
const { createTransaction, listTransactions } = await import("./transactions.ts");
const [u] = await db.insert(users).values({ username: "cattest", passwordHash: "!" }).returning();
const uid = u.id;
after(() => client.close());

test("ensureUncategorized creates once and is idempotent", async () => {
  const a = await ensureUncategorized(uid);
  const b = await ensureUncategorized(uid);
  assert.equal(a, b);
  assert.equal((await listCategories(uid)).filter((c) => c.name === "Uncategorized").length, 1);
});

test("updateCategory edits fields", async () => {
  const c = await createCategory(uid, { name: "Tmp", color: null, emoji: null });
  const u2 = await updateCategory(uid, c.id, { name: "Tmp2" });
  assert.equal(u2?.name, "Tmp2");
});

test("deleteCategory reassigns transactions to Uncategorized", async () => {
  const cat = await createCategory(uid, { name: "Travel", color: "#0ea5e9", emoji: "✈️" });
  const t1 = await createTransaction(uid, { amountCents: 500, categoryId: cat.id, date: "2026-11-02" });
  const t2 = await createTransaction(uid, { amountCents: 900, categoryId: cat.id, date: "2026-11-03" });

  await deleteCategory(uid, cat.id);

  const uncat = await ensureUncategorized(uid);
  assert.ok(!(await listCategories(uid)).some((c) => c.id === cat.id));
  const all = await listTransactions(uid);
  for (const t of [t1, t2]) {
    const found = all.find((x) => x.id === t.id);
    assert.ok(found, "transaction still exists");
    assert.equal(found.categoryId, uncat);
  }
});

test("resolveCategoryByName creates a new category", async () => {
  const before = (await listCategories(uid)).length;
  const r = await resolveCategoryByName(uid, "Gadgets");
  assert.ok("id" in r);
  const all = await listCategories(uid);
  assert.equal(all.length, before + 1);
  assert.equal(all.find((c) => c.id === r.id)?.name, "Gadgets");
});

test("resolveCategoryByName reuses existing name ignoring case/whitespace", async () => {
  const c = await createCategory(uid, { name: "Snacks" });
  const before = (await listCategories(uid)).length;
  const r = await resolveCategoryByName(uid, "  sNaCkS ");
  assert.ok("id" in r);
  assert.equal(r.id, c.id);
  assert.equal((await listCategories(uid)).length, before);
});

test("resolveCategoryByName rejects empty names", async () => {
  const before = (await listCategories(uid)).length;
  for (const n of ["", "   "]) assert.ok("error" in (await resolveCategoryByName(uid, n)));
  assert.equal((await listCategories(uid)).length, before);
});
