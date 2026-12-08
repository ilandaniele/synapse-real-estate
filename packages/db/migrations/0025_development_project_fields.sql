CREATE TYPE "public"."construction_stage" AS ENUM('PRESALE', 'UNDER_CONSTRUCTION', 'FINISHED');--> statement-breakpoint
CREATE TYPE "public"."project_category" AS ENUM('MULTIFAMILY', 'SINGLE_FAMILY', 'TWO_FAMILY', 'HOUSING_COMPLEX');--> statement-breakpoint
ALTER TABLE "developments" ADD COLUMN "address" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "developments" ADD COLUMN "category" "project_category";--> statement-breakpoint
ALTER TABLE "developments" ADD COLUMN "construction_stage" "construction_stage";--> statement-breakpoint
ALTER TABLE "developments" ADD COLUMN "delivery_date" text;--> statement-breakpoint
ALTER TABLE "developments" ADD COLUMN "floors" integer;