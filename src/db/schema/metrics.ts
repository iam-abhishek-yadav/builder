import { index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./users";

/** What a usage event records. Studio → Metrics counts these per week. */
export const usageEventKind = pgEnum("usage_event_kind", ["practice_done", "article_read", "job_opened", "signed_up", "review_done"]);

/**
 * One thing someone did. An actor is the signed-in user, or else the signed
 * visitor cookie, so anonymous readers count as visitors but not as users.
 */
export const usageEvent = pgTable(
  "usage_event",
  {
    id: uuid().defaultRandom().primaryKey(),
    kind: usageEventKind().notNull(),
    userId: text().references(() => user.id, { onDelete: "set null" }),
    visitorId: uuid(),
    /** Page path or item key, e.g. `/learn/caching` or a problem key. */
    target: text(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("usage_event_created_at_idx").on(t.createdAt),
    index("usage_event_kind_created_at_idx").on(t.kind, t.createdAt),
    // One sign-up per user.
    uniqueIndex("usage_event_signed_up_user_idx").on(t.userId).where(sql`${t.kind} = 'signed_up'`),
  ],
);

export type UsageEventKind = (typeof usageEventKind.enumValues)[number];
