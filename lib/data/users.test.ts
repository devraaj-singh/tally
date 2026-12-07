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

/** Empties every table: several tests depend on "no real user exists yet". */
async function freshDb() {
  await current.client.exec(
    "TRUNCATE savings_contributions, savings_goals, transactions, categories, users CASCADE",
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
    assert.deepEqual(Object.keys(u).sort(), ["createdAt", "id", "isAdmin", "username"]);
    assert.ok(!JSON.stringify(u).includes("scrypt"));
  }
});
