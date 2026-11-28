ALTER TABLE "scenes" ADD COLUMN "variant_of" uuid;--> statement-breakpoint
ALTER TABLE "scenes" ADD COLUMN "variant_label" text;--> statement-breakpoint
ALTER TABLE "scenes" ADD CONSTRAINT "scenes_variant_of_scenes_id_fk" FOREIGN KEY ("variant_of") REFERENCES "public"."scenes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scenes_variant_idx" ON "scenes" USING btree ("variant_of");