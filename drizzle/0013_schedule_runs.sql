CREATE TABLE "schedule_run" (
	"execution_id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"error" text
);
--> statement-breakpoint
CREATE INDEX "schedule_run_name_started_at_index" ON "schedule_run" USING btree ("name","started_at");