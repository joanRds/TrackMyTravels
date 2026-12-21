CREATE TYPE "public"."expense_category" AS ENUM('lodging', 'transport', 'food', 'activity', 'shopping', 'other');--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"trip_id" uuid NOT NULL,
	"step_id" uuid,
	"label" text NOT NULL,
	"category" "expense_category" DEFAULT 'other' NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"currency" char(3) DEFAULT 'EUR' NOT NULL,
	"rate_to_eur" numeric(18, 8) DEFAULT 1 NOT NULL,
	"amount_eur" numeric(12, 2) NOT NULL,
	"spent_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "journal" text;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "mood" smallint;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "weather" jsonb;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "budget_eur" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_step_id_steps_id_fk" FOREIGN KEY ("step_id") REFERENCES "public"."steps"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "expenses_trip_idx" ON "expenses" USING btree ("trip_id");