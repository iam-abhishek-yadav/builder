import "server-only";
import { and, eq, gte, isNotNull, like, sql } from "drizzle-orm";
import { db } from "@/db";
import { problemProgress, reviewAnswer, reviewCard, roadmapProgress, studyPlan, studyPlanDay, usageEvent, type PlanTask } from "@/db/schema";
import { getMastery } from "@/lib/review/queries";
import { DAILY_GOAL, isoDay, utcDayStart } from "@/lib/review/srs";
import { getTrack, type TrackSlug } from "@/lib/review/tracks";
import { addDays, buildPlan, daysBetween } from "./build";
import { getTrackContent } from "./content";

export async function getStudyPlan(userId: string) {
  const [row] = await db.select().from(studyPlan).where(eq(studyPlan.userId, userId)).limit(1);
  return row && getTrack(row.track) ? row : null;
}

/** Ids of plan tasks the builder has finished anywhere on the site. */
async function finishedIds(userId: string, ticked: string[]) {
  const [solved, steps, reads, predicts] = await Promise.all([
    db
      .select({ key: problemProgress.problemKey })
      .from(problemProgress)
      .where(and(eq(problemProgress.userId, userId), isNotNull(problemProgress.solvedAt))),
    db.select({ roadmapId: roadmapProgress.roadmapId, key: roadmapProgress.itemKey }).from(roadmapProgress).where(eq(roadmapProgress.userId, userId)),
    db
      .selectDistinct({ target: usageEvent.target })
      .from(usageEvent)
      .where(and(eq(usageEvent.userId, userId), eq(usageEvent.kind, "article_read"), isNotNull(usageEvent.target))),
    db
      .select({ key: reviewCard.cardKey })
      .from(reviewCard)
      .where(and(eq(reviewCard.userId, userId), like(reviewCard.cardKey, "predict:%"))),
  ]);
  return new Set([
    ...ticked,
    ...solved.map((s) => `problem:${s.key}`),
    ...steps.map((s) => `step:${s.roadmapId}:${s.key}`),
    ...reads.map((r) => `article:${r.target!.replace(/^\/learn\//, "")}`),
    ...predicts.map((p) => `explainer:${p.key.slice("predict:".length)}`),
  ]);
}

export type PlanTaskView = PlanTask & { done: boolean };

/**
 * The builder's plan as of now: today's frozen tasks with their live done state, and the days
 * after it rebuilt from current progress and mastery. Freezes today on the first visit of the day.
 */
export async function getPlanView(userId: string) {
  const plan = await getStudyPlan(userId);
  if (!plan) return null;
  const track = getTrack(plan.track)!;
  const now = new Date();
  const today = isoDay(now);
  const daysLeft = daysBetween(today, plan.goalDate);

  const [content, mastery, done, frozen, answered] = await Promise.all([
    getTrackContent(track.slug as TrackSlug, plan.stage),
    getMastery(userId),
    finishedIds(userId, plan.done),
    db
      .select({ tasks: studyPlanDay.tasks })
      .from(studyPlanDay)
      .where(and(eq(studyPlanDay.userId, userId), eq(studyPlanDay.day, today)))
      .limit(1),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(reviewAnswer)
      .where(and(eq(reviewAnswer.userId, userId), eq(reviewAnswer.source, "review"), gte(reviewAnswer.answeredAt, utcDayStart(now)))),
  ]);

  const masteryMap = new Map(mastery.skills.map((s) => [s.skill.toLowerCase(), s.percent]));
  const base = {
    skills: track.skills,
    stage: plan.stage,
    minutesPerDay: plan.minutesPerDay,
    goalDate: plan.goalDate,
    pool: content.pool,
    steps: content.steps,
    mastery: masteryMap,
  };

  let todayTasks = frozen[0]?.tasks ?? null;
  let rest;
  if (todayTasks) {
    rest = buildPlan({ ...base, from: addDays(today, 1), exclude: new Set([...done, ...todayTasks.map((t) => t.id)]) });
  } else {
    const built = buildPlan({ ...base, from: today, exclude: done });
    todayTasks = built.days[0]?.tasks ?? [];
    rest = { ...built, days: built.days.slice(1) };
    if (todayTasks.length) {
      await db.insert(studyPlanDay).values({ userId, day: today, tasks: todayTasks }).onConflictDoNothing();
    }
  }

  const isDone = (t: PlanTask) => (t.kind === "review" ? (answered[0]?.n ?? 0) >= DAILY_GOAL : done.has(t.id));

  return {
    plan,
    track: { slug: track.slug, name: track.name },
    today,
    daysLeft,
    todayTasks: todayTasks.map((t) => ({ ...t, done: isDone(t) })),
    upcoming: rest.days,
    dropped: rest.dropped,
    uncovered: rest.uncovered,
    reviewAnswered: answered[0]?.n ?? 0,
  };
}

export type PlanView = NonNullable<Awaited<ReturnType<typeof getPlanView>>>;
