ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "purpose" varchar(200);
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "location" varchar(200);
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "raised_paise" integer DEFAULT 0 NOT NULL;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "cover_image_url" text;

CREATE TABLE IF NOT EXISTS "expenses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "title" varchar(200) NOT NULL,
  "category" varchar(100) DEFAULT 'General' NOT NULL,
  "amount_paise" integer NOT NULL,
  "expense_date" varchar(20) NOT NULL,
  "paid_to" varchar(160),
  "payment_mode" varchar(40) DEFAULT 'cash' NOT NULL,
  "bill_number" varchar(80),
  "description" text,
  "receipt_url" text,
  "status" "publication_status" DEFAULT 'published' NOT NULL,
  "created_by" uuid REFERENCES "admin_users"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "expenses_status_date_idx" ON "expenses" USING btree ("status", "expense_date");
CREATE INDEX IF NOT EXISTS "expenses_category_idx" ON "expenses" USING btree ("category");
