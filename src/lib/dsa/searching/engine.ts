/**
 * Search algorithms that record every step for the visualizer. Like the sorting engine, each
 * step is a full snapshot; `line` is a 0-based index into the pseudocode for the chosen mode.
 *
 * Client-safe: no server imports.
 */
import { randomSeed, rng } from "../shared";

export const searchingSlugs = ["linear-search", "binary-search"] as const;
export type SearchingSlug = (typeof searchingSlugs)[number];

export const searchingNames: Record<SearchingSlug, string> = {
  "linear-search": "Linear Search",
  "binary-search": "Binary Search",
};

export function isSearchingSlug(s: string): s is SearchingSlug {
  return (searchingSlugs as readonly string[]).includes(s);
}

/** exact: any match · first/last: first/last occurrence · lower-bound: first index with a[i] >= target. */
export type SearchMode = "exact" | "first" | "last" | "lower-bound";

export const searchModes: { value: SearchMode; label: string; hint: string }[] = [
  { value: "exact", label: "Find the value", hint: "Return any index holding the target, or -1." },
  { value: "first", label: "First occurrence", hint: "Leftmost index holding the target, or -1." },
  { value: "last", label: "Last occurrence", hint: "Rightmost index holding the target, or -1." },
  { value: "lower-bound", label: "Lower bound", hint: "First index whose value is ≥ the target (where it would be inserted)." },
];

export type Pointer = { label: string; index: number };

export type SearchStep = {
  line: number;
  note: string;
  /** Inclusive range where the answer can still be; null once nothing is left. Bars outside are dimmed. */
  range: [number, number] | null;
  pointers: Pointer[];
  /** Index being compared with the target right now. */
  probe?: number;
  /** Best answer so far (first/last/lower bound), or the final answer. May be n (past the end) for lower bound. */
  answer?: number;
  /** Set on the final step. */
  done?: { found: boolean; index: number };
  comparisons: number;
};

class Recorder {
  steps: SearchStep[] = [];
  comparisons = 0;
  push(line: number, note: string, s: Omit<SearchStep, "line" | "note" | "comparisons">) {
    this.steps.push({ line, note, comparisons: this.comparisons, ...s });
  }
}

/* ---------- Pseudocode ---------- */

const linearCode: Record<SearchMode, string[]> = {
  exact: [
    "procedure linearSearch(a, target)",
    "  for i = 0 to n - 1",
    "    if a[i] == target",
    "      return i",
    "  return -1  // not found",
  ],
  first: [
    "procedure firstOccurrence(a, target)",
    "  for i = 0 to n - 1",
    "    if a[i] == target",
    "      return i  // the first match is the leftmost",
    "  return -1  // not found",
  ],
  last: [
    "procedure lastOccurrence(a, target)",
    "  for i = n - 1 down to 0",
    "    if a[i] == target",
    "      return i  // scanning from the right",
    "  return -1  // not found",
  ],
  "lower-bound": [
    "procedure lowerBound(a, target)  // a is sorted",
    "  for i = 0 to n - 1",
    "    if a[i] >= target",
    "      return i",
    "  return n  // target is bigger than everything",
  ],
};

const binaryCode: Record<SearchMode, string[]> = {
  exact: [
    "procedure binarySearch(a, target)",
    "  lo = 0, hi = n - 1",
    "  while lo <= hi",
    "    mid = (lo + hi) / 2",
    "    if a[mid] == target",
    "      return mid",
    "    else if a[mid] < target",
    "      lo = mid + 1  // target is to the right",
    "    else",
    "      hi = mid - 1  // target is to the left",
    "  return -1  // not found",
  ],
  first: [
    "procedure firstOccurrence(a, target)",
    "  lo = 0, hi = n - 1, ans = -1",
    "  while lo <= hi",
    "    mid = (lo + hi) / 2",
    "    if a[mid] == target",
    "      ans = mid; hi = mid - 1  // keep looking left",
    "    else if a[mid] < target",
    "      lo = mid + 1",
    "    else",
    "      hi = mid - 1",
    "  return ans",
  ],
  last: [
    "procedure lastOccurrence(a, target)",
    "  lo = 0, hi = n - 1, ans = -1",
    "  while lo <= hi",
    "    mid = (lo + hi) / 2",
    "    if a[mid] == target",
    "      ans = mid; lo = mid + 1  // keep looking right",
    "    else if a[mid] < target",
    "      lo = mid + 1",
    "    else",
    "      hi = mid - 1",
    "  return ans",
  ],
  "lower-bound": [
    "procedure lowerBound(a, target)",
    "  lo = 0, hi = n  // the answer is in [lo, hi]",
    "  while lo < hi",
    "    mid = (lo + hi) / 2",
    "    if a[mid] < target",
    "      lo = mid + 1  // mid is too small",
    "    else",
    "      hi = mid  // mid might be the answer",
    "  return lo  // first index with a[i] >= target",
  ],
};

