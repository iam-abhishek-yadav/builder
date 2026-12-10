CREATE TYPE "public"."usage_event_kind" AS ENUM('practice_done', 'article_read', 'job_opened', 'signed_up');--> statement-breakpoint
CREATE TABLE "usage_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "usage_event_kind" NOT NULL,
	"user_id" text,
	"visitor_id" uuid,
	"target" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "usage_event" ADD CONSTRAINT "usage_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "usage_event_created_at_idx" ON "usage_event" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "usage_event_kind_created_at_idx" ON "usage_event" USING btree ("kind","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "usage_event_signed_up_user_idx" ON "usage_event" USING btree ("user_id") WHERE "usage_event"."kind" = 'signed_up';--> statement-breakpoint
-- Backfill history that already exists: sign-ups from user rows, solved problems from progress.
INSERT INTO "usage_event" ("kind", "user_id", "created_at")
SELECT 'signed_up', "id", "created_at" FROM "user"
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "usage_event" ("kind", "user_id", "target", "created_at")
SELECT 'practice_done', "user_id", "problem_key", "solved_at" FROM "problem_progress" WHERE "solved_at" IS NOT NULL;
