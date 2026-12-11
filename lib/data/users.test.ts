import { test, after } from "node:test";
import assert from "node:assert/strict";
import { installTestDb } from "./testdb.ts";
import { DEMO_USER_ID } from "../constants.ts";

const current = await installTestDb();
const {
  normalizeUsername,
  validateUsername,
  createUser,
  authenticate,
  getUserById,
  listUsers,
  countRealUsers,
  createFirstAdmin,
  claimLegacyRows,
  changePassword,
} = await import("./users.ts");
after(() => current.client.close());

/**
 * Empties every table: several tests depend on "no real user exists yet". setup_lock is
 * not referenced by any foreign key, so TRUNCATE ... users CASCADE does not clear it; a
 * leftover lock row would (correctly) make every later createFirstAdmin refuse.
 */
async function freshDb() {
  await current.client.exec(
    "TRUNCATE savings_contributions, savings_goals, transactions, categories, users, setup_lock CASCADE",
  );
  return current.client;
}

async function insertDemoUser() {
  await current.client.query(
    `INSERT INTO users (id, username, password_hash) VALUES ($1, 'demo', '!')`,
    [DEMO_USER_ID],
  );
}

const PW = "correct-horse-1";

test("normalizeUsername trims and lowercases", () => {
  assert.equal(normalizeUsername("  Alice.B  "), "alice.b");
});

test("validateUsername accepts 3-32 chars of [a-z0-9._-] after normalizing", () => {
  assert.equal(validateUsername("abc"), null);
  assert.equal(validateUsername("a".repeat(32)), null);
  assert.equal(validateUsername("  Mixed.Case_name-9 "), null);
  for (const bad of ["", "ab", "a b", "a".repeat(33), "bob!", "a/b", "ünï", "x@y.com", "tab\tname"]) {
    assert.equal(typeof validateUsername(bad), "string", JSON.stringify(bad));
  }
});

test("createUser then authenticate works; the returned user is public-only", async () => {
  await freshDb();
  const r = await createUser({ username: "alice", password: PW });
  assert.ok("user" in r);
  assert.equal(r.user.username, "alice");
  assert.equal(r.user.isAdmin, false);
  assert.match(r.user.id, /^[0-9a-f-]{36}$/);
  assert.ok(r.user.createdAt instanceof Date);

  const u = await authenticate("alice", PW);
  assert.ok(u);
  assert.equal(u.id, r.user.id);
  assert.equal(u.username, "alice");
});

test("createUser honours isAdmin", async () => {
  await freshDb();
  const r = await createUser({ username: "boss", password: PW, isAdmin: true });
  assert.ok("user" in r);
  assert.equal(r.user.isAdmin, true);
});

test("wrong password -> null; unknown user -> null", async () => {
  await freshDb();
  await createUser({ username: "alice", password: PW });
  assert.equal(await authenticate("alice", "not-the-password"), null);
  assert.equal(await authenticate("alice", ""), null);
  assert.equal(await authenticate("nobody", PW), null);
  assert.equal(await authenticate("", PW), null);
  assert.equal(await authenticate("a b", PW), null);
});

test("usernames are case-insensitive and normalized", async () => {
  await freshDb();
  const r = await createUser({ username: "  AliCe  ", password: PW });
  assert.ok("user" in r);
  assert.equal(r.user.username, "alice");
  assert.ok(await authenticate("ALICE", PW));
  assert.ok(await authenticate(" alice ", PW));
  assert.ok(await authenticate("aLiCe", PW));
});

test("duplicate username (any case) returns { error } and does not throw", async () => {
  await freshDb();
  const first = await createUser({ username: "alice", password: PW });
  assert.ok("user" in first);
  const dup = await createUser({ username: "ALICE", password: "another-pw-1" });
  assert.ok("error" in dup);
  assert.match(dup.error, /taken|exists/i);
  assert.equal((await listUsers()).length, 1);
  // The original credentials are untouched.
  assert.ok(await authenticate("alice", PW));
  assert.equal(await authenticate("alice", "another-pw-1"), null);
});

