-- Multi-user accounts. Idempotent: the runner re-applies every file on every boot.
-- user_id stays NULLABLE: legacy rows are unowned until /setup claims them. The app
-- always writes and filters by user_id, so unowned rows are invisible to everyone.

CREATE TABLE IF NOT EXISTS "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "username" text NOT NULL,
  "password_hash" text NOT NULL,
  "is_admin" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- Usernames are stored trimmed + lowercased by the app.
CREATE UNIQUE INDEX IF NOT EXISTS "users_username_key" ON "users" ("username");

-- One-row marker used only by createFirstAdmin (lib/data/users.ts): the same statement
-- that inserts the first admin first inserts id = 1 here. Two simultaneous setups with
-- different usernames would both see an empty users table, but they cannot both insert
-- this primary key: the second one waits for the first to commit, then inserts nothing.
-- CHECK keeps it to a single row. It holds no data and is never read except for an
-- existence check. See createFirstAdmin for the manual recovery of a stale row.
CREATE TABLE IF NOT EXISTS "setup_lock" ("id" integer PRIMARY KEY CHECK ("id" = 1));

-- No ON DELETE action (defaults to NO ACTION): there is no user deletion in v1.
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "user_id" uuid REFERENCES "users"("id");
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "user_id" uuid REFERENCES "users"("id");
ALTER TABLE "savings_goals" ADD COLUMN IF NOT EXISTS "user_id" uuid REFERENCES "users"("id");

CREATE INDEX IF NOT EXISTS "categories_user_id_idx" ON "categories" ("user_id");
CREATE INDEX IF NOT EXISTS "transactions_user_id_idx" ON "transactions" ("user_id");
CREATE INDEX IF NOT EXISTS "transactions_user_id_date_idx" ON "transactions" ("user_id", "date");
CREATE INDEX IF NOT EXISTS "savings_goals_user_id_idx" ON "savings_goals" ("user_id");

-- One category name per user, case-insensitive. NULL user_id (legacy rows) is never
-- considered equal, so this cannot fail on existing data.
CREATE UNIQUE INDEX IF NOT EXISTS "categories_user_name_key" ON "categories" ("user_id", lower("name"));
