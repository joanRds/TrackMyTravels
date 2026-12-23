CREATE TABLE "wishlist_countries" (
	"user_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wishlist_countries_user_id_country_code_pk" PRIMARY KEY("user_id","country_code")
);
--> statement-breakpoint
ALTER TABLE "wishlist_countries" ADD CONSTRAINT "wishlist_countries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