test("createUser rejects invalid usernames and weak passwords without inserting", async () => {
  await freshDb();
  for (const bad of ["ab", "a b", "a".repeat(33), "", "bob!", "a/b"]) {
    const r = await createUser({ username: bad, password: PW });
    assert.ok("error" in r, JSON.stringify(bad));
  }
  const short = await createUser({ username: "carol", password: "1234567" });
  assert.ok("error" in short);
  const long = await createUser({ username: "carol", password: "a".repeat(129) });
  assert.ok("error" in long);
  assert.equal((await listUsers()).length, 0);
  // The username was not burned by the failed attempts.
  assert.ok("user" in (await createUser({ username: "carol", password: PW })));
});

test("authenticate never reveals which part failed (same result shape)", async () => {
  await freshDb();
  await createUser({ username: "alice", password: PW });
  const wrongPw = await authenticate("alice", "nope-nope-1");
  const noUser = await authenticate("ghost", "nope-nope-1");
  assert.equal(wrongPw, null);
  assert.equal(noUser, null);
});

test("the demo user (hash '!') can never authenticate", async () => {
  await freshDb();
  await insertDemoUser();
  for (const pw of ["!", "", "demo", PW, "password"]) {
    assert.equal(await authenticate("demo", pw), null, JSON.stringify(pw));
    assert.equal(await authenticate("DEMO", pw), null, JSON.stringify(pw));
  }
  // And a real user cannot take the reserved "demo" username.
  const r = await createUser({ username: "demo", password: PW });
  assert.ok("error" in r);
});

test("getUserById returns the public user, undefined for unknown or malformed ids", async () => {
  await freshDb();
  const r = await createUser({ username: "alice", password: PW });
  assert.ok("user" in r);
  const found = await getUserById(r.user.id);
  assert.ok(found);
  assert.equal(found.username, "alice");
  assert.equal(await getUserById("11111111-1111-4111-8111-111111111111"), undefined);
  assert.equal(await getUserById("not-a-uuid"), undefined);
  assert.equal(await getUserById(""), undefined);
});

test("listUsers is oldest first and excludes the demo user", async () => {
  await freshDb();
  await insertDemoUser();
  // Creation order deliberately differs from alphabetical order, so this only passes
  // if the list is ordered by created_at rather than by username.
  await createUser({ username: "zed", password: PW });
  await new Promise((r) => setTimeout(r, 5));
  await createUser({ username: "amy", password: PW });
  await new Promise((r) => setTimeout(r, 5));
  await createUser({ username: "mid", password: PW });
  assert.deepEqual((await listUsers()).map((u) => u.username), ["zed", "amy", "mid"]);
});

test("countRealUsers ignores the demo user", async () => {
  await freshDb();
  assert.equal(await countRealUsers(), 0);
  await insertDemoUser();
  assert.equal(await countRealUsers(), 0);
  await createUser({ username: "alice", password: PW });
  assert.equal(await countRealUsers(), 1);
});

test("createFirstAdmin succeeds once (admin) and refuses afterwards, even with another username", async () => {
  await freshDb();
  const a = await createFirstAdmin({ username: "Owner", password: PW });
  assert.ok("user" in a);
  assert.equal(a.user.username, "owner");
  assert.equal(a.user.isAdmin, true);
  assert.ok(await authenticate("owner", PW));

  const b = await createFirstAdmin({ username: "intruder", password: "another-pw-1" });
  assert.deepEqual(b, { error: "Setup has already been completed." });
  const c = await createFirstAdmin({ username: "owner", password: PW });
  assert.deepEqual(c, { error: "Setup has already been completed." });
  assert.equal(await countRealUsers(), 1);
  assert.equal(await authenticate("intruder", "another-pw-1"), null);
});

// PGlite is a single connection, so these calls are serialized and this cannot prove
// Postgres-level atomicity (see the note on createFirstAdmin); it does prove the guard
// holds for every caller racing through the API, whatever username each one picks.
test("createFirstAdmin: simultaneous calls with different usernames yield exactly one admin", async () => {
  await freshDb();
  const results = await Promise.all(
    ["one", "two", "three", "four"].map((u) => createFirstAdmin({ username: u, password: PW })),
  );
  assert.equal(results.filter((r) => "user" in r).length, 1);
  assert.equal(results.filter((r) => "error" in r).length, 3);
  assert.equal(await countRealUsers(), 1);
});

