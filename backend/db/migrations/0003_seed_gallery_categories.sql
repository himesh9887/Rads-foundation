INSERT INTO "gallery_categories" ("name", "slug") VALUES
  ('Education', 'education'),
  ('Healthcare', 'healthcare'),
  ('Women Empowerment', 'women-empowerment'),
  ('Food Relief', 'food-relief'),
  ('Rural Development', 'rural-development'),
  ('Events', 'events'),
  ('Community Activities', 'community-activities'),
  ('Other', 'other')
ON CONFLICT ("slug") DO NOTHING;
