/**
 * Spaced repetition with Leitner boxes. Pure and client-safe.
 *
 * Box 0 means the last answer was wrong. A wrong answer drops the card to box 0 and brings it
 * back in 10 minutes (later in the same session, and certainly tomorrow). A right answer moves
 * it up one box, and each box waits longer: 1, 3, 7, 16, then 35 days.
 */

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const MAX_BOX = 5;
/** Days to wait after a right answer that lands the card in box 1…5. */
export const BOX_DAYS = [1, 3, 7, 16, 35] as const;
export const RETRY_MS = 10 * MINUTE;

/** Answers that make up a daily session (about 5 minutes). */
export const DAILY_GOAL = 10;
/** New cards introduced per day, so a big reading day doesn't bury the next week. */
export const NEW_PER_DAY = 6;

export type CardState = { box: number; reps: number; lapses: number };

export function schedule(card: CardState | null, correct: boolean, now = new Date()) {
  const prev = card ?? { box: 0, reps: 0, lapses: 0 };
  const box = correct ? Math.min(MAX_BOX, prev.box + 1) : 0;
  const dueAt = new Date(now.getTime() + (correct ? BOX_DAYS[box - 1] * DAY : RETRY_MS));
  return {
    box,
    dueAt,
    reps: prev.reps + 1,
    lapses: prev.lapses + (correct || !card ? 0 : 1),
    lastAnsweredAt: now,
  };
}

/** How well a card is known, 0–1. */
export const strength = (box: number) => Math.max(0, Math.min(MAX_BOX, box)) / MAX_BOX;

/** Cards a skill needs before its mastery can reach 100% (fewer if the bank has fewer). */
export const MASTERY_MIN_CARDS = 5;

/**
 * Mastery for one skill, 0–100: the average strength of the builder's cards, where a skill
 * with fewer than five cards counts the missing ones as unknown. `available` is how many cards
 * the skill could have, so a skill with only two questions in the bank can still reach 100%.
 */
export function masteryPercent(boxes: number[], available: number) {
  const floor = Math.max(1, Math.min(MASTERY_MIN_CARDS, Math.max(available, boxes.length)));
  const total = boxes.reduce((n, b) => n + strength(b), 0);
  return Math.round((100 * total) / Math.max(boxes.length, floor));
}

/** Midnight UTC that starts the day containing `d`. Review days and streaks are UTC days. */
export function utcDayStart(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Consecutive UTC days with at least one answer, ending today, or yesterday if today has no
 * answer yet (so the streak isn't shown as broken before the day's review).
 */
export function currentStreak(days: string[], now = new Date()) {
  const set = new Set(days);
  const day = utcDayStart(now);
  if (!set.has(isoDay(day))) day.setUTCDate(day.getUTCDate() - 1);
  let n = 0;
  while (set.has(isoDay(day))) {
    n++;
    day.setUTCDate(day.getUTCDate() - 1);
  }
  return n;
}

/** Small deterministic hash, for shuffles that stay the same all day. */
export function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededShuffle<T>(items: T[], seed: string, keyOf: (t: T) => string = String) {
  return [...items].sort((a, b) => hash(`${seed}:${keyOf(a)}`) - hash(`${seed}:${keyOf(b)}`));
}
