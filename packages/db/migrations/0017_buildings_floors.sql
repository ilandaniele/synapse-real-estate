ALTER TABLE "buildings" ADD COLUMN "floors" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "units" ADD COLUMN "floor_level" integer;