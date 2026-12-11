CREATE TABLE "organiser_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"organiser_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"role" text DEFAULT 'door' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organiser_profiles" ADD COLUMN "brand_color" text;--> statement-breakpoint
ALTER TABLE "organiser_profiles" ADD COLUMN "cover_image_url" text;--> statement-breakpoint
ALTER TABLE "organiser_members" ADD CONSTRAINT "organiser_members_organiser_id_organiser_profiles_id_fk" FOREIGN KEY ("organiser_id") REFERENCES "public"."organiser_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organiser_members" ADD CONSTRAINT "organiser_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "organiser_members_organiser_id_idx" ON "organiser_members" USING btree ("organiser_id");--> statement-breakpoint
CREATE INDEX "organiser_members_user_id_idx" ON "organiser_members" USING btree ("user_id");