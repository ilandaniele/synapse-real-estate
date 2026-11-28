ALTER TYPE "public"."unit_status" ADD VALUE 'PRESALE' BEFORE 'RESERVED';--> statement-breakpoint
ALTER TYPE "public"."unit_status" ADD VALUE 'COMING_SOON' BEFORE 'RESERVED';--> statement-breakpoint
ALTER TYPE "public"."unit_status" ADD VALUE 'BLOCKED' BEFORE 'SOLD';--> statement-breakpoint
ALTER TYPE "public"."unit_status" ADD VALUE 'NOT_AVAILABLE' BEFORE 'UNLISTED';