test("createFirstAdmin validates input first and ignores the demo user", async () => {
  await freshDb();
  await insertDemoUser();
  assert.ok("error" in (await createFirstAdmin({ username: "a b", password: PW })));
  assert.ok("error" in (await createFirstAdmin({ username: "owner", password: "short" })));
  assert.equal(await countRealUsers(), 0);
  // Reserved username: fails, and does NOT consume the one-time setup.
  const demo = await createFirstAdmin({ username: "demo", password: PW });
  assert.ok("error" in demo);
  assert.notEqual(demo.error, "Setup has already been completed.");
  assert.equal(await countRealUsers(), 0);
  // With only the demo user present, setup is still available.
  const ok = await createFirstAdmin({ username: "owner", password: PW });
  assert.ok("user" in ok);
  assert.equal(await countRealUsers(), 1);
});

test("claimLegacyRows claims only NULL-owned rows, returns counts, and is idempotent", async () => {
  const client = await freshDb();
  const admin = await createFirstAdmin({ username: "owner", password: PW });
  assert.ok("user" in admin);
  const other = await createUser({ username: "other", password: PW });
  assert.ok("user" in other);

  // Legacy (unowned) rows: 2 categories, 3 transactions, 1 goal.
  const cat = await client.query<{ id: string }>(
    `INSERT INTO categories (name) VALUES ('Legacy A'), ('Legacy B') RETURNING id`,
  );
  await client.query(
    `INSERT INTO transactions (amount_cents, category_id, date) VALUES (100, $1, '2026-11-01'), (200, $1, '2026-11-02'), (300, NULL, '2026-11-03')`,
    [cat.rows[0].id],
  );
  await client.query(`INSERT INTO savings_goals (name, target_cents) VALUES ('Legacy goal', 5000)`);
  // A row already owned by someone else must not be touched.
  await client.query(`INSERT INTO categories (name, user_id) VALUES ('Theirs', $1)`, [other.user.id]);
  await client.query(`INSERT INTO savings_goals (name, target_cents, user_id) VALUES ('Their goal', 1, $1)`, [
    other.user.id,
  ]);

  const counts = await claimLegacyRows(admin.user.id);
  assert.deepEqual(counts, { categories: 2, transactions: 3, savingsGoals: 1 });

  const owned = async (table: string, uid: string | null) =>
    Number(
      (
        await client.query<{ n: number }>(
          uid === null
            ? `SELECT count(*)::int AS n FROM ${table} WHERE user_id IS NULL`
            : `SELECT count(*)::int AS n FROM ${table} WHERE user_id = '${uid}'`,
        )
      ).rows[0].n,
    );
  assert.equal(await owned("categories", admin.user.id), 2);
  assert.equal(await owned("transactions", admin.user.id), 3);
  assert.equal(await owned("savings_goals", admin.user.id), 1);
  for (const t of ["categories", "transactions", "savings_goals"]) {
    assert.equal(await owned(t, null), 0, `${t} still has unowned rows`);
  }
  assert.equal(await owned("categories", other.user.id), 1, "other user's category untouched");
  assert.equal(await owned("savings_goals", other.user.id), 1, "other user's goal untouched");

  // Second call: nothing left to claim.
  assert.deepEqual(await claimLegacyRows(admin.user.id), {
    categories: 0,
    transactions: 0,
    savingsGoals: 0,
  });
  // A later user claiming gets nothing either (unowned rows are gone).
  assert.deepEqual(await claimLegacyRows(other.user.id), {
    categories: 0,
    transactions: 0,
    savingsGoals: 0,
  });
});

test("claimLegacyRows refuses a non-UUID owner id", async () => {
  await freshDb();
  await assert.rejects(() => claimLegacyRows("not-a-uuid"), /UUID/);
  await assert.rejects(() => claimLegacyRows(""), /UUID/);
});

