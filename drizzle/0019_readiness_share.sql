CREATE TABLE "readiness_share" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"track" text NOT NULL,
	"percent" smallint NOT NULL,
	"practised" smallint NOT NULL,
	"skills" smallint NOT NULL,
	"top_skills" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "readiness_share" ADD CONSTRAINT "readiness_share_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "readiness_share_user_track_idx" ON "readiness_share" USING btree ("user_id","track","created_at");