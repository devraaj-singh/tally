-- Unique 5-digit join code for groups so users can join with a short numeric code.
-- Idempotent: safe to re-run on local/test PGlite and Neon.

ALTER TABLE "groups" ADD COLUMN IF NOT EXISTS "join_code" text;

-- Backfill any existing groups with a 5-digit numeric code before adding the unique index.
UPDATE "groups"
SET "join_code" = lpad((10000 + (abs(hashtext("id"::text)) % 90000))::text, 5, '0')
WHERE "join_code" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "groups_join_code_key" ON "groups" ("join_code");