export function getSearchCode(slug: SearchingSlug, mode: SearchMode) {
  return slug === "linear-search" ? linearCode[mode] : binaryCode[mode];
}

/* ---------- Algorithms ---------- */

const span = (lo: number, hi: number): [number, number] | null => (lo <= hi ? [lo, hi] : null);

function linear(r: Recorder, a: number[], target: number, mode: SearchMode) {
  const n = a.length;
  const fromRight = mode === "last";
  const isMatch = (v: number) => (mode === "lower-bound" ? v >= target : v === target);
  const want = mode === "lower-bound" ? `a value ≥ ${target}` : `${target}`;
  r.push(0, `Look for ${want} by checking every value ${fromRight ? "from the right" : "from the left"}, one at a time.`, {
    range: [0, n - 1],
    pointers: [],
  });
  for (let k = 0; k < n; k++) {
    const i = fromRight ? n - 1 - k : k;
    const remaining = fromRight ? span(0, i) : span(i, n - 1);
    r.comparisons++;
    const hit = isMatch(a[i]);
    r.push(2, `Is a[${i}] = ${a[i]} ${mode === "lower-bound" ? "≥" : "equal to"} ${target}? ${hit ? "Yes." : "No, move on."}`, {
      range: remaining,
      pointers: [{ label: "i", index: i }],
      probe: i,
    });
    if (hit) {
      r.push(3, `Found it at index ${i} after ${r.comparisons} ${r.comparisons === 1 ? "check" : "checks"}.`, {
        range: [i, i],
        pointers: [{ label: "i", index: i }],
        answer: i,
        done: { found: true, index: i },
      });
      return;
    }
  }
  if (mode === "lower-bound") {
    r.push(4, `Every value is smaller than ${target}, so the answer is n = ${n} (insert at the end).`, {
      range: null,
      pointers: [],
      answer: n,
      done: { found: true, index: n },
    });
  } else {
    r.push(4, `Checked all ${n} values: ${target} is not in the array. Return -1.`, { range: null, pointers: [], done: { found: false, index: -1 } });
  }
}

function binary(r: Recorder, a: number[], target: number, mode: SearchMode) {
  const n = a.length;
  if (mode === "lower-bound") return lowerBound(r, a, target);

  let lo = 0;
  let hi = n - 1;
  let ans = -1;
  const ptrs = (mid?: number): Pointer[] => [
    { label: "lo", index: lo },
    ...(mid === undefined ? [] : [{ label: "mid", index: mid }]),
    { label: "hi", index: hi },
  ];
  const answer = () => (ans >= 0 ? ans : undefined);
  r.push(1, `The array is sorted, so ${target} can only be between lo = 0 and hi = ${n - 1}.`, {
    range: span(lo, hi),
    pointers: ptrs(),
  });
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    r.push(3, `Look at the middle: mid = (${lo} + ${hi}) / 2 = ${mid}.`, { range: span(lo, hi), pointers: ptrs(mid), answer: answer() });
    r.comparisons++;
    const v = a[mid];
    if (v === target) {
      if (mode === "exact") {
        r.push(5, `a[${mid}] = ${v} is the target. Found it after ${r.comparisons} ${r.comparisons === 1 ? "check" : "checks"}.`, {
          range: [mid, mid],
          pointers: ptrs(mid),
          probe: mid,
          answer: mid,
          done: { found: true, index: mid },
        });
        return;
      }
      ans = mid;
      if (mode === "first") {
        r.push(5, `a[${mid}] = ${v} matches. Remember it, but an earlier copy may exist, so keep searching the left side.`, {
          range: span(lo, hi),
          pointers: ptrs(mid),
          probe: mid,
          answer: mid,
        });
        hi = mid - 1;
      } else {
        r.push(5, `a[${mid}] = ${v} matches. Remember it, but a later copy may exist, so keep searching the right side.`, {
          range: span(lo, hi),
          pointers: ptrs(mid),
          probe: mid,
          answer: mid,
        });
        lo = mid + 1;
      }
    } else if (v < target) {
      r.push(6, `${v} < ${target}, so the target can't be at mid or anywhere to its left.`, {
        range: span(lo, hi),
        pointers: ptrs(mid),
        probe: mid,
        answer: answer(),
      });
      lo = mid + 1;
      r.push(7, `Drop the left half: lo = ${lo}.`, { range: span(lo, hi), pointers: ptrs(), answer: answer() });
      continue;
    } else {
      r.push(8, `${v} > ${target}, so the target can't be at mid or anywhere to its right.`, {
        range: span(lo, hi),
        pointers: ptrs(mid),
        probe: mid,
        answer: answer(),
      });
      hi = mid - 1;
      r.push(9, `Drop the right half: hi = ${hi}.`, { range: span(lo, hi), pointers: ptrs(), answer: answer() });
      continue;
    }
    r.push(5, mode === "first" ? `Now hi = ${hi}.` : `Now lo = ${lo}.`, { range: span(lo, hi), pointers: ptrs(), answer: answer() });
  }
  const checks = `${r.comparisons} ${r.comparisons === 1 ? "check" : "checks"}`;
  if (ans >= 0) {
    r.push(10, `lo passed hi, so the search is over. The ${mode === "first" ? "first" : "last"} ${target} is at index ${ans} (${checks}).`, {
      range: [ans, ans],
      pointers: ptrs(),
      answer: ans,
      done: { found: true, index: ans },
    });
  } else {
    r.push(10, `lo passed hi, so nothing is left to search: ${target} is not in the array (${checks}). Return -1.`, {
      range: null,
      pointers: ptrs(),
      done: { found: false, index: -1 },
    });
  }
}

