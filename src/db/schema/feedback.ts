import { boolean, index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./users";

/** Which learning surface a vote belongs to. */
export const pageFeedbackKind = pgEnum("page_feedback_kind", [
  "article",
  "roadmap",
  "sheet",
  "dsa",
  "internals",
]);

/**
 * One "Was this useful?" vote per browser per page. A later click updates the
 * same row. `note` is only kept when the vote is No.
 */
export const pageFeedback = pgTable(
  "page_feedback",
  {
    id: uuid().defaultRandom().primaryKey(),
    /** Page path, no query string. e.g. `/learn/caching`. */
    path: text().notNull(),
    kind: pageFeedbackKind().notNull(),
    helpful: boolean().notNull(),
    note: text(),
    userId: text().references(() => user.id, { onDelete: "set null" }),
    /** Anonymous browser id from the `feedback_vid` cookie. */
    visitorId: uuid().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex("page_feedback_path_visitor_idx").on(t.path, t.visitorId),
    index("page_feedback_path_idx").on(t.path),
    index("page_feedback_kind_helpful_idx").on(t.kind, t.helpful),
  ],
);

export type PageFeedback = typeof pageFeedback.$inferSelect;
