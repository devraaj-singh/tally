-- Email auth, user currency & theme preferences, category monthly budgets,
-- receipt tips/fees/discounts/image attachments, and recurring transactions.
-- Idempotent: safe to re-apply on local/test boot and Neon.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "currency" text DEFAULT 'USD' NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "theme" text DEFAULT 'system' NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users" ("email");

ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "monthly_budget_cents" integer;

ALTER TABLE "shared_receipts" ADD COLUMN IF NOT EXISTS "tip_cents" integer DEFAULT 0 NOT NULL;
ALTER TABLE "shared_receipts" ADD COLUMN IF NOT EXISTS "fee_cents" integer DEFAULT 0 NOT NULL;
ALTER TABLE "shared_receipts" ADD COLUMN IF NOT EXISTS "discount_cents" integer DEFAULT 0 NOT NULL;
ALTER TABLE "shared_receipts" ADD COLUMN IF NOT EXISTS "image_data_url" text;

CREATE TABLE IF NOT EXISTS "recurring_transactions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  "amount_cents" integer NOT NULL,
  "category_id" uuid NOT NULL REFERENCES "categories"("id") ON DELETE RESTRICT,
  "note" text,
  "day_of_month" integer DEFAULT 1 NOT NULL,
  "last_logged_month" text,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "recurring_transactions_user_id_idx"
  ON "recurring_transactions" ("user_id");
