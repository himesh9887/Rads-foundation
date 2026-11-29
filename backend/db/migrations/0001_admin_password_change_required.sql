-- Safe to run against a database where the column was added manually but the
-- Drizzle migration ledger was not updated.  No existing data is changed.
ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "password_change_required" boolean DEFAULT false NOT NULL;
