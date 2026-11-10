CREATE TABLE "promo_banners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"country_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" varchar(200) NOT NULL,
	"image_key" text,
	"image_url" text NOT NULL,
	"action_type" varchar(32) DEFAULT 'none' NOT NULL,
	"navigation_destination" varchar(40),
	"promo_code" varchar(50),
	"external_url" text,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "promo_banners_country_position_idx" ON "promo_banners" ("country_id","position");--> statement-breakpoint
CREATE INDEX "promo_banners_country_enabled_position_idx" ON "promo_banners" ("country_id","is_enabled","position");--> statement-breakpoint
ALTER TABLE "promo_banners" ADD CONSTRAINT "promo_banners_country_id_countries_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE CASCADE;