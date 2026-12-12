import { boolean, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/** Public job-board APIs we import from. */
export const jobSourceKind = pgEnum("job_source_kind", ["greenhouse", "lever", "ashby", "amazon", "eightfold", "workday", "smartrecruiters", "workable"]);
export const jobStatus = pgEnum("job_status", ["open", "closed"]);

export type JobSourceKind = (typeof jobSourceKind.enumValues)[number];
export type JobRole =
  | "frontend"
  | "backend"
  | "fullstack"
  | "mobile"
  | "devops"
  | "data-ml"
  | "security"
  | "qa"
  | "design"
  | "product"
  | "software";
export type JobLevel = "intern" | "entry" | "mid" | "senior";

/** A company whose public job board is imported daily. Managed by admins in Studio. */
export const jobSource = pgTable(
  "job_source",
  {
    id: uuid().defaultRandom().primaryKey(),
    kind: jobSourceKind().notNull(),
    /** The board name in the provider's URL, e.g. "stripe" in boards.greenhouse.io/stripe. */
    token: text().notNull(),
    company: text().notNull(),
    enabled: boolean().notNull().default(true),
    lastSyncedAt: timestamp({ withTimezone: true }),
    /** The last sync's error, or null when it succeeded. */
    lastError: text(),
    /** Open jobs kept from the last successful sync. */
    openCount: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("job_source_kind_token_idx").on(t.kind, t.token)],
);

/**
 * A job listing: imported from a source (sourceId + externalId set) or hand-picked in
 * Studio (both null). We keep only what's needed to list it; applying happens on the
 * company's own page via applyUrl.
 */
export const job = pgTable(
  "job",
  {
    id: uuid().defaultRandom().primaryKey(),
    sourceId: uuid().references(() => jobSource.id, { onDelete: "cascade" }),
    externalId: text(),
    title: text().notNull(),
    company: text().notNull(),
    /** Location as the company wrote it, for display. */
    location: text().notNull().default(""),
    /** Normalized Indian city keys (see lib/jobs/classify), for filtering. */
    cities: text().array().notNull().default([]),
    /** Remote and open to candidates in India. */
    remote: boolean().notNull().default(false),
    role: text().$type<JobRole>().notNull(),
    level: text().$type<JobLevel>().notNull(),
    salary: text(),
    /** Short admin note for hand-picked jobs (eligibility, batch, etc.). */
    note: text(),
    /** The posting's full text as Markdown (converted from the provider's HTML), or null when it gave none. */
    description: text(),
    /** Fewest years of experience the description asks for, when it says. */
    experienceYears: integer(),
    applyUrl: text().notNull(),
    postedAt: timestamp({ withTimezone: true }).notNull(),
    deadline: timestamp({ withTimezone: true }),
    featured: boolean().notNull().default(false),
    status: jobStatus().notNull().default("open"),
    /** When a sync last saw this job on its source; unseen jobs get closed. */
    lastSeenAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex("job_source_external_idx").on(t.sourceId, t.externalId),
    index("job_status_posted_at_idx").on(t.status, t.postedAt),
  ],
);

export type Job = typeof job.$inferSelect;
export type JobSource = typeof jobSource.$inferSelect;
