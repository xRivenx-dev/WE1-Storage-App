ALTER TABLE "items" DROP CONSTRAINT "items_location_id_locations_id_fk";
--> statement-breakpoint
ALTER TABLE "items" ALTER COLUMN "location_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE cascade ON UPDATE no action;