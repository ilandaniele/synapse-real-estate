CREATE TYPE "public"."lead_kind" AS ENUM('CONTACT', 'VALUATION');--> statement-breakpoint
ALTER TABLE "developments" ADD COLUMN "whatsapp_number" text;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "kind" "lead_kind" DEFAULT 'CONTACT' NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "valuation" jsonb;