CREATE TABLE IF NOT EXISTS "id_card_sequences" (
  "card_year" integer PRIMARY KEY NOT NULL,
  "current_value" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "id_cards" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "card_number" varchar(40) NOT NULL,
  "full_name" varchar(160) NOT NULL,
  "phone" varchar(30) NOT NULL,
  "address" text NOT NULL,
  "designation" varchar(120) DEFAULT 'Member' NOT NULL,
  "blood_group" varchar(16),
  "media_id" uuid REFERENCES "media_assets"("id") ON DELETE set null,
  "photo_url" text,
  "issue_date" varchar(20) NOT NULL,
  "valid_until" varchar(20),
  "status" "publication_status" DEFAULT 'draft' NOT NULL,
  "created_by" uuid REFERENCES "admin_users"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "id_cards_card_number_unique" ON "id_cards" USING btree ("card_number");
CREATE INDEX IF NOT EXISTS "id_cards_status_created_idx" ON "id_cards" USING btree ("status", "created_at");