test("claimLegacyRows with nothing to claim returns zeros", async () => {
  await freshDb();
  const admin = await createFirstAdmin({ username: "owner", password: PW });
  assert.ok("user" in admin);
  assert.deepEqual(await claimLegacyRows(admin.user.id), { categories: 0, transactions: 0, savingsGoals: 0 });
});

// ---------------------------------------------------------------------------
// Claiming legacy categories that collide on (user_id, lower(name)).
// Legacy rows are NULL-owned, so they may hold 'Food' and 'food' (and two
// 'Uncategorized', since ensureUncategorized was check-then-insert). Giving them all
// to one user violates categories_user_name_key, so they must be merged first.
// ---------------------------------------------------------------------------

type Client = Awaited<ReturnType<typeof freshDb>>;

async function legacyCategory(c: Client, name: string, createdAt: string, userId: string | null = null) {
  const r = await c.query<{ id: string }>(
    `INSERT INTO categories (name, created_at, user_id) VALUES ($1, $2, $3) RETURNING id`,
    [name, createdAt, userId],
  );
  return r.rows[0].id;
}

async function legacyTx(c: Client, categoryId: string | null, cents: number, userId: string | null = null) {
  const r = await c.query<{ id: string }>(
    `INSERT INTO transactions (amount_cents, category_id, date, user_id) VALUES ($1, $2, '2026-11-01', $3) RETURNING id`,
    [cents, categoryId, userId],
  );
  return r.rows[0].id;
}

const rowsOf = async (c: Client, q: string) => (await c.query<Record<string, unknown>>(q)).rows;

test("claimLegacyRows merges legacy categories that differ only by case or padding; nothing is lost", async () => {
  const c = await freshDb();
  const admin = await createFirstAdmin({ username: "owner", password: PW });
  assert.ok("user" in admin);
  const uid = admin.user.id;

  // Oldest of each group should survive (created_at, then id).
  const food = await legacyCategory(c, "Food", "2026-01-01T00:00:00Z");
  const foodLower = await legacyCategory(c, "food", "2026-01-02T00:00:00Z");
  const foodPadded = await legacyCategory(c, " FOOD ", "2026-01-03T00:00:00Z");
  const unc1 = await legacyCategory(c, "Uncategorized", "2026-01-01T00:00:00Z");
  const unc2 = await legacyCategory(c, "Uncategorized", "2026-01-04T00:00:00Z");
  const rent = await legacyCategory(c, "Rent", "2026-01-05T00:00:00Z");

  await legacyTx(c, food, 100);
  await legacyTx(c, foodLower, 200);
  await legacyTx(c, foodLower, 300);
  await legacyTx(c, foodPadded, 400);
  await legacyTx(c, unc1, 10);
  await legacyTx(c, unc2, 20);
  await legacyTx(c, rent, 5000);
  await legacyTx(c, null, 7); // no category at all
  const totalBefore = Number((await rowsOf(c, `SELECT count(*)::int AS n FROM transactions`))[0].n);
  const sumBefore = Number((await rowsOf(c, `SELECT sum(amount_cents)::int AS s FROM transactions`))[0].s);
  assert.equal(totalBefore, 8);

  const counts = await claimLegacyRows(uid); // must not throw a unique violation
  assert.deepEqual(counts, { categories: 3, transactions: 8, savingsGoals: 0 });

  // Exactly one category per normalized name, all owned by the claimer, oldest survived.
  const cats = await rowsOf(c, `SELECT id, name, user_id FROM categories ORDER BY name`);
  assert.equal(cats.length, 3);
  assert.deepEqual(
    cats.map((r) => r.id).sort(),
    [food, unc1, rent].sort(),
    "the oldest category of each normalized name survives",
  );
  assert.ok(cats.every((r) => r.user_id === uid));
  assert.equal(
    Number((await rowsOf(c, `SELECT count(DISTINCT lower(btrim(name)))::int AS n FROM categories`))[0].n),
    3,
  );

  // Every transaction still exists, is owned, and points at a surviving category.
  const txs = await rowsOf(c, `SELECT amount_cents, category_id, user_id FROM transactions ORDER BY amount_cents`);
  assert.equal(txs.length, totalBefore);
  assert.equal(txs.reduce((s, r) => s + Number(r.amount_cents), 0), sumBefore);
  assert.ok(txs.every((r) => r.user_id === uid));
  const byAmount = new Map(txs.map((r) => [Number(r.amount_cents), r.category_id]));
  for (const a of [100, 200, 300, 400]) assert.equal(byAmount.get(a), food, `tx ${a} -> Food`);
  for (const a of [10, 20]) assert.equal(byAmount.get(a), unc1, `tx ${a} -> Uncategorized`);
  assert.equal(byAmount.get(5000), rent);
  assert.equal(byAmount.get(7), null, "an uncategorized-by-null transaction stays null");

  // A second call is a no-op.
  const snapshot = JSON.stringify([
    await rowsOf(c, `SELECT * FROM categories ORDER BY id`),
    await rowsOf(c, `SELECT * FROM transactions ORDER BY id`),
  ]);
  assert.deepEqual(await claimLegacyRows(uid), { categories: 0, transactions: 0, savingsGoals: 0 });
  assert.equal(
    JSON.stringify([
      await rowsOf(c, `SELECT * FROM categories ORDER BY id`),
      await rowsOf(c, `SELECT * FROM transactions ORDER BY id`),
    ]),
    snapshot,
  );
});

