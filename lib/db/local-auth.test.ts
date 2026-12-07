import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";

// TALLY_FORCE_AUTH=1 turns DEMO_MODE off locally, so the DB behaves like production.
delete process.env.DATABASE_URL;
delete process.env.VERCEL;
Object.assign(process.env, { NODE_ENV: "test" }); // NODE_ENV is typed read-only
process.env.TALLY_FORCE_AUTH = "1";

const { createLocalDb } = await import("./local.ts");
const { createLegacyDb } = await import("./legacy-fixture.ts");
const { DEMO_MODE } = await import("../constants.ts");
assert.equal(DEMO_MODE, false, "this file must run with demo mode off");

type Db = Awaited<ReturnType<typeof createLocalDb>>;
const client = (db: Db) => (db as unknown as { $client: PGlite }).$client;
const num = async (db: Db, q: string) =>
  Number((await client(db).query<{ n: number }>(q)).rows[0].n);

test("without demo mode: no demo user and no seed data", async () => {
  const db = await createLocalDb("memory://");
  assert.equal(await num(db, `SELECT count(*)::int AS n FROM users`), 0);
  assert.equal(await num(db, `SELECT count(*)::int AS n FROM categories`), 0);
  assert.equal(await num(db, `SELECT count(*)::int AS n FROM transactions`), 0);
  await client(db).close();
});

test("opening an already-seeded legacy DB leaves rows unowned (so /setup can claim them)", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "tally-legacy-auth-"));
  try {
    await createLegacyDb(dir);
    const db = await createLocalDb(dir);
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM users`), 0, "no demo user");
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM categories`), 2);
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM categories WHERE user_id IS NULL`), 2);
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM transactions WHERE user_id IS NULL`), 3);
    assert.equal(await num(db, `SELECT count(*)::int AS n FROM savings_goals WHERE user_id IS NULL`), 1);
    await client(db).close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
