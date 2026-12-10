import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

/**
 * Anything with a drizzle-style `execute(sql)`: the Neon HTTP db, the PGlite db, or
 * `getDb()`'s union of them. Kept structural so this file imports nothing from
 * lib/db/index.ts or lib/db/local.ts (local.ts uses it, and lib/data/users.ts goes
 * through index.ts which lazily imports local.ts, so a real import would be circular).
 */
export type SqlExecutor = { execute(query: SQL): PromiseLike<unknown> };

/** Number of rows a RETURNING statement produced, for both the Neon and PGlite result shapes. */
function rowCount(result: unknown): number {
  if (Array.isArray(result)) return result.length;
  const rows = (result as { rows?: unknown } | null)?.rows;
  return Array.isArray(rows) ? rows.length : 0;
}

/**
 * The loser -> survivor mapping, as CTEs shared by both statements below.
 *
 * Legacy (user_id IS NULL) categories are grouped by lower(btrim(name)). Per group the
 * survivor is the target user's own category with that normalized name if they have
 * one (oldest first), otherwise the oldest legacy one (created_at, then id). Every
 * other legacy category in the group is a loser. The grouping key is coarser than the
 * unique index (user_id, lower(name)), so after the merge no two rows can collide.
 */
function mappingCtes(userId: string): SQL {
  return sql`
    legacy AS (
      SELECT id, lower(btrim(name)) AS key, created_at
      FROM categories
      WHERE user_id IS NULL
    ),
    mapping AS (
      SELECT l.id AS loser_id,
             COALESCE(
               (SELECT c.id FROM categories c
                 WHERE c.user_id = ${userId}::uuid AND lower(btrim(c.name)) = l.key
                 ORDER BY c.created_at, c.id
                 LIMIT 1),
               first_value(l.id) OVER (PARTITION BY l.key ORDER BY l.created_at, l.id)
             ) AS survivor_id
      FROM legacy l
    )`;
}

/**
 * Merges duplicate unowned categories so they can all be handed to `userId` without
 * violating categories_user_name_key (UNIQUE (user_id, lower(name))). Call it right
 * before giving NULL-owned rows to a user: lib/data/users.ts claimLegacyRows (/setup)
 * and the DEMO_MODE backfill in lib/db/local.ts.
 *
 * Two sequential statements, no transaction (Neon HTTP has none):
 *   1. repoint transactions that use a losing category at the survivor;
 *   2. delete the losing categories (FK is ON DELETE RESTRICT, which is fine once
 *      nothing references them).
 * Each statement recomputes the mapping from the current rows, and the mapping does not
 * change between them, so the whole thing is idempotent and safe to re-run after a
 * crash at any point: re-running repoints nothing new and deletes what is left. Once the
 * duplicates are gone it matches no rows.
 *
 * Only unowned and the target user's own transactions are repointed, so another user's
 * rows are never touched. (A loser that somehow still had a foreign-owned transaction
 * would make the DELETE fail on the FK, loudly, rather than leak data across users.)
 * Residual window: a transaction inserted for a loser category by something else between
 * statement 1 and statement 2 also fails the DELETE; re-running fixes it.
 *
 * Returns how many duplicate categories were removed.
 */
export async function mergeLegacyCategories(
  db: SqlExecutor,
  userId: string,
): Promise<{ merged: number }> {
  await db.execute(sql`
    WITH ${mappingCtes(userId)}
    UPDATE transactions t
    SET category_id = m.survivor_id
    FROM mapping m
    WHERE t.category_id = m.loser_id
      AND m.loser_id <> m.survivor_id
      AND (t.user_id IS NULL OR t.user_id = ${userId}::uuid)
  `);
  const deleted = await db.execute(sql`
    WITH ${mappingCtes(userId)}
    DELETE FROM categories c
    USING mapping m
    WHERE c.id = m.loser_id AND m.loser_id <> m.survivor_id
    RETURNING c.id
  `);
  return { merged: rowCount(deleted) };
}
