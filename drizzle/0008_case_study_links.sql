ALTER TABLE "article" ALTER COLUMN "body" SET DEFAULT '';--> statement-breakpoint
-- Case studies are other teams' work: keep only name, company, tags and the link to the original.
-- Rows without a source URL can't be link-only, so they are left as full articles.
UPDATE "article" a SET "body" = '', "summary" = '', "reading_minutes" = 0
FROM "topic" t
WHERE a."topic_id" = t."id" AND t."slug" = 'case-study' AND a."source_url" IS NOT NULL AND a."body" <> '';
