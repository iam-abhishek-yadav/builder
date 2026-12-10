/**
 * "Predict the next step" for the sorting visualizers. Pure and client-safe.
 *
 * A checkpoint is a step where two values are being compared (quick sort compares one value
 * with the pivot, its marker) and the next step is plain
 * array work (merge sort's buffer steps are skipped: their arrays hold stale copies). The
 * question: what does the array look like after the next step?
 */

import type { SortStep } from "@/lib/dsa/sorting/engine";
import { hash } from "@/lib/review/srs";
import type { PredictPuzzle } from "./types";

/** At least this many steps between two checkpoints, so a run isn't all questions. */
const SPACING = 5;
const MAX_CHECKPOINTS = 6;

const plain = (s: SortStep | undefined) => Boolean(s && !s.buffer && !s.empty?.length);

/** The two positions being compared, or null. */
function pair(s: SortStep): [number, number] | null {
  if (s.compare?.length === 2) return [s.compare[0], s.compare[1]];
  if (s.compare?.length === 1 && s.marker !== undefined && s.marker !== s.compare[0]) return [s.compare[0], s.marker];
  return null;
}

export function sortingCheckpoints(steps: SortStep[]): number[] {
  const out: number[] = [];
  let last = -SPACING;
  for (let k = 1; k < steps.length - 1 && out.length < MAX_CHECKPOINTS; k++) {
    const s = steps[k];
    if (!pair(s) || !plain(s) || !plain(steps[k + 1]) || k - last < SPACING) continue;
    out.push(k);
    last = k;
  }
  return out;
}

const show = (a: number[]) => `[${a.join(", ")}]`;
const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export function sortingPuzzle(steps: SortStep[], k: number): PredictPuzzle | null {
  const cur = steps[k];
  const next = steps[k + 1];
  const p = cur && pair(cur);
  if (!p || !next) return null;
  const [i, j] = p;

  const swapped = [...cur.array];
  [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
  const later = steps.slice(k + 2).find((s) => plain(s) && !same(s.array, next.array))?.array;

  const candidates = [next.array, cur.array, swapped, later].filter((a): a is number[] => Boolean(a));
  const unique: number[][] = [];
  for (const a of candidates) if (!unique.some((u) => same(u, a))) unique.push(a);
  if (unique.length < 2) return null;

  const options = unique.slice(0, 3).map((a) => ({
    value: show(a),
    label: same(a, cur.array) ? `No change: ${show(a)}` : show(a),
  }));
  // Fixed order per step, so the answer isn't always first.
  const shift = hash(`${k}:${show(cur.array)}`) % options.length;
  return {
    prompt: `Comparing ${cur.array[i]} and ${cur.array[j]}. What does the array look like after the next step?`,
    options: [...options.slice(shift), ...options.slice(0, shift)],
    answer: show(next.array),
    explanation: next.note,
  };
}
