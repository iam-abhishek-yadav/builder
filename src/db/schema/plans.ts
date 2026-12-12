import { date, jsonb, pgTable, primaryKey, smallint, text, timestamp } from "drizzle-orm/pg-core";
import type { JobLevel } from "./jobs";
import { user } from "./users";

/** One task in a study plan day, as frozen in `study_plan_day`. See lib/plan/build.ts. */
export type PlanTaskKind = "review" | "article" | "explainer" | "problem" | "step";
export type PlanTask = {
  /** Stable id, e.g. `problem:lc:two-sum`, `step:<roadmap id>:<step key>`. */
  id: string;
  kind: PlanTaskKind;
  title: string;
  href: string;
  external?: boolean;
  skill: string;
  minutes: number;
  difficulty?: "easy" | "medium" | "hard";
};

/**
 * A builder's study goal. Only the goal is stored: the day-by-day plan is rebuilt from their
 * progress and mastery on every visit, so missed days and weak skills reshape it on their own.
 */
export const studyPlan = pgTable("study_plan", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** A readiness track slug from lib/review/tracks.ts. */
  track: text().notNull(),
  stage: text().$type<JobLevel>().notNull(),
  /** Interview day (UTC calendar date). The plan ends the day before. */
  goalDate: date({ mode: "string" }).notNull(),
  minutesPerDay: smallint().notNull(),
  /** Task ids ticked on the plan that have no progress table of their own (articles, explainers). */
  done: text().array().notNull().default([]),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

/** Today's tasks, frozen on first view so ticking one doesn't reshuffle the rest of the day. */
export const studyPlanDay = pgTable(
  "study_plan_day",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date({ mode: "string" }).notNull(),
    tasks: jsonb().$type<PlanTask[]>().notNull(),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export type StudyPlan = typeof studyPlan.$inferSelect;
