CREATE TYPE "public"."page_feedback_kind" AS ENUM('article', 'roadmap', 'sheet', 'dsa', 'internals');--> statement-breakpoint
CREATE TABLE "page_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"path" text NOT NULL,
	"kind" "page_feedback_kind" NOT NULL,
	"helpful" boolean NOT NULL,
	"note" text,
	"user_id" text,
	"visitor_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "page_feedback" ADD CONSTRAINT "page_feedback_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "page_feedback_path_visitor_idx" ON "page_feedback" USING btree ("path","visitor_id");--> statement-breakpoint
CREATE INDEX "page_feedback_path_idx" ON "page_feedback" USING btree ("path");--> statement-breakpoint
CREATE INDEX "page_feedback_kind_helpful_idx" ON "page_feedback" USING btree ("kind","helpful");