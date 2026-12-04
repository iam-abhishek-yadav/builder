CREATE TYPE "public"."oss_repo_source" AS ENUM('curated', 'goodfirstissue', 'launchpad');--> statement-breakpoint
CREATE TYPE "public"."oss_repo_status" AS ENUM('pending', 'active', 'inactive', 'archived', 'not_found');--> statement-breakpoint
CREATE TABLE "oss_issue" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repo_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"labels" text[] DEFAULT '{}' NOT NULL,
	"kind" text NOT NULL,
	"comments" integer DEFAULT 0 NOT NULL,
	"taken" boolean DEFAULT false NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"activity_at" timestamp with time zone NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oss_repo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"owner" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"language" text,
	"language_slug" text,
	"stars" integer DEFAULT 0 NOT NULL,
	"topics" text[] DEFAULT '{}' NOT NULL,
	"source" "oss_repo_source" NOT NULL,
	"project_id" uuid,
	"enabled" boolean DEFAULT true NOT NULL,
	"status" "oss_repo_status" DEFAULT 'pending' NOT NULL,
	"status_reason" text,
	"last_error" text,
	"last_human_activity_at" timestamp with time zone,
	"issue_count" integer DEFAULT 0 NOT NULL,
	"last_synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oss_saved_repo" (
	"user_id" text NOT NULL,
	"repo_id" uuid NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oss_saved_repo_user_id_repo_id_pk" PRIMARY KEY("user_id","repo_id")
);
--> statement-breakpoint
ALTER TABLE "oss_issue" ADD CONSTRAINT "oss_issue_repo_id_oss_repo_id_fk" FOREIGN KEY ("repo_id") REFERENCES "public"."oss_repo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oss_repo" ADD CONSTRAINT "oss_repo_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oss_saved_repo" ADD CONSTRAINT "oss_saved_repo_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oss_saved_repo" ADD CONSTRAINT "oss_saved_repo_repo_id_oss_repo_id_fk" FOREIGN KEY ("repo_id") REFERENCES "public"."oss_repo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "oss_issue_repo_number_idx" ON "oss_issue" USING btree ("repo_id","number");--> statement-breakpoint
CREATE INDEX "oss_issue_opened_at_idx" ON "oss_issue" USING btree ("opened_at");--> statement-breakpoint
CREATE UNIQUE INDEX "oss_repo_full_name_idx" ON "oss_repo" USING btree ("full_name");--> statement-breakpoint
CREATE INDEX "oss_repo_language_idx" ON "oss_repo" USING btree ("language_slug");--> statement-breakpoint
CREATE INDEX "oss_saved_repo_repo_idx" ON "oss_saved_repo" USING btree ("repo_id");