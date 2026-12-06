/** Helpers shared by every DSA visualizer (client-safe). */

/** Small seeded PRNG (mulberry32), so the first render matches on server and client. */
export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

/**
 * Race clock: the step to show at tick `tick`, given each step's running operation count
 * (non-decreasing). It is the latest step whose count has been reached.
 */
export function stepAtTick(ops: number[], tick: number) {
  if (tick <= 0) return 0;
  let lo = 0;
  let hi = ops.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ops[mid] <= tick) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
