import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import { DEMO_MODE, DEMO_USER_ID } from "../constants.ts";
import { categories } from "./schema.ts";
import { seedDemo } from "./seed-demo.ts";

/**
 * Create (or open) the on-disk PGlite DB and apply the schema. In DEMO_MODE only:
 * ensure the demo user exists, hand it any unowned rows (upgrades an already-seeded
 * `.pglite`), and seed sample data if the demo user has none. With DEMO_MODE off
 * (e.g. TALLY_FORCE_AUTH=1) the DB behaves like production: no demo user, no seed,
 * and legacy rows stay unowned until /setup claims them.
 */
export async function createLocalDb(dataDir = path.join(process.cwd(), ".pglite")) {
  const client = new PGlite(dataDir);
  // Apply every migration in filename order (all idempotent via IF NOT EXISTS).
  const dir = path.join(process.cwd(), "drizzle");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await client.exec(readFileSync(path.join(dir, f), "utf8"));
  }
  const db = drizzle(client);
  if (DEMO_MODE) {
    // Raw SQL on purpose: lib/data/users.ts imports lib/db/index.ts, which lazily
    // imports this file, so importing it here would be circular.
    await client.query(
      `INSERT INTO users (id, username, password_hash, is_admin)
       VALUES ($1, 'demo', '!', false) ON CONFLICT DO NOTHING`,
      [DEMO_USER_ID],
    );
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
}
