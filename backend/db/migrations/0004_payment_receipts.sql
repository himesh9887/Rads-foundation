CREATE TABLE "receipt_sequences" (
      "receipt_year" integer PRIMARY KEY NOT NULL,
  "current_value" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "payment_receipts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "receipt_number" varchar(40) NOT NULL,
  "donation_id" uuid NOT NULL,
  "payment_id" varchar(160) NOT NULL,
  "order_id" varchar(160),
  "donor_id" uuid,
  "amount_paise" integer NOT NULL,
  "currency" varchar(3) DEFAULT 'INR' NOT NULL,
  "payment_method" varchar(60) NOT NULL,
  "payment_status" varchar(40) NOT NULL,
  "purpose" varchar(240),
  "document_type" varchar(30) DEFAULT 'donation_receipt' NOT NULL,
  "pdf_key" text,
  "download_token" varchar(100) NOT NULL,
  "refunded_paise" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "payment_receipts_donation_id_donations_id_fk" FOREIGN KEY ("donation_id") REFERENCES "donations"("id"),
  CONSTRAINT "payment_receipts_donor_id_donors_id_fk" FOREIGN KEY ("donor_id") REFERENCES "donors"("id")
);
CREATE UNIQUE INDEX "payment_receipts_number_unique" ON "payment_receipts" USING btree ("receipt_number");
CREATE UNIQUE INDEX "payment_receipts_payment_unique" ON "payment_receipts" USING btree ("payment_id");
CREATE UNIQUE INDEX "payment_receipts_download_token_unique" ON "payment_receipts" USING btree ("download_token");
CREATE INDEX "payment_receipts_donation_idx" ON "payment_receipts" USING btree ("donation_id");
CREATE INDEX "payment_receipts_created_idx" ON "payment_receipts" USING btree ("created_at");

CREATE TABLE "payment_webhook_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "provider" varchar(40) NOT NULL,
  "event_id" varchar(160) NOT NULL,
  "event_type" varchar(120) NOT NULL,
  "payment_id" varchar(160),
  "processing_status" varchar(30) DEFAULT 'received' NOT NULL,
  "processed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX "payment_webhook_events_provider_event_unique" ON "payment_webhook_events" USING btree ("provider", "event_id");
CREATE INDEX "payment_webhook_events_payment_idx" ON "payment_webhook_events" USING btree ("payment_id");

CREATE TABLE "notification_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "receipt_id" uuid NOT NULL REFERENCES "payment_receipts"("id") ON DELETE cascade,
  "channel" varchar(20) NOT NULL,
  "recipient" varchar(254) NOT NULL,
  "delivery_status" varchar(30) NOT NULL,
  "provider_message_id" varchar(160),
  "error_message" text,
  "retry_count" integer DEFAULT 0 NOT NULL,
  "sent_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "notification_logs_receipt_idx" ON "notification_logs" USING btree ("receipt_id");