function lowerBound(r: Recorder, a: number[], target: number) {
  const n = a.length;
  let lo = 0;
  let hi = n;
  const ptrs = (mid?: number): Pointer[] => [
    { label: "lo", index: lo },
    ...(mid === undefined ? [] : [{ label: "mid", index: mid }]),
    { label: "hi", index: hi },
  ];
  // The answer lies in [lo, hi], where hi = n means "after the last value".
  r.push(1, `The answer is somewhere in [0, ${n}]. Index ${n} would mean "after the last value".`, { range: [lo, hi], pointers: ptrs() });
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    r.push(3, `mid = (${lo} + ${hi}) / 2 = ${mid}.`, { range: [lo, hi], pointers: ptrs(mid) });
    r.comparisons++;
    if (a[mid] < target) {
      r.push(4, `${a[mid]} < ${target}: mid is too small, and so is everything left of it.`, { range: [lo, hi], pointers: ptrs(mid), probe: mid });
      lo = mid + 1;
      r.push(5, `lo = ${lo}.`, { range: [lo, hi], pointers: ptrs() });
    } else {
      r.push(6, `${a[mid]} ≥ ${target}: mid could be the answer, but something further left might be too.`, {
        range: [lo, hi],
        pointers: ptrs(mid),
        probe: mid,
        answer: mid,
      });
      hi = mid;
      r.push(7, `hi = ${hi}.`, { range: [lo, hi], pointers: ptrs(), answer: mid });
    }
  }
  const where =
    lo === n
      ? `Every value is smaller than ${target}, so it would go at the end (index ${n}).`
      : a[lo] === target
        ? `a[${lo}] = ${a[lo]} is the first value ≥ ${target}.`
        : `${target} isn't in the array; it would be inserted at index ${lo}, before ${a[lo]}.`;
  r.push(8, `lo met hi at ${lo}. ${where} (${r.comparisons} ${r.comparisons === 1 ? "check" : "checks"})`, {
    range: [lo, lo],
    pointers: ptrs(),
    answer: lo,
    done: { found: true, index: lo },
  });
}

export function recordSearch(slug: SearchingSlug, a: number[], target: number, mode: SearchMode): SearchStep[] {
  const r = new Recorder();
  if (slug === "linear-search") linear(r, a, target, mode);
  else binary(r, a, target, mode);
  return r.steps;
}

/** Running comparison count per step: the race clock (one check per tick). */
export function checksPerStep(steps: SearchStep[]) {
  return steps.map((s) => s.comparisons);
}

/* ---------- Inputs ---------- */

export const MIN_SEARCH_SIZE = 4;
export const MAX_SEARCH_SIZE = 48;
export const MAX_TARGET = 999;

/**
 * Random values in 5–99 with a few duplicates (so first/last occurrence differ), in random
 * order; sort them for searches that need it. A value at ~60% of the sorted order is copied,
 * which makes it a good default target.
 */
export function makeSearchInput(size: number, seed = randomSeed()) {
  const rand = rng(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const sorted = Array.from({ length: size }, () => int(5, 99)).sort((x, y) => x - y);
  const p = Math.floor(size * 0.6);
  if (size >= 4) sorted[p + 1] = sorted[p];
  if (size >= 8) sorted[p - 1] = sorted[p];
  sorted.sort((x, y) => x - y);
  const target = sorted[p];
  const values = [...sorted];
  for (let i = values.length - 1; i > 0; i--) {
    const j = int(0, i);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return { values, target };
}

/** A value in 1–99 that isn't in `values` (or 100 if every one is). */
export function missingValue(values: number[]) {
  const present = new Set(values);
  const lo = Math.max(1, Math.min(...values) - 3);
  const hi = Math.min(99, Math.max(...values) + 3);
  const options: number[] = [];
  for (let v = lo; v <= hi; v++) if (!present.has(v)) options.push(v);
  return options.length ? options[Math.floor(Math.random() * options.length)] : 100;
}
