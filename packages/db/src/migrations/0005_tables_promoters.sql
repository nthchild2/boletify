CREATE TABLE "promoters" (
	"id" serial PRIMARY KEY NOT NULL,
	"organiser_id" integer NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"commission_percent" integer DEFAULT 10 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "promoter_id" integer;--> statement-breakpoint
ALTER TABLE "ticket_tiers" ADD COLUMN "kind" text DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "ticket_tiers" ADD COLUMN "seats" integer;--> statement-breakpoint
ALTER TABLE "ticket_tiers" ADD COLUMN "minimum_spend" integer;--> statement-breakpoint
ALTER TABLE "promoters" ADD CONSTRAINT "promoters_organiser_id_organiser_profiles_id_fk" FOREIGN KEY ("organiser_id") REFERENCES "public"."organiser_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "promoters_organiser_code_idx" ON "promoters" USING btree ("organiser_id","code");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_promoter_id_promoters_id_fk" FOREIGN KEY ("promoter_id") REFERENCES "public"."promoters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_promoter_id_idx" ON "orders" USING btree ("promoter_id");