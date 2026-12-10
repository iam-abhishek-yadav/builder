CREATE TYPE "public"."question_kind" AS ENUM('mcq', 'spot_pattern', 'scale_break');--> statement-breakpoint
CREATE TYPE "public"."question_target" AS ENUM('article', 'roadmap_step', 'problem', 'explainer');--> statement-breakpoint
CREATE TYPE "public"."review_source" AS ENUM('review', 'inline', 'predict');--> statement-breakpoint
ALTER TYPE "public"."usage_event_kind" ADD VALUE 'review_done';--> statement-breakpoint
CREATE TABLE "question" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "question_kind" DEFAULT 'mcq' NOT NULL,
	"target_type" "question_target" NOT NULL,
	"target_key" text NOT NULL,
	"prompt" text NOT NULL,
	"choices" jsonb NOT NULL,
	"answer_index" smallint NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	"skill" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"status" "article_status" DEFAULT 'draft' NOT NULL,
	"author_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_answer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"card_key" text NOT NULL,
	"skill" text NOT NULL,
	"correct" boolean NOT NULL,
	"source" "review_source" NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_card" (
	"user_id" text NOT NULL,
	"card_key" text NOT NULL,
	"skill" text NOT NULL,
	"box" smallint DEFAULT 0 NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"reps" integer DEFAULT 0 NOT NULL,
	"lapses" integer DEFAULT 0 NOT NULL,
	"last_answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_card_user_id_card_key_pk" PRIMARY KEY("user_id","card_key")
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "show_mastery" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "question" ADD CONSTRAINT "question_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_answer" ADD CONSTRAINT "review_answer_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_card" ADD CONSTRAINT "review_card_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "question_target_idx" ON "question" USING btree ("target_type","target_key","position");--> statement-breakpoint
CREATE INDEX "question_status_skill_idx" ON "question" USING btree ("status","skill");--> statement-breakpoint
CREATE INDEX "review_answer_user_answered_idx" ON "review_answer" USING btree ("user_id","answered_at");--> statement-breakpoint
CREATE INDEX "review_card_user_due_idx" ON "review_card" USING btree ("user_id","due_at");