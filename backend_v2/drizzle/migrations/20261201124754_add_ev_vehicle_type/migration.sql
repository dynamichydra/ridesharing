INSERT INTO "vehicle_types" (
  "name", "slug", "capacity", "sort_order", "is_active",
  "base_rate_minor", "per_km_rate_minor", "per_min_rate_minor", "min_fare_minor"
) VALUES ('EV', 'ev', 4, 5, true, 5000, 1400, 100, 8000)
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "vehicle_models" ("vehicle_type_id", "brand", "name", "slug", "sort_order", "is_active")
SELECT "id", 'Tata', 'Nexon EV', 'tata-nexon-ev', 12, true
FROM "vehicle_types"
WHERE "slug" = 'ev'
ON CONFLICT DO NOTHING;
