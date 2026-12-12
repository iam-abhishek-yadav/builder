-- Rows using enum values that are removed below (backed up before this ran).
DELETE FROM "page_feedback" WHERE "kind" = 'roadmap';--> statement-breakpoint
DELETE FROM "question" WHERE "target_type" = 'roadmap_step';--> statement-breakpoint
DROP TABLE "roadmap" CASCADE;--> statement-breakpoint
DROP TABLE "roadmap_progress" CASCADE;--> statement-breakpoint
DROP TABLE "study_plan" CASCADE;--> statement-breakpoint
DROP TABLE "study_plan_day" CASCADE;--> statement-breakpoint
ALTER TABLE "page_feedback" ALTER COLUMN "kind" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."page_feedback_kind";--> statement-breakpoint
CREATE TYPE "public"."page_feedback_kind" AS ENUM('article', 'sheet', 'dsa', 'internals');--> statement-breakpoint
ALTER TABLE "page_feedback" ALTER COLUMN "kind" SET DATA TYPE "public"."page_feedback_kind" USING "kind"::"public"."page_feedback_kind";--> statement-breakpoint
ALTER TABLE "question" ALTER COLUMN "target_type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."question_target";--> statement-breakpoint
CREATE TYPE "public"."question_target" AS ENUM('article', 'problem', 'explainer');--> statement-breakpoint
ALTER TABLE "question" ALTER COLUMN "target_type" SET DATA TYPE "public"."question_target" USING "target_type"::"public"."question_target";--> statement-breakpoint
ALTER TABLE "user" DROP COLUMN "show_roadmap_progress";