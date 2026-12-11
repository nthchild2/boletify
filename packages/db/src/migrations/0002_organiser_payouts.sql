ALTER TABLE "orders" ADD COLUMN "organiser_payout" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payout_status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "stripe_transfer_id" text;--> statement-breakpoint
ALTER TABLE "organiser_profiles" ADD COLUMN "stripe_details_submitted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "organiser_profiles" ADD COLUMN "stripe_payouts_enabled" boolean DEFAULT false NOT NULL;