"use server";

import { and, eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { studyPlan, studyPlanDay } from "@/db/schema";
import { setProblemState } from "@/lib/practice/actions";
import { consumeRate } from "@/lib/rate-limit";
import { isoDay } from "@/lib/review/srs";
import { tracks } from "@/lib/review/tracks";
import { setStepDone } from "@/lib/roadmaps/actions";
import { getCurrentUser } from "@/lib/session";
import { isStage, type Stage } from "@/lib/stage";
import { addDays, daysBetween, MAX_PLAN_DAYS, MINUTES_PER_DAY } from "./build";

const planSchema = z.object({
  track: z.enum(tracks.map((t) => t.slug) as [string, ...string[]], { error: "Pick a track" }),
  stage: z.string().refine(isStage, "Pick where you are"),
  goalDate: z.iso.date({ error: "Pick your interview date" }),
  minutesPerDay: z.coerce.number().refine((n) => (MINUTES_PER_DAY as readonly number[]).includes(n), "Pick a daily time"),
});

export type PlanFormState = { error?: string; fieldErrors?: Partial<Record<keyof z.input<typeof planSchema>, string[]>> };

/** Creates or replaces the builder's plan. Today's list is rebuilt for the new goal. */
export async function savePlan(_prev: PlanFormState, formData: FormData): Promise<PlanFormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "Sign in to make a study plan." };
  if (!(await consumeRate(`plan:${me.id}`, 30))) return { error: "Too many changes. Try again in a while." };

  const parsed = planSchema.safeParse(Object.fromEntries(["track", "stage", "goalDate", "minutesPerDay"].map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { error: "Fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const today = isoDay(new Date());
  const days = daysBetween(today, parsed.data.goalDate);
  if (days < 1) return { fieldErrors: { goalDate: ["Pick a date after today"] } };
  if (days > MAX_PLAN_DAYS) return { fieldErrors: { goalDate: [`Pick a date before ${addDays(today, MAX_PLAN_DAYS + 1)}`] } };

  const values = {
    track: parsed.data.track,
    stage: parsed.data.stage as Stage,
    goalDate: parsed.data.goalDate,
    minutesPerDay: parsed.data.minutesPerDay,
  };
  await db.transaction(async (tx) => {
    await tx.insert(studyPlan).values({ userId: me.id, ...values }).onConflictDoUpdate({ target: studyPlan.userId, set: values });
    await tx.delete(studyPlanDay).where(eq(studyPlanDay.userId, me.id));
  });
  refresh();
  return {};
}

export async function deletePlan() {
  const me = await getCurrentUser();
  if (!me) return;
  await db.delete(studyPlan).where(eq(studyPlan.userId, me.id));
  await db.delete(studyPlanDay).where(eq(studyPlanDay.userId, me.id));
  refresh();
}

/**
 * Ticks a task on today's list. Problems and roadmap steps write the same progress as the sheet
 * and roadmap pages, so the tick shows there too; articles and explainers are kept on the plan.
 */
export async function setTaskDone(taskId: string, done: boolean): Promise<{ ok: boolean; error?: string }> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "Sign in to track your plan." };
  if (typeof taskId !== "string" || taskId.length > 400 || typeof done !== "boolean") return { ok: false, error: "Bad request" };

  // Only tasks on today's list can be ticked here.
  const [day] = await db
    .select({ tasks: studyPlanDay.tasks })
    .from(studyPlanDay)
    .where(and(eq(studyPlanDay.userId, me.id), eq(studyPlanDay.day, isoDay(new Date()))))
    .limit(1);
  const task = day?.tasks.find((t) => t.id === taskId);
  if (!task || task.kind === "review") return { ok: false, error: "That task isn't on today's plan." };

  if (task.kind === "problem") {
    const res = await setProblemState(taskId.slice("problem:".length), { solved: done });
    if (!res.ok) return { ok: false, error: res.error };
  } else if (task.kind === "step") {
    const [, roadmapId, ...key] = taskId.split(":");
    const res = await setStepDone(roadmapId, key.join(":"), done);
    if (!res.ok) return { ok: false, error: res.error };
  } else {
    await db
      .update(studyPlan)
      .set({
        done: done
          ? sql`array_append(array_remove(${studyPlan.done}, ${taskId}), ${taskId})`
          : sql`array_remove(${studyPlan.done}, ${taskId})`,
      })
      .where(eq(studyPlan.userId, me.id));
  }
  refresh();
  return { ok: true };
}
