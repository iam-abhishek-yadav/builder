/**
 * Search algorithms that record every step for the visualizer. Like the sorting engine, each
 * step is a full snapshot; `line` is a 0-based index into the pseudocode for the chosen mode.
 *
 * Client-safe: no server imports.
 */
import { randomSeed, rng } from "../shared";

export const searchingSlugs = ["linear-search", "binary-search", "jump-search", "interpolation-search", "exponential-search", "ternary-search"] as const;
export type SearchingSlug = (typeof searchingSlugs)[number];

export const searchingNames: Record<SearchingSlug, string> = {
  "linear-search": "Linear Search",
  "binary-search": "Binary Search",
  "jump-search": "Jump Search",
  "interpolation-search": "Interpolation Search",
  "exponential-search": "Exponential Search",
  "ternary-search": "Ternary Search",
};

/** Only linear and binary search have the first/last/lower-bound variants; the rest always find the value. */
export const hasModes = (slug: SearchingSlug) => slug === "linear-search" || slug === "binary-search";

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

const otherCode: Record<Exclude<SearchingSlug, "linear-search" | "binary-search">, string[]> = {
  "jump-search": [
    "procedure jumpSearch(a, target)",
    "  step = √n, prev = 0",
    "  while a[min(step, n) - 1] < target  // check each block's last value",
    "    prev = step; step = step + √n",
    "    if prev >= n: return -1",
    "  for i = prev to min(step, n) - 1  // scan inside the block",
    "    if a[i] == target: return i",
    "  return -1  // not found",
  ],
  "interpolation-search": [
    "procedure interpolationSearch(a, target)",
    "  lo = 0, hi = n - 1",
    "  while lo <= hi and a[lo] <= target <= a[hi]",
    "    pos = lo + (target - a[lo]) * (hi - lo) / (a[hi] - a[lo])",
    "    if a[pos] == target: return pos",
    "    if a[pos] < target: lo = pos + 1",
    "    else: hi = pos - 1",
    "  return -1  // not found",
  ],
  "exponential-search": [
    "procedure exponentialSearch(a, target)",
    "  if a[0] == target: return 0",
    "  bound = 1",
    "  while bound < n and a[bound] < target",
    "    bound = bound * 2  // 1, 2, 4, 8, …",
    "  lo = bound / 2, hi = min(bound, n - 1)",
    "  while lo <= hi  // binary search inside [lo, hi]",
    "    mid = (lo + hi) / 2",
    "    if a[mid] == target: return mid",
    "    if a[mid] < target: lo = mid + 1 else hi = mid - 1",
    "  return -1  // not found",
  ],
  "ternary-search": [
    "procedure ternarySearch(a, target)",
    "  lo = 0, hi = n - 1",
    "  while lo <= hi",
    "    m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3",
    "    if a[m1] == target: return m1",
    "    if a[m2] == target: return m2",
    "    if target < a[m1]: hi = m1 - 1  // first third",
    "    else if target > a[m2]: lo = m2 + 1  // last third",
    "    else: lo = m1 + 1, hi = m2 - 1  // middle third",
    "  return -1  // not found",
  ],
};

