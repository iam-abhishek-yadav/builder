import { integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Fixed-window counters for public writes (feedback votes and comments).
 * One row per bucket, reused when the window rolls over. See src/lib/rate-limit.ts.
 */
export const actionRate = pgTable("action_rate", {
  bucket: text().primaryKey(),
  windowStart: timestamp({ withTimezone: true }).notNull(),
  count: integer().notNull(),
});
