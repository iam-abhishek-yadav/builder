import { boolean, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { project } from "./launchpad";
import { user } from "./users";

/** Where a repo on /contribute came from. */
export const ossRepoSource = pgEnum("oss_repo_source", ["curated", "goodfirstissue", "launchpad"]);
/**
 * Result of the last sync. Only "active" repos show issues: "inactive" means no human
 * merged a PR or committed to the default branch recently (see lib/contribute/sync).
 */
export const ossRepoStatus = pgEnum("oss_repo_status", ["pending", "active", "inactive", "archived", "not_found"]);

export type OssRepoStatus = (typeof ossRepoStatus.enumValues)[number];
/** "first" = beginner labels (good first issue, easy…); "help" = help wanted / up for grabs. */
export type OssIssueKind = "first" | "help";

/** A GitHub repo whose beginner issues are imported daily. Managed by admins in Studio. */
export const ossRepo = pgTable(
  "oss_repo",
  {
    id: uuid().defaultRandom().primaryKey(),
    /** "owner/name", lowercased: the unique key. */
    fullName: text().notNull(),
    owner: text().notNull(),
    name: text().notNull(),
    description: text(),
    language: text(),
    /** URL-safe language key for filtering, e.g. "cpp" for C++. */
    languageSlug: text(),
    stars: integer().notNull().default(0),
    topics: text().array().notNull().default([]),
    source: ossRepoSource().notNull(),
    /** Set when a Launchpad maker listed their project's repo. */
    projectId: uuid().references(() => project.id, { onDelete: "cascade" }),
    /** Admin switch; disabled repos are skipped by sync and hidden. */
    enabled: boolean().notNull().default(true),
    status: ossRepoStatus().notNull().default("pending"),
    /** Why the repo isn't active. */
    statusReason: text(),
    /** The last sync's error, or null. A failed sync leaves status and issues as they were. */
    lastError: text(),
    /** Latest merged PR or default-branch commit by a human (bots ignored). */
    lastHumanActivityAt: timestamp({ withTimezone: true }),
    /** Open beginner issues kept from the last sync (taken ones included). */
    issueCount: integer().notNull().default(0),
    lastSyncedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("oss_repo_full_name_idx").on(t.fullName), index("oss_repo_language_idx").on(t.languageSlug)],
);

/** An open beginner issue in an active repo. Replaced wholesale by each sync of its repo. */
export const ossIssue = pgTable(
  "oss_issue",
  {
    id: uuid().defaultRandom().primaryKey(),
    repoId: uuid()
      .notNull()
      .references(() => ossRepo.id, { onDelete: "cascade" }),
    number: integer().notNull(),
    title: text().notNull(),
    url: text().notNull(),
    /** Label names as the repo spells them. */
    labels: text().array().notNull().default([]),
    kind: text().$type<OssIssueKind>().notNull(),
    comments: integer().notNull().default(0),
    /** Someone is assigned, or an open PR says it fixes this issue. */
    taken: boolean().notNull().default(false),
    openedAt: timestamp({ withTimezone: true }).notNull(),
    /** GitHub's last-updated time. */
    activityAt: timestamp({ withTimezone: true }).notNull(),
    /** When a sync first saw it here: drives "new since your last visit". */
    firstSeenAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("oss_issue_repo_number_idx").on(t.repoId, t.number), index("oss_issue_opened_at_idx").on(t.openedAt)],
);

/** A repo a signed-in builder follows. seenAt marks their last look at its issues. */
export const ossSavedRepo = pgTable(
  "oss_saved_repo",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    repoId: uuid()
      .notNull()
      .references(() => ossRepo.id, { onDelete: "cascade" }),
    seenAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.repoId] }), index("oss_saved_repo_repo_idx").on(t.repoId)],
);

export type OssRepo = typeof ossRepo.$inferSelect;
export type OssIssue = typeof ossIssue.$inferSelect;