export function getSearchCode(slug: SearchingSlug, mode: SearchMode) {
  if (slug === "linear-search") return linearCode[mode];
  if (slug === "binary-search") return binaryCode[mode];
  return otherCode[slug];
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

/* ---------- Jump, interpolation, exponential and ternary search (find the value only) ---------- */

const checks = (k: number) => `${k} ${k === 1 ? "check" : "checks"}`;

function notFound(r: Recorder, line: number, target: number, pointers: Pointer[] = []) {
  r.push(line, `Nothing left where ${target} could be: it is not in the array (${checks(r.comparisons)}). Return -1.`, { range: null, pointers, done: { found: false, index: -1 } });
}

function found(r: Recorder, line: number, i: number, pointers: Pointer[]) {
  r.push(line, `Found it at index ${i} after ${checks(r.comparisons)}.`, { range: [i, i], pointers, answer: i, done: { found: true, index: i } });
}

function jump(r: Recorder, a: number[], target: number) {
  const n = a.length;
  const size = Math.max(1, Math.floor(Math.sqrt(n)));
  let prev = 0;
  let step = size;
  r.push(1, `Split the ${n} values into blocks of √${n} ≈ ${size}. Jump from block to block, checking only each block's last value.`, { range: [0, n - 1], pointers: [] });
  for (;;) {
    const last = Math.min(step, n) - 1;
    r.comparisons++;
    const below = a[last] < target;
    r.push(2, `Last value of block ${prev}–${last} is ${a[last]}. ${below ? `${a[last]} < ${target}, so ${target} isn't in this block: jump ahead.` : `${a[last]} ≥ ${target}, so if ${target} is anywhere, it's in this block.`}`, {
      range: span(prev, n - 1),
      pointers: [{ label: "jump", index: last }],
      probe: last,
    });
    if (!below) break;
    prev = step;
    step += size;
    if (prev >= n) return notFound(r, 4, target);
  }
  const end = Math.min(step, n) - 1;
  r.push(5, `Scan block ${prev}–${end} from the left.`, { range: [prev, end], pointers: [] });
  for (let i = prev; i <= end; i++) {
    r.comparisons++;
    const hit = a[i] === target;
    r.push(6, `Is a[${i}] = ${a[i]} equal to ${target}? ${hit ? "Yes." : a[i] > target ? "No, and it's already bigger: stop." : "No."}`, { range: [i, end], pointers: [{ label: "i", index: i }], probe: i });
    if (hit) return found(r, 6, i, [{ label: "i", index: i }]);
    if (a[i] > target) break;
  }
  notFound(r, 7, target);
}

function interpolation(r: Recorder, a: number[], target: number) {
  let lo = 0;
  let hi = a.length - 1;
  const ptrs = (pos?: number): Pointer[] => [{ label: "lo", index: lo }, ...(pos === undefined ? [] : [{ label: "pos", index: pos }]), { label: "hi", index: hi }];
  r.push(1, `Instead of the middle, guess where ${target} should be from the values at the ends, like opening a phone book near the right letter.`, { range: span(lo, hi), pointers: ptrs() });
  while (lo <= hi) {
    if (target < a[lo] || target > a[hi]) {
      r.push(2, `${target} is outside a[lo] = ${a[lo]} … a[hi] = ${a[hi]}, so it can't be here.`, { range: span(lo, hi), pointers: ptrs() });
      return notFound(r, 7, target, ptrs());
    }
    const pos = a[hi] === a[lo] ? lo : lo + Math.floor(((target - a[lo]) * (hi - lo)) / (a[hi] - a[lo]));
    r.push(3, a[hi] === a[lo] ? `Every value left is ${a[lo]}: check position ${lo}.` : `${target} is ${Math.round(((target - a[lo]) / (a[hi] - a[lo])) * 100)}% of the way from ${a[lo]} to ${a[hi]}, so probe position ${pos}.`, {
      range: span(lo, hi),
      pointers: ptrs(pos),
    });
    r.comparisons++;
    if (a[pos] === target) {
      r.push(4, `a[${pos}] = ${a[pos]}: that's the target.`, { range: span(lo, hi), pointers: ptrs(pos), probe: pos });
      return found(r, 4, pos, ptrs(pos));
    }
    if (a[pos] < target) {
      r.push(5, `a[${pos}] = ${a[pos]} < ${target}: the target is to the right.`, { range: span(lo, hi), pointers: ptrs(pos), probe: pos });
      lo = pos + 1;
    } else {
      r.push(6, `a[${pos}] = ${a[pos]} > ${target}: the target is to the left.`, { range: span(lo, hi), pointers: ptrs(pos), probe: pos });
      hi = pos - 1;
    }
  }
  notFound(r, 7, target, ptrs());
}

function exponential(r: Recorder, a: number[], target: number) {
  const n = a.length;
  r.comparisons++;
  r.push(1, `Check a[0] = ${a[0]} first.`, { range: [0, n - 1], pointers: [{ label: "0", index: 0 }], probe: 0 });
  if (a[0] === target) return found(r, 1, 0, []);
  let bound = 1;
  r.push(2, `Now double a bound until it passes ${target}: 1, 2, 4, 8… This finds a small range fast, even if the array's length is unknown.`, { range: [0, n - 1], pointers: [{ label: "bound", index: bound }] });
  while (bound < n) {
    r.comparisons++;
    const below = a[bound] < target;
    r.push(3, `a[${bound}] = ${a[bound]}. ${below ? `Still smaller than ${target}: double the bound.` : `${a[bound]} ≥ ${target}: the target is somewhere before here.`}`, {
      range: [Math.floor(bound / 2), n - 1],
      pointers: [{ label: "bound", index: bound }],
      probe: bound,
    });
    if (!below) break;
    bound *= 2;
  }
  let lo = Math.floor(bound / 2);
  let hi = Math.min(bound, n - 1);
  const ptrs = (mid?: number): Pointer[] => [{ label: "lo", index: lo }, ...(mid === undefined ? [] : [{ label: "mid", index: mid }]), { label: "hi", index: hi }];
  r.push(5, `Binary-search the range ${lo}–${hi}${bound >= n ? " (the bound ran off the end, so stop at the last index)" : ""}.`, { range: span(lo, hi), pointers: ptrs() });
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    r.comparisons++;
    if (a[mid] === target) {
      r.push(8, `a[${mid}] = ${a[mid]}: found it.`, { range: span(lo, hi), pointers: ptrs(mid), probe: mid });
      return found(r, 8, mid, ptrs(mid));
    }
    const right = a[mid] < target;
    r.push(9, `a[${mid}] = ${a[mid]} ${right ? "<" : ">"} ${target}: drop the ${right ? "left" : "right"} half.`, { range: span(lo, hi), pointers: ptrs(mid), probe: mid });
    if (right) lo = mid + 1;
    else hi = mid - 1;
  }
  notFound(r, 10, target, ptrs());
}

