# Tally — Multi-user accounts (design + task plan)

**Date:** 2026-11-30. **Status:** user said "yes let's do it" after being offered a questions-first conversation, so every choice below is the builder's call, not something the user picked. They are listed so they can be reversed.

## Intent
Devraaj wants more than one person to sign in to the deployed Tally. Today there is one shared password (`APP_PASSWORD`) and no concept of a user: `categories`, `transactions` and `savings_goals` have no owner, and the session cookie only says "logged in".

## Calls made (reversible)
- **Private data.** Each user sees only their own transactions, categories, savings. (Not a shared household budget.)
- **Invite-only.** No public sign-up. The site is on a public URL and sits on the owner's free Neon DB, so open registration would let strangers use it. The admin creates accounts.
- **Username + password**, no email (consistent with "no email service" so far).
- **First account** is created through a one-time `/setup` page, authorized by the existing `APP_PASSWORD` env var, and claims all existing data.
- Roles: `is_admin` boolean. The first user is the admin.

## Non-goals (v1)
Open sign-up, email/OTP/password reset, deleting or disabling users (access is revoked by editing the DB or rotating `AUTH_SECRET`, which signs everyone out), login rate limiting beyond the existing fixed delay, shared budgets between users, per-request "does this user still exist" DB check (would add a round trip to every page and undo the nav-speed work).

## Anti-goals
One user ever reading or changing another user's rows. A fresh public deploy that a stranger can claim through `/setup`. Edge middleware importing `node:crypto`. Slowing navigation.

## Design

### Schema: `drizzle/0002_users.sql` (idempotent; the runner re-runs every file on every boot)
- `users(id uuid pk default gen_random_uuid(), username text not null, password_hash text not null, is_admin boolean not null default false, created_at timestamptz not null default now())` + `CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON users (username)` (usernames stored trimmed + lowercased).
- `ALTER TABLE categories|transactions|savings_goals ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users(id)` (no cascade, no user deletion in v1) + `user_id` indexes (`transactions (user_id, date)`).
- `CREATE UNIQUE INDEX IF NOT EXISTS categories_user_name_key ON categories (user_id, lower(name))` (also makes the old "check-then-insert duplicate category" race impossible; builders may switch category creation to `ON CONFLICT DO NOTHING`).
- `user_id` stays **nullable in the DB** because legacy rows exist until `/setup` claims them. The app always writes and filters by it, so unowned rows are invisible to everyone. Tightening to NOT NULL is a later migration.
- `savings_contributions` has no `user_id`; ownership is derived from its goal.
- Mirror everything in `lib/db/schema.ts`.

### Passwords: `lib/password.ts` (server only, Node runtime)
`node:crypto` scrypt with a random per-user salt, stored as a self-describing string (`scrypt$N$r$p$salt$hash`), verified with `timingSafeEqual`. Min length 8, max 128. Never imported by middleware or `lib/auth.ts`. `verifyPassword(input, hash)` must do equivalent work when the user does not exist (hash against a dummy) so login timing does not reveal valid usernames.

### Session: `lib/auth.ts` stays Web-Crypto only
Payload becomes `{ uid, exp }`. `createSessionCookieValue(userId)`; `isValidSession` stays boolean for middleware; new `getSessionUserId(cookie): Promise<string | null>` (validates signature, expiry, and that `uid` is a UUID). Old cookies have no `uid` and become invalid, so everyone signs in again once after deploy.

### Current user: `lib/current-user.ts` (server only, replaces `isAuthorized()` in `lib/auth-helpers.ts`)
`getUserId(): Promise<string | null>`: in `DEMO_MODE` returns the fixed `DEMO_USER_ID`; otherwise reads the cookie and calls `getSessionUserId`. Pages redirect to `/login` on null; actions return `{ error: "Not authorized" }`. Admin-only actions load the user row and check `is_admin` from the DB (never from the cookie).

### Data layer: every query is owner-scoped
Every function in `lib/data/{categories,transactions,logTransaction,savings}.ts` (and `resolveCategoryByName`, `ensureUncategorized`, `breakdownByCategory`, `monthlyTotalCents`) takes `userId` as its first parameter. **Every read and every write by id includes `AND user_id = $userId`**, so user A cannot update or delete user B's row by guessing an id. A transaction's category must belong to the same user. Contribution functions verify the goal's owner. `Uncategorized` becomes per-user. A `lib/data/isolation.test.ts` must prove cross-user denial for every by-id mutation and every list.

### Flows
- **`/login`**: username + password. Same generic error for unknown user and bad password. If there are no users at all, show a link to `/setup`.
- **`/setup`** (public path in middleware): only works while the users table has no non-demo user. Form: site password (`APP_PASSWORD`), new username, new password. Creates the admin with one atomic statement (`INSERT ... SELECT ... WHERE NOT EXISTS (SELECT 1 FROM users WHERE id <> DEMO_USER_ID)`), then claims all `user_id IS NULL` rows in `categories`, `transactions`, `savings_goals` with idempotent sequential `UPDATE`s (Neon HTTP has no interactive transactions), then signs in. Once a user exists the page redirects to `/login` and the action refuses.
- **Settings**: everyone can change their own password (must supply the current one). The admin also sees a Users section: list usernames, add a user (username + initial password, which the admin passes on).
- **Demo mode** (local, no login): a fixed `DEMO_USER_ID` row (non-loginable hash) owns the demo data. Seeding runs only in `DEMO_MODE`. With `TALLY_FORCE_AUTH=1` the local DB behaves like production, including `/setup`, which also exercises the claim-existing-data path against the old seeded `.pglite`.

## Tasks (sequential; one implementer at a time)
1. **A: DB + users + passwords.** `0002_users.sql`, schema.ts, `lib/password.ts`, `lib/data/users.ts` (`createUser`, `getUserByUsername`, `getUserById`, `listUsers`, `countRealUsers`, `createFirstAdmin` atomic, `claimLegacyRows`, `changePassword`), `DEMO_USER_ID` + demo-user bootstrap in `lib/db/local.ts`. Tests: password hash/verify/tamper/length limits, unique username (case-insensitive), first-admin atomicity (second call fails), claim idempotent. Test DB helper applies all migrations (it already does).
2. **B: session + current user + middleware.** `uid` in the cookie, `getSessionUserId`, `lib/current-user.ts`, `/setup` made public. Tests: forged/old/no-uid/non-UUID cookies rejected.
3. **C: owner-scoping refactor.** All data functions and all callers (pages and server actions under `app/`), demo wiring, `isolation.test.ts`, existing tests updated to pass a user id. Largest task; the security-critical one.
4. **D: UI.** New `/login`, `/setup`, Settings account + admin Users section. All actions auth-gated and validate before write; usernames `[a-z0-9._-]{3,32}`.
5. **Final:** whole-branch security review on the strongest model (tenant isolation, setup takeover, session handling, Edge-safety), one fix wave, then manual run with `TALLY_FORCE_AUTH` (setup, second user, confirm B sees none of A's data).

## Production rollout (ask the user before each step)
1. Run `0002_users.sql` against Neon with `node --env-file=<temp file> scripts/migrate.mjs`. This is additive and nullable, so the currently deployed code keeps working.
2. Push to GitHub, Vercel redeploys.
3. Open `/setup`, enter the existing `APP_PASSWORD`, create the owner account (claims the existing data).
4. Add other users from Settings.
`APP_PASSWORD` stays a required env var: it is now the setup key.