test("claimLegacyRows merges legacy duplicates into a category the claimer already owns", async () => {
  const c = await freshDb();
  const admin = await createFirstAdmin({ username: "owner", password: PW });
  assert.ok("user" in admin);
  const uid = admin.user.id;

  // The user's own 'food' is NEWER than the legacy ones, yet it must win: it is theirs.
  const mine = await legacyCategory(c, "food", "2026-06-01T00:00:00Z", uid);
  const myTx = await legacyTx(c, mine, 999, uid);
  const legacyFood = await legacyCategory(c, "Food", "2026-01-01T00:00:00Z");
  const legacyFood2 = await legacyCategory(c, "FOOD", "2026-01-02T00:00:00Z");
  const legacyRent = await legacyCategory(c, "Rent", "2026-01-03T00:00:00Z");
  await legacyTx(c, legacyFood, 100);
  await legacyTx(c, legacyFood2, 200);
  await legacyTx(c, legacyRent, 5000);

  const counts = await claimLegacyRows(uid);
  assert.deepEqual(counts, { categories: 1, transactions: 3, savingsGoals: 0 }, "only Rent is claimed as a category");

  const cats = await rowsOf(c, `SELECT id, name, user_id FROM categories`);
  assert.equal(cats.length, 2, "legacy Food/FOOD are gone");
  const byId = new Map(cats.map((r) => [r.id, r]));
  assert.deepEqual(byId.get(mine), { id: mine, name: "food", user_id: uid }, "the user's own 'food' survives, name unchanged");
  assert.deepEqual(byId.get(legacyRent), { id: legacyRent, name: "Rent", user_id: uid });
  const txs = await rowsOf(c, `SELECT id, amount_cents, category_id, user_id FROM transactions ORDER BY amount_cents`);
  assert.equal(txs.length, 4);
  for (const t of txs) {
    assert.equal(t.user_id, uid);
    assert.equal(t.category_id, Number(t.amount_cents) === 5000 ? legacyRent : mine);
  }
  assert.ok(txs.some((t) => t.id === myTx), "the user's own transaction is untouched");
});

