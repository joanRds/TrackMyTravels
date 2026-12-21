ALTER TABLE "photos" ADD COLUMN "source_ref" text;--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "source_ref" text;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "source_ref" text;--> statement-breakpoint
CREATE UNIQUE INDEX "photos_source_idx" ON "photos" USING btree ("user_id","source_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "steps_source_idx" ON "steps" USING btree ("user_id","source_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "trips_source_idx" ON "trips" USING btree ("user_id","source_ref");