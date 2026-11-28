CREATE TYPE "public"."property_type" AS ENUM('BUILDING_UNIT', 'DUPLEX', 'SINGLE_HOUSE', 'COMMERCIAL');--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "price_visible" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "property_type" "property_type" DEFAULT 'SINGLE_HOUSE' NOT NULL;