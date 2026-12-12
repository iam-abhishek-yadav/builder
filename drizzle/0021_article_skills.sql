ALTER TABLE "article" ADD COLUMN "skills" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
-- Backfill from what study plans used to guess: the skills an article's questions test, then
-- tags that name a skill, then the System design topic. Edit any of these in Studio.
UPDATE "article" a SET "skills" = s.skills
FROM (
  SELECT ranked.id, (array_agg(ranked.skill ORDER BY ranked.rank, ranked.skill))[1:4] AS skills
  FROM (
  SELECT a2.id, x.skill, min(x.rank) AS rank
  FROM "article" a2
  JOIN "topic" t ON t.id = a2.topic_id
  CROSS JOIN LATERAL (
    SELECT q.skill, 0 FROM "question" q
      WHERE q.target_type = 'article' AND q.target_key = a2.id::text AND q.status = 'published'
        AND q.skill IN ('System design', 'APIs', 'Databases', 'Caching', 'Scalability', 'Distributed systems', 'Messaging')
    UNION
    SELECT CASE tag
      WHEN 'caching' THEN 'Caching'
      WHEN 'databases' THEN 'Databases'
      WHEN 'sharding' THEN 'Databases'
      WHEN 'storage' THEN 'Databases'
      WHEN 'id-generation' THEN 'Distributed systems'
      WHEN 'realtime' THEN 'Distributed systems'
      WHEN 'payments' THEN 'Distributed systems'
      WHEN 'messaging' THEN 'Messaging'
      WHEN 'notifications' THEN 'Messaging'
      WHEN 'rate-limiting' THEN 'Scalability'
      WHEN 'redirects' THEN 'APIs'
      WHEN 'javascript' THEN 'JavaScript'
      WHEN 'event-loop' THEN 'Event loop'
      WHEN 'browser' THEN 'Browser'
      WHEN 'performance' THEN 'Web performance'
    END, 1 FROM unnest(a2.tags) AS tag
    UNION
    SELECT 'System design', 0 WHERE t.slug = 'system-design'
  ) x(skill, rank)
  WHERE x.skill IS NOT NULL
  GROUP BY a2.id, x.skill
  ) ranked
  GROUP BY ranked.id
) s
WHERE a.id = s.id AND a.skills = '{}';
