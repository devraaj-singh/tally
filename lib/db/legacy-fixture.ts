import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/**
 * TEST HELPER. Builds a pre-multi-user on-disk database at `dir` (migrations 0000 and
 * 0001 only, sample rows with no owner), the way an already-seeded `.pglite` looks
 * before 0002_users.sql, then closes it. Open the result with createLocalDb().
 */
export async function createLegacyDb(dir: string) {
  const client = new PGlite(dir);
  for (const f of ["0000_init.sql", "0001_savings.sql"]) {
    await client.exec(readFileSync(new URL(`../../drizzle/${f}`, import.meta.url), "utf8"));
  }
  await client.exec(`
    INSERT INTO categories (id, name) VALUES
      ('11111111-1111-4111-8111-111111111111', 'Groceries'),
      ('22222222-2222-4222-8222-222222222222', 'Uncategorized');
    INSERT INTO transactions (amount_cents, category_id, date) VALUES
      (1250, '11111111-1111-4111-8111-111111111111', '2026-11-03'),
      (999, '11111111-1111-4111-8111-111111111111', '2026-11-04'),
      (500, '22222222-2222-4222-8222-222222222222', '2026-11-05');
    INSERT INTO savings_goals (id, name, target_cents) VALUES
      ('33333333-3333-4333-8333-333333333333', 'Trip', 100000);
    INSERT INTO savings_contributions (goal_id, amount_cents, date) VALUES
      ('33333333-3333-4333-8333-333333333333', 2500, '2026-11-06');
  `);
  await client.close();
}
