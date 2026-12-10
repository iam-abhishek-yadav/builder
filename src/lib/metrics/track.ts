import "server-only";

import { db } from "@/db";
import { usageEvent, type UsageEventKind } from "@/db/schema";

/**
 * Records one usage event for Studio → Metrics. Never throws: a lost event must not
 * break the action that caused it. Call it inside `after()` so the response isn't held.
 */
export async function recordEvent(event: {
  kind: UsageEventKind;
  userId?: string | null;
  visitorId?: string | null;
  target?: string | null;
}) {
  if (!event.userId && !event.visitorId) return;
  try {
    await db
      .insert(usageEvent)
      .values({
        kind: event.kind,
        userId: event.userId ?? null,
        visitorId: event.visitorId ?? null,
        target: event.target?.slice(0, 300) ?? null,
      })
      // Only the one-sign-up-per-user index can conflict.
      .onConflictDoNothing();
  } catch (err) {
    console.error("recordEvent failed", event.kind, err);
  }
}
