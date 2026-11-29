ALTER TABLE "gallery_items" ADD COLUMN IF NOT EXISTS "placements" jsonb DEFAULT '[]'::jsonb NOT NULL;
