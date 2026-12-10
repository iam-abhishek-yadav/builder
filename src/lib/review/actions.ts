"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { reviewCard } from "@/db/schema";
import { predictExplainers } from "@/lib/questions/predict-explainers";
import { cardKey, parseCardKey } from "@/lib/questions/targets";
import { consumeRate } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/session";
import { getCardAnswer, hasSolved } from "./queries";
import { applyAnswer } from "./record";
import type { ReviewAnswerInput, ReviewResult } from "./types";

/** Answers one account can send in an hour, across review and predict mode. */
const ANSWERS_PER_HOUR = 600;

/** Answers a card in the daily review. The server checks bank and pattern answers itself. */
export async function submitReview(key: string, input: ReviewAnswerInput): Promise<ReviewResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "Sign in to save your review." };
  if (typeof key !== "string" || key.length > 300 || !input || typeof input !== "object") return { ok: false, error: "Bad request" };
  if (!(await consumeRate(`review:${me.id}`, ANSWERS_PER_HOUR))) return { ok: false, error: "Too many answers. Take a break and come back." };

  const card = await getCardAnswer(key);
  if (!card) return { ok: false, error: "That card is no longer available." };

  let correct: boolean;
  let extra: { answer?: string; answerIndex?: number; explanation?: string } = {};
  if (card.type === "q") {
    if (!("choice" in input) || !Number.isInteger(input.choice)) return { ok: false, error: "Bad request" };
    correct = input.choice === card.answerIndex;
    extra = { answerIndex: card.answerIndex, answer: card.choices[card.answerIndex], explanation: card.explanation };
  } else if (card.type === "pattern") {
    if (!("choiceText" in input) || typeof input.choiceText !== "string") return { ok: false, error: "Bad request" };
    // Pattern cards exist only for problems the builder solved.
    if (!(await hasSolved(me.id, parseCardKey(key)!.id))) return { ok: false, error: "That card is no longer available." };
    correct = input.choiceText === card.answer;
    extra = { answer: card.answer };
  } else {
    // Predictions are generated and checked in the browser.
    if (!("correct" in input) || typeof input.correct !== "boolean") return { ok: false, error: "Bad request" };
    correct = input.correct;
  }

  await applyAnswer({ userId: me.id, cardKey: key, skill: card.skill, correct, source: "review" });
  const [saved] = await db
    .select({ box: reviewCard.box, dueAt: reviewCard.dueAt })
    .from(reviewCard)
    .where(and(eq(reviewCard.userId, me.id), eq(reviewCard.cardKey, key)))
    .limit(1);
  return { ok: true, correct, ...extra, box: saved?.box ?? 0, dueAt: (saved?.dueAt ?? new Date()).toISOString() };
}

/**
 * Records a prediction made in a visualizer's predict mode. The first one adds that
 * visualizer to the builder's daily review; later ones count toward history only.
 */
export async function recordPrediction(explainerKey: string, correct: boolean) {
  const me = await getCurrentUser();
  if (!me) return { ok: false as const };
  const e = typeof explainerKey === "string" ? predictExplainers[explainerKey] : undefined;
  if (!e || typeof correct !== "boolean") return { ok: false as const };
  if (!(await consumeRate(`review:${me.id}`, ANSWERS_PER_HOUR))) return { ok: false as const };
  const { added } = await applyAnswer({ userId: me.id, cardKey: cardKey.predict(explainerKey), skill: e.skill, correct, source: "predict" });
  return { ok: true as const, added };
}
