import { and, asc, count, eq, isNull, ne, or, sql } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { categories, savingsGoals, transactions, users } from "../db/schema.ts";
import { mergeLegacyCategories } from "../db/merge-legacy-categories.ts";
import { DEMO_USER_ID } from "../constants.ts";
import { hashPassword, validatePasswordRules, verifyPasswordHash } from "../password.ts";

/** A user as exposed to the rest of the app. Never includes the password hash. */
export type PublicUser = {
  id: string;
  username: string;
  email: string | null;
  isAdmin: boolean;
  displayName: string | null;
  avatarEmoji: string | null;
  paymentHandle: string | null;
  currency: string;
  theme: string;
  createdAt: Date;
};

const publicColumns = {
  id: users.id,
  username: users.username,
  email: users.email,
  isAdmin: users.isAdmin,
  displayName: users.displayName,
  avatarEmoji: users.avatarEmoji,
  paymentHandle: users.paymentHandle,
  currency: users.currency,
  theme: users.theme,
  createdAt: users.createdAt,
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SUPPORTED_CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "JPY", "SGD", "MYR"] as const;
export const SUPPORTED_THEMES = ["system", "light", "dark"] as const;

const USERNAME_TAKEN = "That username is already taken.";
const EMAIL_TAKEN = "An account with that email already exists.";
const SETUP_DONE = "Setup has already been completed.";

/** Usernames are stored trimmed and lowercased. */
export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function normalizeEmail(input: string): string {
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

export function validateEmail(email: string): string | null {
  const e = normalizeEmail(email);
  if (e.length > 254 || !EMAIL_RE.test(e)) {
    return "Enter a valid email address.";
  }
  return null;
}

function usernameFromEmail(email: string): string {
  const local = email.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "");
  const base = local.length >= 3 ? local.slice(0, 24) : `user${local}`.padEnd(4, "0");
  return base;
}

export async function createUser(data: {
  username: string;
  password: string;
  email?: string | null;
  displayName?: string | null;
  isAdmin?: boolean;
}): Promise<{ user: PublicUser } | { error: string }> {
  const username = normalizeUsername(data.username);
  const usernameError = validateUsername(username);
  if (usernameError) return { error: usernameError };
  const email = data.email ? normalizeEmail(data.email) : null;
  if (email) {
    const emailError = validateEmail(email);
    if (emailError) return { error: emailError };
  }
  const passwordError = validatePasswordRules(data.password);
  if (passwordError) return { error: passwordError };

  const passwordHash = await hashPassword(data.password);
  const db = await getDb();
  if (email) {
    const [existingEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existingEmail) return { error: EMAIL_TAKEN };
  }
  const [row] = await db
    .insert(users)
    .values({
      username,
      email,
      displayName: data.displayName?.trim() || null,
      passwordHash,
      isAdmin: data.isAdmin ?? false,
    })
    .onConflictDoNothing({ target: users.username })
    .returning(publicColumns);
  if (!row) return { error: USERNAME_TAKEN };
  return { user: row };
}

