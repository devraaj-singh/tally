import { and, asc, count, eq, isNull, ne, sql } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { categories, savingsGoals, transactions, users } from "../db/schema.ts";
import { mergeLegacyCategories } from "../db/merge-legacy-categories.ts";
import { DEMO_USER_ID } from "../constants.ts";
import { hashPassword, validatePasswordRules, verifyPasswordHash } from "../password.ts";

/** A user as exposed to the rest of the app. Never includes the password hash. */
export type PublicUser = { id: string; username: string; isAdmin: boolean; createdAt: Date };

const publicColumns = {
  id: users.id,
  username: users.username,
  isAdmin: users.isAdmin,
  createdAt: users.createdAt,
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

const USERNAME_TAKEN = "That username is already taken.";
const SETUP_DONE = "Setup has already been completed.";

/** Usernames are stored trimmed and lowercased. */
export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

/** Returns an error message, or null if the (normalized) username is acceptable. */
export function validateUsername(username: string): string | null {
  const u = normalizeUsername(username);
  if (!USERNAME_RE.test(u)) {
    return "Username must be 3-32 characters: letters, numbers, dot, dash or underscore.";
  }
  return null;
}

export async function createUser(data: {
  username: string;
  password: string;
  isAdmin?: boolean;
}): Promise<{ user: PublicUser } | { error: string }> {
  const username = normalizeUsername(data.username);
  const usernameError = validateUsername(username);
  if (usernameError) return { error: usernameError };
  const passwordError = validatePasswordRules(data.password);
  if (passwordError) return { error: passwordError };

  const passwordHash = await hashPassword(data.password);
  const db = await getDb();
  // ON CONFLICT DO NOTHING (rather than catching error code 23505) keeps this
  // race-free and independent of how each driver wraps Postgres errors.
  const [row] = await db
    .insert(users)
    .values({ username, passwordHash, isAdmin: data.isAdmin ?? false })
    .onConflictDoNothing({ target: users.username })
    .returning(publicColumns);
  if (!row) return { error: USERNAME_TAKEN };
  return { user: row };
}

/**
 * Checks a username + password. Returns null on any failure and never reveals which
 * part failed; when the user does not exist it still does a full scrypt derivation so
 * response time does not leak valid usernames. The demo user can never authenticate.
 */
export async function authenticate(username: string, password: string): Promise<PublicUser | null> {
  const normalized = normalizeUsername(username);
  let row: (PublicUser & { passwordHash: string }) | undefined;
  if (USERNAME_RE.test(normalized)) {
    const db = await getDb();
    [row] = await db
      .select({ ...publicColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.username, normalized))
      .limit(1);
  }
  const ok = await verifyPasswordHash(password, row?.passwordHash);
  if (!row || !ok || row.id === DEMO_USER_ID) return null;
  return { id: row.id, username: row.username, isAdmin: row.isAdmin, createdAt: row.createdAt };
}

export async function getUserById(id: string): Promise<PublicUser | undefined> {
  if (!UUID_RE.test(id)) return undefined;
  const db = await getDb();
  const [row] = await db.select(publicColumns).from(users).where(eq(users.id, id)).limit(1);
  return row;
}

/** Real users, oldest first. The demo user is excluded. */
export async function listUsers(): Promise<PublicUser[]> {
  const db = await getDb();
  return db
    .select(publicColumns)
    .from(users)
    .where(ne(users.id, DEMO_USER_ID))
    .orderBy(asc(users.createdAt), asc(users.username));
}

export async function countRealUsers(): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ n: count() }).from(users).where(ne(users.id, DEMO_USER_ID));
  return Number(row?.n ?? 0);
}

/** Rows of a raw `db.execute` result, whichever driver (Neon: `{ rows }`, others: array). */
function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  const rows = (result as { rows?: unknown } | null)?.rows;
  return Array.isArray(rows) ? (rows as T[]) : [];
}

/**
 * One-time setup: creates the admin only if setup has never been done and no real user
 * exists. ONE statement, so it is atomic on Neon HTTP (no interactive transactions):
 *
 *   WITH lock AS (INSERT INTO setup_lock (id) SELECT 1 WHERE <setup is open>
 *                 ON CONFLICT DO NOTHING RETURNING id)
 *   INSERT INTO users ... SELECT ... FROM lock WHERE NOT EXISTS (real users) ...
 *
 * Why a lock row: under READ COMMITTED two simultaneous calls with DIFFERENT usernames
 * can both see an empty users table (the username unique index only serializes the same
 * name), so "INSERT ... WHERE NOT EXISTS" alone could create two admins. Both calls also
 * try to insert setup_lock id = 1; the second blocks on that primary key until the first
 * commits, then finds the conflict, `lock` returns no row, and it inserts no user. The
 * lock row and the user commit or roll back together because they are one statement.
 *
 * The insert into `lock` repeats the "setup is open" test (no real user, and the chosen
 * username is not already taken). A data-modifying CTE always runs, whether or not the
 * main query uses its rows, so without that test a call that then inserts no user (the
 * reserved username "demo", say) would still commit the lock and close setup forever.
 *
 * MANUAL RECOVERY: the lock row is permanent by design ("setup happened once, never
 * again"). If the only real user is ever removed by hand (v1 has no user deletion) or the
 * lock is somehow left with no user (only possible if another writer inserted the same
 * username between this statement's snapshot and its insert), setup stays closed and
 * /setup will answer "Setup has already been completed." Re-open it with
 *   DELETE FROM setup_lock;
 * (with no real user present). That is deliberate: reopening /setup must be a conscious
 * act by someone with database access, not something the app does by itself.
 *
 * Setup is also gated by APP_PASSWORD (the caller's job).
 */