function ternary(r: Recorder, a: number[], target: number) {
  let lo = 0;
  let hi = a.length - 1;
  const ptrs = (m1?: number, m2?: number): Pointer[] => [
    { label: "lo", index: lo },
    ...(m1 === undefined ? [] : [{ label: "m1", index: m1 }]),
    ...(m2 === undefined || m2 === m1 ? [] : [{ label: "m2", index: m2 }]),
    { label: "hi", index: hi },
  ];
  r.push(1, `Split the range into three parts with two probes, and keep only the third that can hold ${target}.`, { range: span(lo, hi), pointers: ptrs() });
  while (lo <= hi) {
    const third = Math.floor((hi - lo) / 3);
    const m1 = lo + third;
    const m2 = hi - third;
    r.push(3, `m1 = ${m1}, m2 = ${m2}.`, { range: span(lo, hi), pointers: ptrs(m1, m2) });
    r.comparisons++;
    if (a[m1] === target) {
      r.push(4, `a[m1] = ${a[m1]}: found it.`, { range: span(lo, hi), pointers: ptrs(m1, m2), probe: m1 });
      return found(r, 4, m1, ptrs(m1, m2));
    }
    r.push(4, `a[m1] = ${a[m1]} isn't ${target}.`, { range: span(lo, hi), pointers: ptrs(m1, m2), probe: m1 });
    if (m2 !== m1) {
      r.comparisons++;
      if (a[m2] === target) {
        r.push(5, `a[m2] = ${a[m2]}: found it.`, { range: span(lo, hi), pointers: ptrs(m1, m2), probe: m2 });
        return found(r, 5, m2, ptrs(m1, m2));
      }
      r.push(5, `a[m2] = ${a[m2]} isn't ${target} either.`, { range: span(lo, hi), pointers: ptrs(m1, m2), probe: m2 });
    }
    if (target < a[m1]) {
      hi = m1 - 1;
      r.push(6, `${target} < ${a[m1]}: keep the first third.`, { range: span(lo, hi), pointers: ptrs() });
    } else if (target > a[m2]) {
      lo = m2 + 1;
      r.push(7, `${target} > ${a[m2]}: keep the last third.`, { range: span(lo, hi), pointers: ptrs() });
    } else {
      lo = m1 + 1;
      hi = m2 - 1;
      r.push(8, `${target} is between ${a[m1]} and ${a[m2]}: keep the middle third.`, { range: span(lo, hi), pointers: ptrs() });
    }
  }
  notFound(r, 9, target);
}

export function recordSearch(slug: SearchingSlug, a: number[], target: number, mode: SearchMode): SearchStep[] {
  const r = new Recorder();
  if (slug === "linear-search") linear(r, a, target, mode);
  else if (slug === "binary-search") binary(r, a, target, mode);
  else if (slug === "jump-search") jump(r, a, target);
  else if (slug === "interpolation-search") interpolation(r, a, target);
  else if (slug === "exponential-search") exponential(r, a, target);
  else ternary(r, a, target);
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
