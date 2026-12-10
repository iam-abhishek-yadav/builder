import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { db } from "@/db";
import { reviewAnswer, reviewCard, type ReviewSource } from "@/db/schema";
import { recordEvent } from "@/lib/metrics/track";
import { reviewTags } from "@/lib/questions/tags";
import { isoDay, schedule, utcDayStart } from "./srs";

/**
 * Logs one answer and updates the card's schedule.
 *
 * - review: always reschedules the card (creating it if needed).
 * - inline / predict: answering on the page itself. Creates the card the first time, so the
 *   question joins the daily review, but doesn't reschedule an existing one: re-reading an
 *   article and clicking the same answer shouldn't count as spaced practice.
 */
export async function applyAnswer(input: { userId: string; cardKey: string; skill: string; correct: boolean; source: ReviewSource }) {
  const { userId, cardKey, skill, correct, source } = input;
  const now = new Date();
  const where = and(eq(reviewCard.userId, userId), eq(reviewCard.cardKey, cardKey));
  const [current] = await db.select().from(reviewCard).where(where).limit(1);

  let firstReviewToday = false;
  if (source === "review") {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(reviewAnswer)
      .where(and(eq(reviewAnswer.userId, userId), eq(reviewAnswer.source, "review"), gte(reviewAnswer.answeredAt, utcDayStart(now))));
    firstReviewToday = (row?.n ?? 0) === 0;
  }

  if (source === "review" || !current) {
    const next = schedule(current ?? null, correct, now);
    await db
      .insert(reviewCard)
      .values({ userId, cardKey, skill, ...next })
      .onConflictDoUpdate({ target: [reviewCard.userId, reviewCard.cardKey], set: { skill, ...next } });
  }
  await db.insert(reviewAnswer).values({ userId, cardKey, skill, correct, source, answeredAt: now });

  // One metrics event per person per review day.
  if (firstReviewToday) after(() => recordEvent({ kind: "review_done", userId, target: isoDay(now) }));
  updateTag(reviewTags.user(userId));
  return { added: !current };
}
