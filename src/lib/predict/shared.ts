/** Helpers shared by the puzzle builders. Pure and client-safe. */

import { hash } from "@/lib/review/srs";

/** Rotates options by a hash of `seed`, so the answer isn't always in the same place. */
export function rotate<T>(items: T[], seed: string): T[] {
  if (items.length === 0) return items;
  const shift = hash(seed) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

/**
 * Picks checkpoints: indices where `isCandidate` holds, at least `spacing` apart, at most `max`.
 * Spread over the whole run, so the questions aren't all at the start.
 */
export function spread(total: number, isCandidate: (k: number) => boolean, { spacing = 4, max = 6 } = {}): number[] {
  const all: number[] = [];
  for (let k = 0; k < total; k++) if (isCandidate(k)) all.push(k);
  if (all.length <= max) return thin(all, spacing);
  // Take evenly spaced candidates, then drop any that crowd the previous one.
  const picked = Array.from({ length: max * 2 }, (_, i) => all[Math.floor((i * all.length) / (max * 2))]);
  return thin([...new Set(picked)], spacing).slice(0, max);
}

function thin(ks: number[], spacing: number) {
  const out: number[] = [];
  for (const k of ks) if (!out.length || k - out[out.length - 1] >= spacing) out.push(k);
  return out;
}

export const letters = ["A", "B", "C", "D"];