export async function createFirstAdmin(data: {
  username: string;
  password: string;
}): Promise<{ user: PublicUser } | { error: string }> {
  const username = normalizeUsername(data.username);
  const usernameError = validateUsername(username);
  if (usernameError) return { error: usernameError };
  const passwordError = validatePasswordRules(data.password);
  if (passwordError) return { error: passwordError };

  const passwordHash = await hashPassword(data.password);
  const db = await getDb();
  const result = await db.execute(sql`
    WITH lock AS (
      INSERT INTO setup_lock (id)
      SELECT 1
      WHERE NOT EXISTS (
        SELECT 1 FROM users WHERE id <> ${DEMO_USER_ID}::uuid OR username = ${username}::text
      )
      ON CONFLICT DO NOTHING
      RETURNING id
    )
    INSERT INTO users (username, password_hash, is_admin)
    SELECT ${username}::text, ${passwordHash}::text, true
    FROM lock
    WHERE NOT EXISTS (SELECT 1 FROM users WHERE id <> ${DEMO_USER_ID}::uuid)
    ON CONFLICT (username) DO NOTHING
    RETURNING id
  `);
  const rows = rowsOf<{ id: string }>(result);

  if (rows.length === 0) {
    // Nothing inserted: setup was already done (a real user exists, or the lock row is
    // taken, e.g. we lost a race), or the username is reserved/taken (e.g. "demo")
    // while setup is still open.
    const done =
      (await countRealUsers()) > 0 ||
      rowsOf(await db.execute(sql`SELECT 1 AS held FROM setup_lock LIMIT 1`)).length > 0;
    return { error: done ? SETUP_DONE : USERNAME_TAKEN };
  }
  const user = await getUserById(rows[0].id);
  if (!user) return { error: "Could not create the account. Try again." };
  return { user };
}

/**
 * Gives every unowned (user_id IS NULL) row to `userId`. Sequential, idempotent
 * statements: Neon HTTP has no interactive transactions, and re-running only picks up
 * whatever is still unowned. Returns how many rows were claimed in each table.
 *
 * Legacy categories can collide on categories_user_name_key (UNIQUE (user_id,
 * lower(name))): 'Food' and 'food', or two 'Uncategorized' rows left by the old
 * check-then-insert. Handing them all to one user would fail, so duplicates are merged
 * first (mergeLegacyCategories), then the three UPDATEs run. If anything stops partway,
 * calling this again finishes the job.
 */
export async function claimLegacyRows(
  userId: string,
): Promise<{ categories: number; transactions: number; savingsGoals: number }> {
  if (!UUID_RE.test(userId)) throw new Error("claimLegacyRows: userId must be a UUID");
  const db = await getDb();
  await mergeLegacyCategories(db, userId);
  const claimed = await db
    .update(categories)
    .set({ userId })
    .where(isNull(categories.userId))
    .returning({ id: categories.id });
  const claimedTx = await db
    .update(transactions)
    .set({ userId })
    .where(isNull(transactions.userId))
    .returning({ id: transactions.id });
  const claimedGoals = await db
    .update(savingsGoals)
    .set({ userId })
    .where(isNull(savingsGoals.userId))
    .returning({ id: savingsGoals.id });
  return {
    categories: claimed.length,
    transactions: claimedTx.length,
    savingsGoals: claimedGoals.length,
  };
}

/** Verifies the current password, validates the new one, then rewrites the hash. */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: true } | { error: string }> {
  const db = await getDb();
  let storedHash: string | undefined;
  if (UUID_RE.test(userId)) {
    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(and(eq(users.id, userId), ne(users.id, DEMO_USER_ID)))
      .limit(1);
    storedHash = row?.passwordHash;
  }
  // Unknown user / demo user / bad id all take the same equal-work "wrong password" path.
  if (!(await verifyPasswordHash(currentPassword, storedHash))) {
    return { error: "Current password is incorrect." };
  }
  const passwordError = validatePasswordRules(newPassword);
  if (passwordError) return { error: passwordError };

  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
  return { ok: true };
}
