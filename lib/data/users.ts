import { and, asc, count, eq, isNull, ne, sql } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { categories, savingsGoals, transactions, users } from "../db/schema.ts";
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

/**
 * One-time setup: creates the admin only if no real user exists yet. The check and
 * the insert are ONE statement (INSERT ... SELECT ... WHERE NOT EXISTS), so there is
 * no check-then-insert gap in application code, and a second call after setup is
 * refused. Honest limit: under READ COMMITTED, two truly simultaneous statements with
 * DIFFERENT usernames could both see an empty table; the username unique index only
 * stops same-username races. Setup is gated by APP_PASSWORD (caller's job), which is
 * what keeps that window closed in practice.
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
  const result = (await db.execute(sql`
    INSERT INTO users (username, password_hash, is_admin)
    SELECT ${username}::text, ${passwordHash}::text, true
    WHERE NOT EXISTS (SELECT 1 FROM users WHERE id <> ${DEMO_USER_ID}::uuid)
    ON CONFLICT (username) DO NOTHING
    RETURNING id
  `)) as unknown as { rows?: { id: string }[] } | { id: string }[];
  const rows = Array.isArray(result) ? result : (result.rows ?? []);

  if (rows.length === 0) {
    // Nothing inserted: either a real user already exists, or the only conflict was
    // a reserved/taken username (e.g. "demo") while setup is still open.
    return { error: (await countRealUsers()) > 0 ? SETUP_DONE : USERNAME_TAKEN };
  }
  const user = await getUserById(rows[0].id);
  if (!user) return { error: "Could not create the account. Try again." };
  return { user };
}

/**
 * Gives every unowned (user_id IS NULL) row to `userId`. Three sequential, idempotent
 * UPDATEs: Neon HTTP has no interactive transactions, and re-running only picks up
 * whatever is still unowned. Returns how many rows were claimed in each table.
 */
export async function claimLegacyRows(
  userId: string,
): Promise<{ categories: number; transactions: number; savingsGoals: number }> {
  if (!UUID_RE.test(userId)) throw new Error("claimLegacyRows: userId must be a UUID");
  const db = await getDb();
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