test("claimLegacyRows never touches rows owned by another user, even with the same category names", async () => {
  const c = await freshDb();
  const admin = await createFirstAdmin({ username: "owner", password: PW });
  const other = await createUser({ username: "other", password: PW });
  assert.ok("user" in admin && "user" in other);

  const theirs = await legacyCategory(c, "food", "2026-02-01T00:00:00Z", other.user.id);
  const theirTx = await legacyTx(c, theirs, 4242, other.user.id);
  const legacyA = await legacyCategory(c, "Food", "2026-01-01T00:00:00Z");
  const legacyB = await legacyCategory(c, "FOOD", "2026-01-02T00:00:00Z");
  await legacyTx(c, legacyA, 1);
  await legacyTx(c, legacyB, 2);

  const othersBefore = JSON.stringify([
    await rowsOf(c, `SELECT * FROM categories WHERE user_id = '${other.user.id}' ORDER BY id`),
    await rowsOf(c, `SELECT * FROM transactions WHERE user_id = '${other.user.id}' ORDER BY id`),
  ]);

  const counts = await claimLegacyRows(admin.user.id);
  assert.deepEqual(counts, { categories: 1, transactions: 2, savingsGoals: 0 });

  // The other user's rows are byte-for-byte unchanged and did not absorb the legacy ones.
  assert.equal(
    JSON.stringify([
      await rowsOf(c, `SELECT * FROM categories WHERE user_id = '${other.user.id}' ORDER BY id`),
      await rowsOf(c, `SELECT * FROM transactions WHERE user_id = '${other.user.id}' ORDER BY id`),
    ]),
    othersBefore,
  );
  assert.equal((await rowsOf(c, `SELECT category_id FROM transactions WHERE id = '${theirTx}'`))[0].category_id, theirs);
  // The claimer got exactly one 'food' (the oldest legacy one) with both transactions.
  const mine = await rowsOf(c, `SELECT id, name FROM categories WHERE user_id = '${admin.user.id}'`);
  assert.deepEqual(mine.map((r) => [r.id, r.name]), [[legacyA, "Food"]]);
  assert.equal(
    Number((await rowsOf(c, `SELECT count(*)::int AS n FROM transactions WHERE user_id = '${admin.user.id}' AND category_id = '${legacyA}'`))[0].n),
    2,
  );
});

test("claimLegacyRows recovers when an earlier run stopped between 'repoint' and 'delete'", async () => {
  const c = await freshDb();
  const admin = await createFirstAdmin({ username: "owner", password: PW });
  assert.ok("user" in admin);
  const keep = await legacyCategory(c, "Food", "2026-01-01T00:00:00Z");
  const dupe = await legacyCategory(c, "food", "2026-01-02T00:00:00Z");
  await legacyTx(c, keep, 1);
  await legacyTx(c, dupe, 2);
  // Simulate a crash after the repoint statement and before the delete statement.
  await c.query(`UPDATE transactions SET category_id = $1 WHERE category_id = $2`, [keep, dupe]);

  assert.deepEqual(await claimLegacyRows(admin.user.id), { categories: 1, transactions: 2, savingsGoals: 0 });
  assert.deepEqual((await rowsOf(c, `SELECT id FROM categories`)).map((r) => r.id), [keep]);
  assert.equal(Number((await rowsOf(c, `SELECT count(*)::int AS n FROM transactions WHERE category_id = '${keep}'`))[0].n), 2);
});

// ---------------------------------------------------------------------------
// First-admin race: the setup_lock marker (see createFirstAdmin).
// PGlite is a single connection, so statements are serialized and a genuinely
// concurrent run of two createFirstAdmin calls cannot be reproduced here. These tests
// prove the statement consults and takes the lock; the blocking behaviour itself relies
// on Postgres' unique-index semantics and has not been exercised against a real server.
// ---------------------------------------------------------------------------

test("a successful createFirstAdmin leaves exactly one setup_lock row", async () => {
  const c = await freshDb();
  assert.equal(Number((await rowsOf(c, `SELECT count(*)::int AS n FROM setup_lock`))[0].n), 0);
  const a = await createFirstAdmin({ username: "owner", password: PW });
  assert.ok("user" in a);
  assert.deepEqual(await rowsOf(c, `SELECT id FROM setup_lock`), [{ id: 1 }]);
});

