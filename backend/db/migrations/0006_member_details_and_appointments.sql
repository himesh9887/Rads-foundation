ALTER TABLE "id_cards" ADD COLUMN IF NOT EXISTS "member_type" varchar(40) DEFAULT 'Volunteer' NOT NULL;
ALTER TABLE "id_cards" ADD COLUMN IF NOT EXISTS "experience_years" varchar(40);
ALTER TABLE "id_cards" ADD COLUMN IF NOT EXISTS "work_details" text;
ALTER TABLE "id_cards" ADD COLUMN IF NOT EXISTS "joining_date" varchar(20);

CREATE TABLE IF NOT EXISTS "appointment_sequences" (
  "seq_year" integer PRIMARY KEY NOT NULL,
  "current_value" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "appointments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reference_number" varchar(40) NOT NULL,
  "request_type" varchar(24) DEFAULT 'appointment' NOT NULL,
  "purpose" varchar(120) DEFAULT 'General Meeting' NOT NULL,
  "full_name" varchar(160) NOT NULL,
  "phone" varchar(30) NOT NULL,
  "email" varchar(254),
  "address" text,
  "preferred_date" varchar(20),
  "preferred_time" varchar(40),
  "subject" varchar(200) NOT NULL,
  "message" text NOT NULL,
  "status" varchar(24) DEFAULT 'pending' NOT NULL,
  "admin_notes" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "appointments_reference_number_unique" ON "appointments" USING btree ("reference_number");
CREATE INDEX IF NOT EXISTS "appointments_status_created_idx" ON "appointments" USING btree ("status", "created_at");
