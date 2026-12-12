/**
 * "Predict the next step" for the sorting visualizers. Pure and client-safe.
 *
 * Swap-based sorts: a checkpoint is a step where two values are being compared (quick sort
 * compares one value with the pivot, its marker) and the next step is plain array work. The
 * question: what does the array look like after the next step?
 *
 * Merge sort: a checkpoint is a merge comparison between the fronts of the two halves. The
 * question: which value is written back next?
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

/** Merge sort: the two buffered values being compared, and where the next one is written. */
function mergeChoice(cur: SortStep, next: SortStep | undefined) {
  const b = cur.buffer;
  if (!b?.compare || b.compare.length !== 2 || !next?.moved?.length) return null;
  const [i, j] = b.compare;
  const left = b.values[i - b.offset];
  const right = b.values[j - b.offset];
  const slot = next.moved[0];
  // Equal fronts make both choices look right: skip them.
  if (left === null || right === null || left === undefined || right === undefined || left === right) return null;
  return { left, right, slot, written: next.array[slot] };
}

const isCheckpoint = (steps: SortStep[], k: number) => {
  const s = steps[k];
  if (pair(s) && plain(s) && plain(steps[k + 1])) return true;
  return mergeChoice(s, steps[k + 1]) !== null;
};

export function sortingCheckpoints(steps: SortStep[]): number[] {
  const out: number[] = [];
  let last = -SPACING;
  for (let k = 1; k < steps.length - 1 && out.length < MAX_CHECKPOINTS; k++) {
    if (k - last < SPACING || !isCheckpoint(steps, k)) continue;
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
  if (!cur || !next) return null;

  const merge = mergeChoice(cur, next);
  if (merge) {
    const options = [
      { value: String(merge.left), label: `${merge.left} (front of the left half)` },
      { value: String(merge.right), label: `${merge.right} (front of the right half)` },
    ];
    return {
      prompt: `Merging: the fronts of the two halves are ${merge.left} and ${merge.right}. Which value is written to position ${merge.slot} next?`,
      options: hash(`${k}:${merge.left}`) % 2 ? options.reverse() : options,
      answer: String(merge.written),
      explanation: next.note,
    };
  }

  const p = pair(cur);
  if (!p) return null;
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