test("createFirstAdmin refuses while the setup_lock row exists, even with no users", async () => {
  const c = await freshDb();
  await c.exec(`INSERT INTO setup_lock (id) VALUES (1)`);
  const r = await createFirstAdmin({ username: "owner", password: PW });
  assert.deepEqual(r, { error: "Setup has already been completed." });
  assert.equal(await countRealUsers(), 0);
  assert.equal(Number((await rowsOf(c, `SELECT count(*)::int AS n FROM users`))[0].n), 0, "no user row at all");
});

test("a refused or invalid createFirstAdmin does not take the lock", async () => {
  const c = await freshDb();
  await insertDemoUser();
  // Invalid input is rejected before any SQL.
  assert.ok("error" in (await createFirstAdmin({ username: "a b", password: PW })));
  assert.ok("error" in (await createFirstAdmin({ username: "owner", password: "short" })));
  // The reserved demo username conflicts; that must not burn the one-time setup.
  const demo = await createFirstAdmin({ username: "demo", password: PW });
  assert.deepEqual(demo, { error: "That username is already taken." });
  assert.equal(Number((await rowsOf(c, `SELECT count(*)::int AS n FROM setup_lock`))[0].n), 0, "no stale lock");
  assert.ok("user" in (await createFirstAdmin({ username: "owner", password: PW })));
});

test("changePassword works with the right current password and fails with the wrong one", async () => {
  await freshDb();
  const r = await createUser({ username: "alice", password: PW });
  assert.ok("user" in r);

  const bad = await changePassword(r.user.id, "wrong-current-1", "brand-new-pw-1");
  assert.ok("error" in bad);
  assert.ok(await authenticate("alice", PW), "old password still works after a failed change");
  assert.equal(await authenticate("alice", "brand-new-pw-1"), null);

  const weak = await changePassword(r.user.id, PW, "short");
  assert.ok("error" in weak);
  assert.ok(await authenticate("alice", PW), "old password still works after a rejected new password");

  const ok = await changePassword(r.user.id, PW, "brand-new-pw-1");
  assert.deepEqual(ok, { ok: true });
  assert.equal(await authenticate("alice", PW), null);
  assert.ok(await authenticate("alice", "brand-new-pw-1"));
});

test("changePassword fails for unknown ids and for the demo user", async () => {
  await freshDb();
  await insertDemoUser();
  assert.ok("error" in (await changePassword("11111111-1111-4111-8111-111111111111", PW, "brand-new-pw-1")));
  assert.ok("error" in (await changePassword("not-a-uuid", PW, "brand-new-pw-1")));
  assert.ok("error" in (await changePassword(DEMO_USER_ID, "!", "brand-new-pw-1")));
  assert.equal(await authenticate("demo", "brand-new-pw-1"), null);
});

test("no PublicUser ever carries a password hash", async () => {
  await freshDb();
  const first = await createFirstAdmin({ username: "owner", password: PW });
  const created = await createUser({ username: "alice", password: PW });
  assert.ok("user" in created && "user" in first);
  const users = [
    created.user,
    first.user,
    (await authenticate("alice", PW))!,
    (await getUserById(created.user.id))!,
    ...(await listUsers()),
  ];
  assert.ok(users.length >= 5);
  for (const u of users) {
    assert.deepEqual(Object.keys(u).sort(), [
      "avatarEmoji",
      "createdAt",
      "currency",
      "displayName",
      "email",
      "id",
      "isAdmin",
      "paymentHandle",
      "theme",
      "username",
    ]);
    assert.ok(!JSON.stringify(u).includes("scrypt"));
  }
});

test("registerUser creates an account with name + email and authenticates by email", async () => {
  await freshDb();
  const { registerUser } = await import("./users.ts");
  const res = await registerUser({
    name: "Alex Chen",
    email: "Alex@Example.com",
    password: PW,
  });
  assert.ok("user" in res);
  assert.equal(res.user.displayName, "Alex Chen");
  assert.equal(res.user.email, "alex@example.com");

  const authed = await authenticate("alex@example.com", PW);
  assert.equal(authed?.id, res.user.id);

  // Duplicate email is rejected
  const dup = await registerUser({ name: "Other", email: "alex@example.com", password: PW });
  assert.ok("error" in dup);
});
