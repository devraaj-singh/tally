import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import { DEMO_MODE, DEMO_USER_ID } from "../constants.ts";
import { mergeLegacyCategories } from "./merge-legacy-categories.ts";
import { categories } from "./schema.ts";
import { seedDemo } from "./seed-demo.ts";

/**
 * Create (or open) the on-disk PGlite DB and apply the schema. In DEMO_MODE only:
 * ensure the demo user exists, hand it any unowned rows (upgrades an already-seeded
 * `.pglite`), and seed sample data if the demo user has none. With DEMO_MODE off
 * (e.g. TALLY_FORCE_AUTH=1) the DB behaves like production: no demo user, no seed,
 * and legacy rows stay unowned until /setup claims them.
 *
 * WARNING for testing /setup: a demo-mode boot hands ALL user_id IS NULL rows in the
 * local database to the demo user, permanently. So to exercise the setup/claim path
 * (lib/data/users.ts claimLegacyRows) against an old, already-seeded `.pglite`, boot it
 * with TALLY_FORCE_AUTH=1 FIRST (the rows stay unowned), and work on a COPY of the
 * directory so the original is still there to retry. Booting it once without
 * TALLY_FORCE_AUTH is enough to make those rows the demo user's, after which /setup
 * has nothing left to claim.
 */
export async function createLocalDb(dataDir = path.join(process.cwd(), ".pglite")) {
  const client = new PGlite(dataDir);
  try {
    // Apply every migration in filename order (all idempotent via IF NOT EXISTS).
    const dir = path.join(process.cwd(), "drizzle");
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      await client.exec(readFileSync(path.join(dir, f), "utf8"));
    }
    const db = drizzle(client);
    if (DEMO_MODE) {
      // Raw SQL on purpose: lib/data/users.ts imports lib/db/index.ts, which lazily
      // imports this file, so importing it here would be circular.
      //
      // ON CONFLICT (id), not a bare ON CONFLICT: a bare one would also swallow a clash
      // on the username index, leaving no demo user and a confusing foreign-key error
      // later. With the target, a different user already named "demo" raises instead.
      try {
        await client.query(
          `INSERT INTO users (id, username, password_hash, is_admin)
           VALUES ($1, 'demo', '!', false) ON CONFLICT (id) DO NOTHING`,
          [DEMO_USER_ID],
        );
      } catch (cause) {
        throw demoUserError(cause);
      }
      const demo = await client.query<{ username: string }>(`SELECT username FROM users WHERE id = $1`, [
        DEMO_USER_ID,
      ]);
      if (demo.rows[0]?.username !== "demo") throw demoUserError();

      // Legacy categories that differ only by case would violate the per-user unique
      // name index when handed over, so merge them first (shared with /setup's claim).
      await mergeLegacyCategories(db, DEMO_USER_ID);
      for (const table of ["categories", "transactions", "savings_goals"]) {
        await client.query(`UPDATE ${table} SET user_id = $1 WHERE user_id IS NULL`, [DEMO_USER_ID]);
      }
      const existing = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.userId, DEMO_USER_ID))
        .limit(1);
      if (existing.length === 0) await seedDemo(db);
    }
    return db;
  } catch (err) {
    // Release the database before surfacing the error (the dev server exits anyway; this
    // keeps tests and tooling from holding the data directory open).
    await client.close().catch(() => {});
    throw err;
  }
}

function demoUserError(cause?: unknown) {
  return new Error(
    "Could not set up the demo user: another user already holds the username \"demo\" (or the " +
      "demo user's id). Rename or remove that user, or start with TALLY_FORCE_AUTH=1 to use " +
      "this database as a normal login-protected one.",
    cause === undefined ? undefined : { cause },
  );
}
