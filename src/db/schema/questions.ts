import { boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { articleStatus } from "./learn";
import { user } from "./users";

/**
 * What a question asks for. All are answered by picking one choice; the kind sets the framing
 * in the editor and the label readers see.
 */
export const questionKind = pgEnum("question_kind", ["mcq", "spot_pattern", "scale_break"]);

/** What a question is attached to. See lib/questions/targets.ts for how each key is spelled. */
export const questionTarget = pgEnum("question_target", ["article", "roadmap_step", "problem", "explainer"]);

/** Hand-written questions, managed in Studio → Questions. */
export const question = pgTable(
  "question",
  {
    id: uuid().defaultRandom().primaryKey(),
    kind: questionKind().notNull().default("mcq"),
    targetType: questionTarget().notNull(),
    /**
     * article: the article id. roadmap_step: `<roadmap id>:<step key>`. problem: the sheet
     * problem key (`lc:two-sum`). explainer: the page path under /learn (`dsa/sorting/bubble-sort`).
     */
    targetKey: text().notNull(),
    prompt: text().notNull(),
    /** 2 to 6 answer choices, in display order. */
    choices: jsonb().$type<string[]>().notNull(),
    answerIndex: smallint().notNull(),
    /** Shown after answering: why the right choice is right. */
    explanation: text().notNull().default(""),
    /** What mastery this question counts toward, e.g. "Caching" or "Two pointers". */
    skill: text().notNull(),
    /** Order within its target. */
    position: integer().notNull().default(0),
    status: articleStatus().notNull().default("draft"),
    authorId: text()
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index("question_target_idx").on(t.targetType, t.targetKey, t.position),
    index("question_status_skill_idx").on(t.status, t.skill),
  ],
);

/**
 * One card in a builder's spaced-repetition deck. A card is a bank question (`q:<id>`), a
 * "which pattern solves this?" card for a solved problem (`pattern:<problem key>`), or a
 * generated prediction from a visualizer (`predict:<explainer key>`).
 *
 * Leitner boxes: 0 means the last answer was wrong; each right answer moves the card up one
 * box (max 5) and further into the future. Mastery is read from the boxes.
 */
export const reviewCard = pgTable(
  "review_card",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    cardKey: text().notNull(),
    skill: text().notNull(),
    box: smallint().notNull().default(0),
    dueAt: timestamp({ withTimezone: true }).notNull(),
    reps: integer().notNull().default(0),
    lapses: integer().notNull().default(0),
    lastAnsweredAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.cardKey] }), index("review_card_user_due_idx").on(t.userId, t.dueAt)],
);

export const reviewSource = pgEnum("review_source", ["review", "inline", "predict"]);

/** Every answer, kept for streaks, history and metrics. Cards hold the scheduling state. */
export const reviewAnswer = pgTable(
  "review_answer",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    cardKey: text().notNull(),
    skill: text().notNull(),
    correct: boolean().notNull(),
    source: reviewSource().notNull(),
    answeredAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("review_answer_user_answered_idx").on(t.userId, t.answeredAt)],
);

export type Question = typeof question.$inferSelect;
export type QuestionKind = (typeof questionKind.enumValues)[number];
export type QuestionTarget = (typeof questionTarget.enumValues)[number];
export type ReviewSource = (typeof reviewSource.enumValues)[number];

/**
 * A readiness card a builder chose to share: a frozen snapshot of one track's score, served at
 * /ready/<id>. Frozen so the page always matches the image LinkedIn or X cached when the link
 * was posted. The id is random and unguessable; the owner can delete the link.
 */
export const readinessShare = pgTable(
  "readiness_share",
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** A track slug from lib/review/tracks.ts. */
    track: text().notNull(),
    percent: smallint().notNull(),
    practised: smallint().notNull(),
    skills: smallint().notNull(),
    /** The track's strongest skills at the time, e.g. [{ skill: "Caching", percent: 80 }]. */
    topSkills: jsonb().$type<{ skill: string; percent: number }[]>().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("readiness_share_user_track_idx").on(t.userId, t.track, t.createdAt)],
);

export type ReadinessShare = typeof readinessShare.$inferSelect;
