CREATE TYPE "public"."transport_mode" AS ENUM('plane', 'train', 'bus', 'car', 'boat', 'bike', 'walk', 'other');--> statement-breakpoint
ALTER TABLE "steps" ADD COLUMN "transport" "transport_mode";