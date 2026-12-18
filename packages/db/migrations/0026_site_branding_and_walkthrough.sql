ALTER TABLE "developments" ADD COLUMN "walkthrough_url" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "about" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "accent_color" text DEFAULT '#d9b46a' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "heading_font" text DEFAULT 'system' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "body_font" text DEFAULT 'system' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "whatsapp_number" text;