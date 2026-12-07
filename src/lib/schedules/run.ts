import "server-only";
import { handleSchedule, type ScheduleMetadata } from "@vercel/schedules";
import { and, eq, gt, isNull, lt, ne } from "drizzle-orm";
import { db } from "@/db";
import { scheduleRun } from "@/db/schema";

const KEEP_DAYS = 90;

type Options = {
  /** Skip a run delivered this long after its scheduled time (a catch-up after an outage); the next run covers it. */
  maxLatenessMs: number;
  /** A run of the same schedule that started within this window and hasn't finished is treated as still going. */
  maxRunMs: number;
};

/** Postgres "undefined_table": the schedule_run migration hasn't been applied yet. */
const missingTable = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.code === "42P01" || (e as { cause?: { code?: string } })?.cause?.code === "42P01";

/**
 * A private Vercel Schedule handler (`schedule/v1beta` trigger) that is safe to deliver twice.
 * Following Vercel's guidance, it skips:
 * - a repeat delivery of a run it has already started (same `executionId`),
 * - a run delivered long after its scheduled time,
 * - a run that would overlap an unfinished run of the same schedule.
 * Failures are recorded and rethrown, so they show as failed in the schedule's execution history.
 */
export function scheduledTask(task: (metadata: ScheduleMetadata) => Promise<unknown>, { maxLatenessMs, maxRunMs }: Options) {
  return handleSchedule(async (metadata) => {
    const { name, executionId, scheduledAt } = metadata;
    const tag = `[schedule ${name} ${executionId}]`;

    const late = Date.now() - scheduledAt.getTime();
    if (late > maxLatenessMs) {
      console.warn(`${tag} skipped: delivered ${Math.round(late / 60_000)} min after ${scheduledAt.toISOString()}`);
      return;
    }

    let tracked = true;
    try {
      const [claimed] = await db
        .insert(scheduleRun)
        .values({ executionId, name, scheduledAt })
        .onConflictDoNothing()
        .returning({ executionId: scheduleRun.executionId });
      if (!claimed) {
        console.log(`${tag} skipped: already delivered`);
        return;
      }
      const [running] = await db
        .select({ executionId: scheduleRun.executionId })
        .from(scheduleRun)
        .where(
          and(
            eq(scheduleRun.name, name),
            ne(scheduleRun.executionId, executionId),
            isNull(scheduleRun.finishedAt),
            gt(scheduleRun.startedAt, new Date(Date.now() - maxRunMs)),
          ),
        )
        .limit(1);
      if (running) {
        await db.update(scheduleRun).set({ finishedAt: new Date(), error: `skipped: overlaps ${running.executionId}` }).where(eq(scheduleRun.executionId, executionId));
        console.warn(`${tag} skipped: run ${running.executionId} is still going`);
        return;
      }
    } catch (e) {
      // Don't let a missing migration stop the daily syncs; they upsert, so a repeat is harmless.
      if (!missingTable(e)) throw e;
      tracked = false;
      console.warn(`${tag} schedule_run table missing (run pnpm db:migrate); running without duplicate protection`);
    }

    try {
      const result = await task(metadata);
      console.log(`${tag} done (scheduled ${scheduledAt.toISOString()})`, result);
      if (tracked) await db.update(scheduleRun).set({ finishedAt: new Date() }).where(eq(scheduleRun.executionId, executionId));
    } catch (e) {
      const message = (e instanceof Error ? e.message : String(e)).slice(0, 500);
      if (tracked) await db.update(scheduleRun).set({ finishedAt: new Date(), error: message }).where(eq(scheduleRun.executionId, executionId));
      throw e;
    } finally {
      if (tracked) await db.delete(scheduleRun).where(lt(scheduleRun.startedAt, new Date(Date.now() - KEEP_DAYS * 86_400_000)));
    }
  });
}