/** Public sign-up with name, email, and password. Automatically assigns a unique username. */
export async function registerUser(data: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: PublicUser } | { error: string }> {
  const name = data.name.trim();
  if (!name) return { error: "Please enter your name." };
  if (name.length > 60) return { error: "Name must be 60 characters or fewer." };

  const email = normalizeEmail(data.email);
  const emailError = validateEmail(email);
  if (emailError) return { error: emailError };

  const passwordError = validatePasswordRules(data.password);
  if (passwordError) return { error: passwordError };

  const db = await getDb();
  const [existingEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existingEmail) return { error: EMAIL_TAKEN };

  const passwordHash = await hashPassword(data.password);
  const base = usernameFromEmail(email);
  const isFirstReal = (await countRealUsers()) === 0;

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate =
      attempt === 0 ? base : `${base.slice(0, 24)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const [row] = await db
      .insert(users)
      .values({
        username: candidate,
        email,
        displayName: name,
        passwordHash,
        isAdmin: isFirstReal,
      })
      .onConflictDoNothing()
      .returning(publicColumns);
    if (row) return { user: row };
    // Check if email collided concurrently
    const [racedEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (racedEmail) return { error: EMAIL_TAKEN };
  }
  return { error: "Could not create your account. Please try again." };
}

/**
 * Checks an email or username + password. Returns null on any failure and never reveals which
 * part failed; when the user does not exist it still does a full scrypt derivation so
 * response time does not leak valid accounts. The demo user can never authenticate.
 */
export async function authenticate(identifier: string, password: string): Promise<PublicUser | null> {
  const normalized = identifier.trim().toLowerCase();
  let row: (PublicUser & { passwordHash: string }) | undefined;
  if (EMAIL_RE.test(normalized) || USERNAME_RE.test(normalized)) {
    const db = await getDb();
    [row] = await db
      .select({ ...publicColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(or(eq(users.email, normalized), eq(users.username, normalized)))
      .limit(1);
  }
  const ok = await verifyPasswordHash(password, row?.passwordHash);
  if (!row || !ok || row.id === DEMO_USER_ID) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    isAdmin: row.isAdmin,
    displayName: row.displayName,
    avatarEmoji: row.avatarEmoji,
    paymentHandle: row.paymentHandle,
    currency: row.currency,
    theme: row.theme,
    createdAt: row.createdAt,
  };
}

export async function getUserById(id: string): Promise<PublicUser | undefined> {
  if (!UUID_RE.test(id)) return undefined;
  const db = await getDb();
  const [row] = await db.select(publicColumns).from(users).where(eq(users.id, id)).limit(1);
  return row;
}

export async function getUserByUsername(username: string): Promise<PublicUser | undefined> {
  const normalized = normalizeUsername(username);
  if (!USERNAME_RE.test(normalized)) return undefined;
  const db = await getDb();
  const [row] = await db
    .select(publicColumns)
    .from(users)
    .where(eq(users.username, normalized))
    .limit(1);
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

export async function updateProfile(
  userId: string,
  data: {
    displayName?: string | null;
    avatarEmoji?: string | null;
    paymentHandle?: string | null;
    email?: string | null;
    currency?: string;
    theme?: string;
  },
): Promise<{ user: PublicUser } | { error: string }> {
  if (!UUID_RE.test(userId)) return { error: "Invalid user" };

  const displayName = data.displayName === undefined ? undefined : data.displayName?.trim() || null;
  const avatarEmoji = data.avatarEmoji === undefined ? undefined : data.avatarEmoji?.trim() || null;
  const paymentHandle =
    data.paymentHandle === undefined ? undefined : data.paymentHandle?.trim() || null;
  const email = data.email === undefined ? undefined : data.email?.trim().toLowerCase() || null;

  if (displayName && displayName.length > 60) {
    return { error: "Display name must be 60 characters or fewer." };
  }
  if (avatarEmoji && avatarEmoji.length > 16) {
    return { error: "Avatar emoji must be 16 characters or fewer." };
  }
  if (paymentHandle && paymentHandle.length > 60) {
    return { error: "Payment handle must be 60 characters or fewer." };
  }
  if (email) {
    const emailError = validateEmail(email);
    if (emailError) return { error: emailError };
  }
  if (
    data.currency !== undefined &&
    !(SUPPORTED_CURRENCIES as readonly string[]).includes(data.currency)
  ) {
    return { error: "Unsupported currency." };
  }
  if (data.theme !== undefined && !(SUPPORTED_THEMES as readonly string[]).includes(data.theme)) {
    return { error: "Unsupported theme." };
  }

  const patch: Partial<typeof users.$inferInsert> = {};
  if (displayName !== undefined) patch.displayName = displayName;
  if (avatarEmoji !== undefined) patch.avatarEmoji = avatarEmoji;
  if (paymentHandle !== undefined) patch.paymentHandle = paymentHandle;
  if (email !== undefined) patch.email = email;
  if (data.currency !== undefined) patch.currency = data.currency;
  if (data.theme !== undefined) patch.theme = data.theme;

  const db = await getDb();
  if (email) {
    const [conflict] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), ne(users.id, userId)))
      .limit(1);
    if (conflict) return { error: EMAIL_TAKEN };
  }

  if (Object.keys(patch).length === 0) {
    const existing = await getUserById(userId);
    if (!existing) return { error: "User not found" };
    return { user: existing };
  }

  const [row] = await db
    .update(users)
    .set(patch)
    .where(eq(users.id, userId))
    .returning(publicColumns);
  if (!row) return { error: "User not found" };
  return { user: row };
}
