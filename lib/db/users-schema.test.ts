import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { getTableConfig } from "drizzle-orm/pg-core";
import * as schema from "./schema.ts";
import type { NewUser, User } from "./schema.ts";

const dir = new URL("../../drizzle/", import.meta.url);
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

async function migrate(client: PGlite) {
  for (const f of files) await client.exec(readFileSync(new URL(f, dir), "utf8"));
}

const U1 = "00000000-0000-4000-8000-0000000000a1";
const U2 = "00000000-0000-4000-8000-0000000000a2";

async function withDb(fn: (c: PGlite) => Promise<void>) {
  const client = new PGlite();
  try {
    await migrate(client);
    await client.query(
      `INSERT INTO users (id, username, password_hash) VALUES ($1, 'one', 'x'), ($2, 'two', 'x')`,
      [U1, U2],
    );
    await fn(client);
  } finally {
    await client.close();
  }
}

test("0002_users.sql exists and every migration is idempotent (re-applied on every boot)", async () => {
  assert.ok(files.includes("0002_users.sql"));
  const client = new PGlite();
  await migrate(client);
  await migrate(client); // must not throw
  await migrate(client);
  await client.close();
});

test("migrations apply cleanly, three times over, to a DB that already holds legacy duplicate categories", async () => {
  const client = new PGlite();
  try {
    // A pre-multi-user database: only 0000 and 0001, with rows that differ only by case.
    for (const f of ["0000_init.sql", "0001_savings.sql"]) {
      await client.exec(readFileSync(new URL(f, dir), "utf8"));
    }
    await client.exec(`
      INSERT INTO categories (id, name) VALUES
        ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Food'),
        ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'food'),
        ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'Uncategorized'),
        ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', 'Uncategorized');
      INSERT INTO transactions (amount_cents, category_id, date) VALUES
        (1, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '2026-11-01'),
        (2, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', '2026-11-02'),
        (3, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', '2026-11-03');
    `);
    await migrate(client);
    await migrate(client);
    await migrate(client);
    // The migration only adds structure: legacy rows are untouched and still unowned.
    const n = async (q: string) => Number((await client.query<{ n: number }>(q)).rows[0].n);
    assert.equal(await n(`SELECT count(*)::int AS n FROM categories WHERE user_id IS NULL`), 4);
    assert.equal(await n(`SELECT count(*)::int AS n FROM transactions WHERE user_id IS NULL`), 3);
  } finally {
    await client.close();
  }
});

test("setup_lock is a single-row marker: id must be 1 and can be taken only once", async () => {
  await withDb(async (c) => {
    const empty = await c.query(`SELECT 1 FROM setup_lock`);
    assert.equal(empty.rows.length, 0, "starts empty");
    await c.query(`INSERT INTO setup_lock (id) VALUES (1)`);
    await assert.rejects(() => c.query(`INSERT INTO setup_lock (id) VALUES (1)`), /duplicate key|unique/i);
    await assert.rejects(() => c.query(`INSERT INTO setup_lock (id) VALUES (2)`), /check constraint/i);
    // This is the form createFirstAdmin uses: the loser gets no row back.
    const again = await c.query(`INSERT INTO setup_lock (id) VALUES (1) ON CONFLICT DO NOTHING RETURNING id`);
    assert.equal(again.rows.length, 0);
  });
});

test("users table: defaults, case-sensitive unique username index", async () => {
  await withDb(async (c) => {
    const r = await c.query<{ is_admin: boolean; id: string; created_at: unknown }>(
      `SELECT is_admin, id, created_at FROM users WHERE id = $1`,
      [U1],
    );
    assert.equal(r.rows[0].is_admin, false);
    assert.ok(r.rows[0].created_at);
    await assert.rejects(() =>
      c.query(`INSERT INTO users (username, password_hash) VALUES ('one', 'x')`),
    );
  });
});

test("user_id is nullable on all three tables (legacy rows) and references users", async () => {
  await withDb(async (c) => {
    await c.query(`INSERT INTO categories (name) VALUES ('Legacy')`);
    await c.query(`INSERT INTO transactions (amount_cents, date) VALUES (1, '2026-11-01')`);
    await c.query(`INSERT INTO savings_goals (name, target_cents) VALUES ('Goal', 100)`);
    const ghost = "99999999-9999-4999-8999-999999999999";
    const bad: [string, string][] = [
      ["categories", `INSERT INTO categories (name, user_id) VALUES ('X', '${ghost}')`],
      ["transactions", `INSERT INTO transactions (amount_cents, date, user_id) VALUES (1, '2026-11-01', '${ghost}')`],
      ["savings_goals", `INSERT INTO savings_goals (name, target_cents, user_id) VALUES ('X', 1, '${ghost}')`],
    ];
    for (const [table, stmt] of bad) {
      await assert.rejects(() => c.query(stmt), /foreign key/i, `${table}.user_id must reference an existing user`);
    }
  });
});

