import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";

// DEMO_MODE is fixed when lib/constants.ts is first imported, so set the env first.
// (node --test runs each file in its own process, so this does not leak.)
delete process.env.DATABASE_URL;
delete process.env.TALLY_FORCE_AUTH;
delete process.env.VERCEL;
Object.assign(process.env, { NODE_ENV: "test" }); // NODE_ENV is typed read-only

const { createLocalDb } = await import("./local.ts");
const { createLegacyDb } = await import("./legacy-fixture.ts");
const { DEMO_MODE, DEMO_USER_ID } = await import("../constants.ts");
assert.equal(DEMO_MODE, true, "this file must run in demo mode");

type Db = Awaited<ReturnType<typeof createLocalDb>>;
const client = (db: Db) => (db as unknown as { $client: PGlite }).$client;
const num = async (db: Db, q: string) =>
  Number((await client(db).query<{ n: number }>(q)).rows[0].n);

test("DEMO_USER_ID is the fixed demo uuid", () => {
  assert.equal(DEMO_USER_ID, "00000000-0000-4000-8000-000000000001");
});

test("fresh demo DB: demo user exists, is non-loginable, and owns every seeded row", async () => {
  const db = await createLocalDb("memory://");
  const users = await client(db).query<{ id: string; username: string; password_hash: string; is_admin: boolean }>(
    `SELECT id, username, password_hash, is_admin FROM users`,
  );
  assert.equal(users.rows.length, 1);
  assert.deepEqual(users.rows[0], {
    id: DEMO_USER_ID,
    username: "demo",
    password_hash: "!",
    is_admin: false,
  });

  const cats = await num(db, `SELECT count(*)::int AS n FROM categories`);
  const txs = await num(db, `SELECT count(*)::int AS n FROM transactions`);
  assert.ok(cats > 0 && txs > 0, "demo data is seeded");
  assert.equal(await num(db, `SELECT count(*)::int AS n FROM categories WHERE user_id IS DISTINCT FROM '${DEMO_USER_ID}'`), 0);
  assert.equal(await num(db, `SELECT count(*)::int AS n FROM transactions WHERE user_id IS DISTINCT FROM '${DEMO_USER_ID}'`), 0);
  await client(db).close();
});

test("upgrades an already-seeded legacy DB in place: rows adopted by the demo user, not re-seeded", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "tally-legacy-demo-"));
  try {
    await createLegacyDb(dir);
    const db = await createLocalDb(dir);
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM users WHERE id = '${DEMO_USER_ID}'`), 1);
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM categories`), 2, "no extra seeding");
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM transactions`), 3);
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM savings_goals`), 1);
    for (const t of ["categories", "transactions", "savings_goals"]) {
      assert.equal(await num(db, `SELECT count(*)::int AS n FROM ${t} WHERE user_id IS NULL`), 0, `${t} still unowned`);
      assert.equal(
        await num(db, `SELECT count(*)::int AS n FROM ${t} WHERE user_id = '${DEMO_USER_ID}'`),
        await num(db, `SELECT count(*)::int AS n FROM ${t}`),
        `${t} not all demo-owned`,
      );
    }
    await client(db).close();

    // Booting again is a no-op (idempotent): same rows, still one demo user.
    const again = await createLocalDb(dir);
    assert.equal(await num(again, `SELECT count(*)::int AS n FROM users`), 1);
    assert.equal(await num(again, `SELECT count(*)::int AS n FROM categories`), 2);
    assert.equal(await num(again, `SELECT count(*)::int AS n FROM transactions`), 3);
    await client(again).close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rows owned by a real user are never touched; demo data is seeded alongside", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "tally-owned-demo-"));
  try {
    await createLegacyDb(dir);
    // Simulate: this DB was run with TALLY_FORCE_AUTH, /setup claimed everything for a real user.
    const REAL = "44444444-4444-4444-8444-444444444444";
    const first = await createLocalDb(dir); // demo mode adopts the unowned rows...
    await client(first).exec(
      `INSERT INTO users (id, username, password_hash) VALUES ('${REAL}', 'owner', 'x');
       UPDATE categories SET user_id = '${REAL}'; UPDATE transactions SET user_id = '${REAL}'; UPDATE savings_goals SET user_id = '${REAL}';`,
    );
    await client(first).close();

    const db = await createLocalDb(dir);
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM categories WHERE user_id = '${REAL}'`), 2, "real user's categories intact");
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM transactions WHERE user_id = '${REAL}'`), 3);
    assert.ok(
      (await num(db, `SELECT count(*)::int AS n FROM categories WHERE user_id = '${DEMO_USER_ID}'`)) > 0,
      "demo user gets its own seeded data",
    );
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM categories WHERE user_id IS NULL`), 0);
    await client(db).close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
