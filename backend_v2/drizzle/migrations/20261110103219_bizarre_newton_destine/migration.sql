ALTER TABLE "promo_banner_actions" ADD COLUMN "category" varchar(32) DEFAULT 'navigation' NOT NULL;--> statement-breakpoint
ALTER TABLE "promo_banner_actions" ADD COLUMN "app_route" varchar(255);--> statement-breakpoint
ALTER TABLE "promo_banner_actions" ADD COLUMN "navigation_mode" varchar(16);--> statement-breakpoint
ALTER TABLE "promo_banner_actions" ADD COLUMN "icon_key" varchar(48) DEFAULT 'compass' NOT NULL;--> statement-breakpoint
INSERT INTO "promo_banner_actions" ("key", "label", "description", "category", "target_mode", "app_route", "navigation_mode", "icon_key", "sort_order", "is_active") VALUES
  ('apply_ride_coupon', 'Apply Ride Coupon & Search Ride', 'Opens the Ride Search page with the selected ride coupon automatically applied', 'coupon', 'ride_coupon', '/select-location', 'push', 'ticket', 1, true),
  ('apply_wallet_coupon', 'Apply Wallet Coupon & Add Money', 'Opens the Add Money page with the selected wallet top-up coupon pre-applied', 'coupon', 'wallet_coupon', '/add-funds', 'push', 'wallet', 2, true),
  ('navigate_bike_booking', 'Bike Booking', 'Opens Ride Search pre-selected for bike rides', 'navigation', 'navigation', '/select-location?vehicle=bike', 'push', 'bike', 3, true),
  ('navigate_ride_booking', 'Ride Booking', 'Opens Ride Search destination and vehicle booking flow', 'navigation', 'navigation', '/select-location', 'push', 'car', 4, true),
  ('navigate_offers', 'Offers & Coupons', 'Opens available promos and coupons from the database', 'navigation', 'navigation', '/promo-codes', 'push', 'tag', 5, true),
  ('navigate_referral', 'Refer & Earn', 'Opens the referral code and Invite Friends section', 'navigation', 'navigation', '/promo-codes?section=referral', 'push', 'gift', 6, true),
  ('navigate_wallet', 'Ryva Wallet', 'Switches to the Ryva Wallet tab', 'navigation', 'navigation', '/wallet', 'go', 'wallet', 7, true),
  ('navigate_add_funds', 'Add Money to Wallet', 'Opens the Add Money screen inside Wallet', 'navigation', 'navigation', '/add-funds', 'push', 'wallet', 8, true),
  ('navigate_saved_places', 'Saved Places', 'Opens saved Home, Work, and favorite places', 'navigation', 'navigation', '/saved-places', 'push', 'bookmark', 9, true),
  ('navigate_subscription', 'Ryva Pass & Plans', 'Opens rider subscription plans screen', 'navigation', 'navigation', '/subscription', 'push', 'credit-card', 10, true),
  ('open_url', 'Open External URL', 'Opens an external campaign or web landing page', 'external', 'external_url', NULL, NULL, 'link', 11, true),
  ('none', 'No Action (Display Only)', 'Displays the banner in the carousel without tap navigation', 'none', 'none', NULL, NULL, 'eye', 12, true)
ON CONFLICT ("key") DO UPDATE SET
  "label" = EXCLUDED."label",
  "description" = EXCLUDED."description",
  "category" = EXCLUDED."category",
  "target_mode" = EXCLUDED."target_mode",
  "app_route" = EXCLUDED."app_route",
  "navigation_mode" = EXCLUDED."navigation_mode",
  "icon_key" = EXCLUDED."icon_key",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = EXCLUDED."is_active",
  "updated_at" = NOW();--> statement-breakpoint
UPDATE "promo_banners" AS b
SET "action_type" = CASE
  WHEN EXISTS (
    SELECT 1 FROM "promos" AS p
    WHERE UPPER(p."code") = UPPER(COALESCE(b."promo_code", ''))
      AND p."applies_to" = 'wallet_topup'
  ) THEN 'apply_wallet_coupon'
  ELSE 'apply_ride_coupon'
END
WHERE b."action_type" = 'apply_promo_code';--> statement-breakpoint
UPDATE "promo_banners"
SET "action_type" = CASE "navigation_destination"
  WHEN 'bike_booking' THEN 'navigate_bike_booking'
  WHEN 'ride_booking' THEN 'navigate_ride_booking'
  WHEN 'offers' THEN 'navigate_offers'
  WHEN 'referral' THEN 'navigate_referral'
  WHEN 'wallet' THEN 'navigate_wallet'
  WHEN 'add_funds' THEN 'navigate_add_funds'
  WHEN 'saved_places' THEN 'navigate_saved_places'
  WHEN 'subscription' THEN 'navigate_subscription'
  ELSE 'navigate_ride_booking'
END
WHERE "action_type" = 'navigate_to_screen';--> statement-breakpoint
UPDATE "promo_banners"
SET "action_type" = 'none',
    "promo_code" = NULL,
    "external_url" = NULL
WHERE "action_type" NOT IN (
  'apply_ride_coupon',
  'apply_wallet_coupon',
  'navigate_bike_booking',
  'navigate_ride_booking',
  'navigate_offers',
  'navigate_referral',
  'navigate_wallet',
  'navigate_add_funds',
  'navigate_saved_places',
  'navigate_subscription',
  'open_url',
  'none'
);--> statement-breakpoint
DELETE FROM "promo_banner_actions"
WHERE "key" NOT IN (
  'apply_ride_coupon',
  'apply_wallet_coupon',
  'navigate_bike_booking',
  'navigate_ride_booking',
  'navigate_offers',
  'navigate_referral',
  'navigate_wallet',
  'navigate_add_funds',
  'navigate_saved_places',
  'navigate_subscription',
  'open_url',
  'none'
);--> statement-breakpoint
ALTER TABLE "promo_banners" DROP CONSTRAINT IF EXISTS "promo_banners_KFkjgM5n5mhE_fkey";--> statement-breakpoint
ALTER TABLE "promo_banners" DROP COLUMN "navigation_destination";--> statement-breakpoint
DROP TABLE IF EXISTS "promo_navigation_destinations";
