import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * One row per Vercel Schedule run. Vercel can deliver the same run more than once (same
 * `executionId`), and runs of one schedule can overlap, so handlers record the run here first
 * and skip repeats (see src/lib/schedules/run.ts). Rows older than 90 days are pruned.
 */
export const scheduleRun = pgTable(
  "schedule_run",
  {
    executionId: text().primaryKey(),
    name: text().notNull(),
    scheduledAt: timestamp({ withTimezone: true }).notNull(),
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp({ withTimezone: true }),
    error: text(),
  },
  (t) => [index().on(t.name, t.startedAt)],
);