test("no cascade: a user that owns rows cannot be deleted", async () => {
  await withDb(async (c) => {
    await c.query(`INSERT INTO categories (name, user_id) VALUES ('Mine', $1)`, [U1]);
    await assert.rejects(() => c.query(`DELETE FROM users WHERE id = $1`, [U1]));
    // A user with no rows can still be removed by hand (nothing in v1 does this).
    await c.query(`DELETE FROM users WHERE id = $1`, [U2]);
  });
});

test("category names are unique per user, case-insensitively; other users and legacy rows are exempt", async () => {
  await withDb(async (c) => {
    await c.query(`INSERT INTO categories (name, user_id) VALUES ('Groceries', $1)`, [U1]);
    await assert.rejects(() =>
      c.query(`INSERT INTO categories (name, user_id) VALUES ('GROCERIES', $1)`, [U1]),
    );
    // Same name for a different user is fine.
    await c.query(`INSERT INTO categories (name, user_id) VALUES ('Groceries', $1)`, [U2]);
    // Legacy rows (NULL owner) never collide, so the migration cannot fail on old data.
    await c.query(`INSERT INTO categories (name) VALUES ('Food'), ('food')`);
  });
});

test("expected indexes exist", async () => {
  await withDb(async (c) => {
    const r = await c.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`,
    );
    const names = new Set(r.rows.map((x) => x.indexname));
    for (const n of [
      "users_username_key",
      "categories_user_id_idx",
      "categories_user_name_key",
      "transactions_user_id_idx",
      "transactions_user_id_date_idx",
      "savings_goals_user_id_idx",
    ]) {
      assert.ok(names.has(n), `missing index ${n}`);
    }
  });
});

test("schema.ts mirrors the migrated database: columns, nullability, indexes, user FKs", async () => {
  const client = new PGlite();
  try {
    await migrate(client);
    const tables = [
      schema.users,
      schema.categories,
      schema.transactions,
      schema.savingsGoals,
      schema.savingsContributions,
    ];
    for (const table of tables) {
      const cfg = getTableConfig(table);

      const cols = await client.query<{ column_name: string; is_nullable: string }>(
        `SELECT column_name, is_nullable FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1`,
        [cfg.name],
      );
      const notNullInDb = new Map(cols.rows.map((r) => [r.column_name, r.is_nullable === "NO"]));
      assert.deepEqual(
        [...notNullInDb.keys()].sort(),
        cfg.columns.map((c) => c.name).sort(),
        `${cfg.name}: column sets differ between schema.ts and the migrations`,
      );
      for (const c of cfg.columns) {
        assert.equal(notNullInDb.get(c.name), c.notNull, `${cfg.name}.${c.name} nullability differs`);
      }

      // Every index declared in schema.ts must exist in the DB with the same uniqueness.
      // (Not an equality check: 0000 predates schema.ts indexes on transactions.date/category_id.)
      const idx = await client.query<{ indexname: string; indexdef: string }>(
        `SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = $1`,
        [cfg.name],
      );
      const defs = new Map(idx.rows.map((r) => [r.indexname, r.indexdef]));
      for (const i of cfg.indexes) {
        const name = i.config.name!;
        assert.ok(defs.has(name), `${cfg.name}: index ${name} declared in schema.ts but not in the DB`);
        assert.equal(
          /^CREATE UNIQUE INDEX/.test(defs.get(name)!),
          Boolean(i.config.unique),
          `${cfg.name}: uniqueness of ${name} differs`,
        );
      }
    }

    // user_id: nullable uuid -> users(id), NO delete action, on exactly the three owned tables.
    for (const table of [schema.categories, schema.transactions, schema.savingsGoals]) {
      const cfg = getTableConfig(table);
      const col = cfg.columns.find((c) => c.name === "user_id");
      assert.ok(col, `${cfg.name}.user_id missing from schema.ts`);
      assert.equal(col.notNull, false);
      const fk = cfg.foreignKeys.find((f) => f.reference().columns.some((c) => c.name === "user_id"));
      assert.ok(fk, `${cfg.name}.user_id has no foreign key in schema.ts`);
      assert.equal(getTableConfig(fk.reference().foreignTable).name, "users");
      assert.equal(fk.onDelete, "no action", "no cascade: matches the SQL default (NO ACTION)");
    }
    assert.equal(
      getTableConfig(schema.savingsContributions).columns.some((c) => c.name === "user_id"),
      false,
      "savings_contributions derives ownership from its goal",
    );

    // User / NewUser are exported (compile-time check, verified by `next build`'s typecheck).
    const draft: NewUser = { username: "x", passwordHash: "y" };
    const _row: Pick<User, "isAdmin" | "createdAt"> | undefined = undefined;
    assert.equal(draft.username, "x");
    assert.equal(_row, undefined);
  } finally {
    await client.close();
  }
});
