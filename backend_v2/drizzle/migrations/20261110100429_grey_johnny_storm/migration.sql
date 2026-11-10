CREATE TABLE "promo_banner_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"key" varchar(64) NOT NULL UNIQUE,
	"label" varchar(100) NOT NULL,
	"description" varchar(240) DEFAULT '' NOT NULL,
	"target_mode" varchar(32) DEFAULT 'none' NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promo_navigation_destinations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"key" varchar(64) NOT NULL UNIQUE,
	"label" varchar(100) NOT NULL,
	"description" varchar(240) DEFAULT '' NOT NULL,
	"app_route" varchar(255) NOT NULL,
	"navigation_mode" varchar(16) DEFAULT 'push' NOT NULL,
	"icon_key" varchar(48) DEFAULT 'compass' NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "promo_banners" ALTER COLUMN "action_type" SET DATA TYPE varchar(64) USING "action_type"::varchar(64);--> statement-breakpoint
ALTER TABLE "promo_banners" ALTER COLUMN "navigation_destination" SET DATA TYPE varchar(64) USING "navigation_destination"::varchar(64);--> statement-breakpoint
CREATE INDEX "promo_banner_actions_sort_idx" ON "promo_banner_actions" ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "promo_navigation_destinations_sort_idx" ON "promo_navigation_destinations" ("is_active","sort_order");--> statement-breakpoint
INSERT INTO "promo_banner_actions" ("key", "label", "description", "target_mode", "sort_order", "is_active") VALUES
  ('navigate_to_screen', 'Navigate to screen', 'Opens a configured screen inside the Ryva mobile app', 'navigation', 1, true),
  ('apply_promo_code', 'Apply promo code', 'Automatically applies a coupon code to the rider''s next trip or wallet top-up', 'promo_code', 2, true),
  ('open_url', 'Open external URL', 'Opens a web link or campaign landing page', 'external_url', 3, true),
  ('none', 'No action (Display only)', 'Shows the banner in the carousel without tap navigation', 'none', 4, true)
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
INSERT INTO "promo_navigation_destinations" ("key", "label", "description", "app_route", "navigation_mode", "icon_key", "sort_order", "is_active") VALUES
  ('bike_booking', 'Bike Booking', 'Opens location picker pre-selected for bike rides', '/select-location?vehicle=bike', 'push', 'bike', 1, true),
  ('ride_booking', 'Ride Booking', 'Opens destination and vehicle ride booking flow', '/select-location', 'push', 'car', 2, true),
  ('referral', 'Referral', 'Opens promo codes and Invite Friends referral section', '/promo-codes?section=referral', 'push', 'gift', 3, true),
  ('offers', 'Offers', 'Opens available promos and coupons screen', '/promo-codes', 'push', 'tag', 4, true),
  ('wallet', 'Ryva Wallet', 'Switches to the Ryva Wallet tab', '/wallet', 'go', 'wallet', 5, true),
  ('add_funds', 'Add Wallet Funds', 'Opens wallet top-up funds screen', '/add-funds', 'push', 'wallet', 6, true),
  ('saved_places', 'Saved Places', 'Opens saved Home, Work and favorite places', '/saved-places', 'push', 'bookmark', 7, true),
  ('subscription', 'Ryva Pass & Plans', 'Opens rider subscription plans screen', '/subscription', 'push', 'credit-card', 8, true)
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
ALTER TABLE "promo_banners" ADD CONSTRAINT "promo_banners_action_type_promo_banner_actions_key_fkey" FOREIGN KEY ("action_type") REFERENCES "promo_banner_actions"("key") ON DELETE RESTRICT ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "promo_banners" ADD CONSTRAINT "promo_banners_KFkjgM5n5mhE_fkey" FOREIGN KEY ("navigation_destination") REFERENCES "promo_navigation_destinations"("key") ON DELETE RESTRICT ON UPDATE CASCADE;