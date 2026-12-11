-- User profiles, user groups, and shared receipt splits.
-- Idempotent: re-applied on every local/test boot and safe to re-run on Neon.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_emoji" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "payment_handle" text;

CREATE TABLE IF NOT EXISTS "groups" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "created_by" uuid NOT NULL REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "group_members" (
  "group_id" uuid NOT NULL REFERENCES "groups"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  "role" text DEFAULT 'member' NOT NULL,
  "joined_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("group_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "group_members_user_id_idx" ON "group_members" ("user_id");

CREATE TABLE IF NOT EXISTS "shared_receipts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "group_id" uuid NOT NULL REFERENCES "groups"("id") ON DELETE CASCADE,
  "paid_by" uuid NOT NULL REFERENCES "users"("id"),
  "title" text NOT NULL,
  "tax_cents" integer DEFAULT 0 NOT NULL,
  "total_cents" integer NOT NULL,
  "receipt_date" date NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "shared_receipts_group_id_created_idx"
  ON "shared_receipts" ("group_id", "created_at");

CREATE TABLE IF NOT EXISTS "shared_receipt_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "receipt_id" uuid NOT NULL REFERENCES "shared_receipts"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "amount_cents" integer NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL
);

CREATE INDEX IF NOT EXISTS "shared_receipt_items_receipt_id_idx"
  ON "shared_receipt_items" ("receipt_id");

CREATE TABLE IF NOT EXISTS "shared_receipt_item_assignees" (
  "item_id" uuid NOT NULL REFERENCES "shared_receipt_items"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  PRIMARY KEY ("item_id", "user_id")
);

CREATE TABLE IF NOT EXISTS "shared_receipt_shares" (
  "receipt_id" uuid NOT NULL REFERENCES "shared_receipts"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  "subtotal_cents" integer NOT NULL,
  "tax_cents" integer NOT NULL,
  "total_cents" integer NOT NULL,
  "settled_at" timestamp with time zone,
  PRIMARY KEY ("receipt_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "shared_receipt_shares_user_id_idx"
  ON "shared_receipt_shares" ("user_id");
