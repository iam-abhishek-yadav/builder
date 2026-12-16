/**
 * Binary search patterns beyond "find the value": rotated arrays, searching on the answer
 * (Koko), a matrix read as one sorted list, and the partition trick behind Median of Two
 * Sorted Arrays. Each races a linear rival. One op = one value (or pile) looked at.
 * Client-safe.
 */
import { defineProblem, fmtList, parseInt1, parseInts, Recorder, splitTwo, type AnyProblem, type ArrayView, type GridView, type Pointer, type Tone, type Var } from "./types";

function arr(values: (number | string)[], tones: Record<number, Tone>, pointers: Pointer[], vars: Var[], extra: Partial<ArrayView> = {}): ArrayView {
  return { kind: "array", cells: values.map((v, i) => ({ value: String(v), tone: tones[i] ?? "idle" })), pointers, vars, ...extra };
}

function dimOutside(n: number, lo: number, hi: number, extra: Record<number, Tone> = {}) {
  const t: Record<number, Tone> = {};
  for (let i = 0; i < n; i++) if (i < lo || i > hi) t[i] = "dim";
  return { ...t, ...extra };
}

const lohi = (lo: number, hi: number, mid?: number): Pointer[] => [
  { label: "lo", index: lo },
  ...(mid === undefined ? [] : [{ label: "mid", index: mid }]),
  { label: "hi", index: hi },
];

const bsLegend = [
  { label: "mid", className: "bg-viz-current" },
  { label: "Sorted half", className: "border border-sky-500 bg-sky-500/20" },
  { label: "Answer", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Ruled out", className: "border opacity-35" },
];

/** Linear scan rival shared by the array problems. */
function linearScan(nums: number[], hit: (v: number, i: number) => boolean, what: string) {
  const r = new Recorder();
  r.push(1, `Check every value from the left until ${what}.`, arr(nums, {}, [], []));
  for (let i = 0; i < nums.length; i++) {
    r.ops++;
    if (hit(nums[i], i)) {
      r.push(2, `Index ${i} (${nums[i]}): found after ${r.ops} checks.`, arr(nums, { [i]: "good" }, [{ label: "i", index: i }], []));
      return { steps: r.steps };
    }
    r.push(2, `Index ${i}: ${nums[i]}. Not it.`, arr(nums, { [i]: "compare" }, [{ label: "i", index: i }], []));
  }
  r.push(3, `Checked all ${nums.length} values.`, arr(nums, {}, [], []));
  return { steps: r.steps };
}

/** Rotates a sorted list so it starts at `k`. */
const rotate = (xs: number[], k: number) => [...xs.slice(k), ...xs.slice(0, k)];

function parseRotated(text: string) {
  const nums = parseInts(text, { min: -99, max: 99, minLen: 1, maxLen: 16 });
  if (typeof nums === "string") return nums;
  if (new Set(nums).size !== nums.length) return "Use distinct values.";
  // Sorted, or rising with exactly one drop and the end below the start.
  const drops = nums.filter((v, i) => i > 0 && v < nums[i - 1]).length;
  if (drops > 1 || (drops === 1 && nums[nums.length - 1] > nums[0])) return "That isn't a rotated sorted array: it should rise, drop once, then rise again, e.g. 4, 5, 6, 7, 0, 1, 2.";
  return nums;
}

/* ---------- Search in Rotated Sorted Array ---------- */

type RotInput = { nums: number[]; target: number };

const searchRotated = defineProblem<RotInput>({
  slug: "search-in-rotated-sorted-array",
  name: "Search in Rotated Sorted Array",
  code: [
    "procedure search(nums, target)",
    "  lo ← 0; hi ← n - 1",
    "  while lo <= hi",
    "    mid ← (lo + hi) / 2",
    "    if nums[mid] == target: return mid",
    "    if nums[lo] <= nums[mid]  // the left half is sorted",
    "      if nums[lo] <= target < nums[mid]: hi ← mid - 1",
    "      else: lo ← mid + 1",
    "    else  // the right half is sorted",
    "      if nums[mid] < target <= nums[hi]: lo ← mid + 1",
    "      else: hi ← mid - 1",
    "  return -1",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "[4, 5, 6, 7, 0, 1, 2], target 0", input: { nums: [4, 5, 6, 7, 0, 1, 2], target: 0 } },
    { label: "Target in the left part", input: { nums: rotate([2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35, 38, 41], 9), target: 8 } },
    { label: "Not there", input: { nums: [6, 7, 9, 12, 15, 1, 3, 4], target: 5 } },
  ],
  inputHint: "rotated sorted values ; target, e.g. 4, 5, 6, 7, 0, 1, 2 ; 0",
  parse(text) {
    const parts = splitTwo(text, "values ; target");
    if (typeof parts === "string") return parts;
    const nums = parseRotated(parts[0]);
    if (typeof nums === "string") return nums;
    const target = parseInt1(parts[1], "The target", -99, 99);
    if (typeof target === "string") return target;
    return { nums, target };
  },
  format: ({ nums, target }) => `${nums.join(", ")} ; ${target}`,
  solve({ nums, target }) {
    const r = new Recorder();
    const n = nums.length;
    let lo = 0;
    let hi = n - 1;
    const vars: Var[] = [{ label: "target", value: String(target) }];
    r.push(1, "A rotated array isn't sorted, but cut it anywhere and at least one of the two halves is. Check which, then ask whether the target lies inside that sorted half.", arr(nums, {}, lohi(lo, hi), vars));
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      r.ops++;
      if (nums[mid] === target) {
        r.push(4, `nums[${mid}] = ${target}: found it after ${r.ops} checks.`, arr(nums, dimOutside(n, lo, hi, { [mid]: "good" }), lohi(lo, hi, mid), vars));
        return { steps: r.steps };
      }
      const sorted: Record<number, Tone> = {};
      if (nums[lo] <= nums[mid]) {
        for (let i = lo; i < mid; i++) sorted[i] = "write";
        const loV = nums[lo];
        const inLeft = loV <= target && target < nums[mid];
        r.push(5, `nums[${mid}] = ${nums[mid]}. nums[lo] = ${nums[lo]} ≤ ${nums[mid]}, so the left half ${lo}–${mid} is sorted.`, arr(nums, dimOutside(n, lo, hi, { ...sorted, [mid]: "active" }), lohi(lo, hi, mid), vars));
        if (inLeft) hi = mid - 1;
        else lo = mid + 1;
        r.push(inLeft ? 6 : 7, inLeft ? `${target} is between ${loV} and ${nums[mid]}: it can only be in the sorted left half.` : `${target} isn't between ${loV} and ${nums[mid]}, so skip the left half.`, arr(nums, dimOutside(n, lo, hi), lohi(lo, hi), vars));
      } else {
        for (let i = mid + 1; i <= hi; i++) sorted[i] = "write";
        const inRight = nums[mid] < target && target <= nums[hi];
        r.push(8, `nums[${mid}] = ${nums[mid]} < nums[lo] = ${nums[lo]}, so the rotation point is on the left and the right half ${mid}–${hi} is sorted.`, arr(nums, dimOutside(n, lo, hi, { ...sorted, [mid]: "active" }), lohi(lo, hi, mid), vars));
        const edge = nums[hi];
        if (inRight) lo = mid + 1;
        else hi = mid - 1;
        r.push(inRight ? 9 : 10, inRight ? `${target} is between ${nums[mid]} and ${edge}: search the sorted right half.` : `${target} isn't between ${nums[mid]} and ${edge}, so skip the right half.`, arr(nums, dimOutside(n, lo, hi), lohi(lo, hi), vars));
      }
    }
    r.push(11, `Nothing left to search: ${target} isn't in the array (${r.ops} checks). Return -1.`, arr(nums, dimOutside(n, 1, 0), [], vars));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "linear",
      label: "Linear scan",
      code: ["procedure search(nums, target)", "  for i = 0 to n - 1", "    if nums[i] == target: return i", "  return -1"],
      run: ({ nums, target }) => linearScan(nums, (v) => v === target, `it finds ${target}`),
    },
  ],
  legend: bsLegend,
});

/* ---------- Find Minimum in Rotated Sorted Array ---------- */

const findMin = defineProblem<number[]>({
  slug: "find-minimum-in-rotated-sorted-array",
  name: "Find Minimum in Rotated Sorted Array",
  code: [
    "procedure findMin(nums)",
    "  lo ← 0; hi ← n - 1",
    "  while lo < hi",
    "    mid ← (lo + hi) / 2",
    "    if nums[mid] > nums[hi]: lo ← mid + 1  // the drop is to the right of mid",
    "    else: hi ← mid  // mid could be the minimum",
    "  return nums[lo]",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "[3, 4, 5, 1, 2]", input: [3, 4, 5, 1, 2] },
    { label: "Drop near the end", input: rotate([1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31], 3) },
    { label: "Not rotated", input: [11, 13, 15, 17] },
  ],
  inputHint: "rotated sorted values, e.g. 4, 5, 6, 7, 0, 1, 2",
  parse: parseRotated,
  format: (xs) => xs.join(", "),
  solve(nums) {
    const r = new Recorder();
    const n = nums.length;
    let lo = 0;
    let hi = n - 1;
    r.push(1, "The minimum is where the array drops. Compare mid with the last value of the range: that tells you which side the drop is on.", arr(nums, {}, lohi(lo, hi), []));
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      r.ops++;
      if (nums[mid] > nums[hi]) {
        r.push(4, `nums[${mid}] = ${nums[mid]} > nums[hi] = ${nums[hi]}: values can only drop between them, so the minimum is right of mid.`, arr(nums, dimOutside(n, lo, hi, { [mid]: "active", [hi]: "compare" }), lohi(lo, hi, mid), []));
        lo = mid + 1;
      } else {
        r.push(5, `nums[${mid}] = ${nums[mid]} ≤ nums[hi] = ${nums[hi]}: mid..hi is sorted, so the minimum is mid or to its left.`, arr(nums, dimOutside(n, lo, hi, { [mid]: "active", [hi]: "compare" }), lohi(lo, hi, mid), []));
        hi = mid;
      }
    }
    r.push(6, `lo met hi: the minimum is ${nums[lo]} at index ${lo}${lo ? `, which is also how far the array was rotated` : ""}. ${r.ops} checks.`, arr(nums, dimOutside(n, lo, lo, { [lo]: "good" }), lohi(lo, hi), []));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "linear",
      label: "Linear scan for the drop",
      code: ["procedure findMin(nums)", "  for i = 1 to n - 1", "    if nums[i] < nums[i - 1]: return nums[i]", "  return nums[0]"],
      run: (nums) => linearScan(nums, (v, i) => i > 0 && v < nums[i - 1], "the values drop"),
    },
  ],
  legend: bsLegend,
});

/* ---------- Koko Eating Bananas ---------- */

type KokoInput = { piles: number[]; h: number };

const hoursAt = (piles: number[], k: number) => piles.reduce((s, p) => s + Math.ceil(p / k), 0);

function kokoView(piles: number[], k: number | null, tried: { k: number; hours: number; ok: boolean }[], vars: Var[], at?: number): ArrayView {
  return arr(
    piles.map((p) => (k === null ? String(p) : `${p}·${Math.ceil(p / k)}h`)),
    at === undefined ? {} : { [at]: "active" },
    [],
    vars,
    { map: { label: "speeds tried → hours", entries: tried.map((t) => ({ key: `k=${t.k}`, value: `${t.hours}h`, tone: t.ok ? "good" : "bad" })) } },
  );
}

const koko = defineProblem<KokoInput>({
  slug: "koko-eating-bananas",
  name: "Koko Eating Bananas",
  code: [
    "procedure minEatingSpeed(piles, h)",
    "  lo ← 1; hi ← max(piles)  // the answer is in here",
    "  while lo < hi",
    "    k ← (lo + hi) / 2",
    "    hours ← sum of ceil(p / k) over the piles",
    "    if hours <= h: hi ← k  // fast enough; try slower",
    "    else: lo ← k + 1  // too slow",
    "  return lo",
  ],
  opsLabel: ["pile", "piles"],
  raceHint: "Each tick is one pile's hours worked out at some speed.",
  presets: [
    { label: "[3, 6, 7, 11], h = 8", input: { piles: [3, 6, 7, 11], h: 8 } },
    { label: "[30, 11, 23, 4, 20], h = 6", input: { piles: [30, 11, 23, 4, 20], h: 6 } },
    { label: "Lots of time", input: { piles: [30, 11, 23, 4, 20], h: 50 } },
  ],
  inputHint: "piles ; hours, e.g. 3, 6, 7, 11 ; 8",
  parse(text) {
    const parts = splitTwo(text, "piles ; hours");
    if (typeof parts === "string") return parts;
    const piles = parseInts(parts[0], { min: 1, max: 60, minLen: 1, maxLen: 8 });
    if (typeof piles === "string") return piles;
    const h = parseInt1(parts[1], "Hours", piles.length, 99);
    if (typeof h === "string") return `${h} (Koko needs at least an hour per pile.)`;
    return { piles, h };
  },
  format: ({ piles, h }) => `${piles.join(", ")} ; ${h}`,
  solve({ piles, h }) {
    const r = new Recorder();
    let lo = 1;
    let hi = Math.max(...piles);
    const tried: { k: number; hours: number; ok: boolean }[] = [];
    const vars = (k?: number): Var[] => [
      { label: "lo", value: String(lo) },
      { label: "hi", value: String(hi) },
      ...(k === undefined ? [] : [{ label: "k", value: String(k), tone: "accent" as const }]),
      { label: "h", value: String(h) },
    ];
    r.push(1, `Binary search on the answer, not on the array. Speed ${hi} (the biggest pile) always finishes in ${piles.length} hours; speed 1 is the slowest possible. And if a speed is fast enough, every faster one is too. That yes/no flip is what binary search finds.`, kokoView(piles, null, tried, vars()));
    while (lo < hi) {
      const k = Math.floor((lo + hi) / 2);
      for (let i = 0; i < piles.length; i++) {
        r.ops++;
        r.push(4, `At speed ${k}, pile ${piles[i]} takes ceil(${piles[i]} / ${k}) = ${Math.ceil(piles[i] / k)} h.`, kokoView(piles, k, tried, vars(k), i));
      }
      const hours = hoursAt(piles, k);
      const ok = hours <= h;
      tried.push({ k, hours, ok });
      if (ok) hi = k;
      else lo = k + 1;
      r.push(ok ? 5 : 6, ok ? `${hours} h ≤ ${h}: speed ${k} works. Maybe a slower one does too: hi = ${k}.` : `${hours} h > ${h}: too slow. lo = ${k + 1}.`, kokoView(piles, k, tried, vars(k)));
    }
    r.push(7, `lo met hi: ${lo} bananas an hour is the slowest speed that finishes in ${h} hours. ${tried.length} speeds tried, ${r.ops} piles looked at.`, kokoView(piles, lo, tried, vars()));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "linear",
      label: "Try every speed from 1 up",
      code: ["procedure minEatingSpeed(piles, h)", "  for k = 1 to max(piles)", "    if sum of ceil(p / k) <= h: return k"],
      run({ piles, h }) {
        const r = new Recorder();
        const tried: { k: number; hours: number; ok: boolean }[] = [];
        r.push(1, "Try speed 1, then 2, then 3… until one is fast enough.", kokoView(piles, null, tried, []));
        for (let k = 1; ; k++) {
          for (let i = 0; i < piles.length; i++) {
            r.ops++;
            r.push(2, `Speed ${k}: pile ${piles[i]} takes ${Math.ceil(piles[i] / k)} h.`, kokoView(piles, k, tried, [{ label: "k", value: String(k) }], i));
          }
          const hours = hoursAt(piles, k);
          tried.push({ k, hours, ok: hours <= h });
          if (hours <= h) {
            r.push(2, `Speed ${k} takes ${hours} h: done, after trying ${k} speeds.`, kokoView(piles, k, tried, []));
            return { steps: r.steps };
          }
        }
      },
    },
  ],
  legend: [
    { label: "Pile being timed", className: "bg-viz-current" },
    { label: "Fast enough", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Too slow", className: "border border-red-500 bg-red-500/15" },
  ],
});

/* ---------- Search a 2D Matrix ---------- */

type MatrixInput = { m: number[][]; target: number };

function matrixView(m: number[][], tones: Record<number, Tone>, vars: Var[]): GridView {
  const cols = m[0].length;
  return { kind: "grid", cells: m.map((row, i) => row.map((v, j) => ({ text: String(v), tone: tones[i * cols + j] ?? "idle" }))), vars };
}

const searchMatrix = defineProblem<MatrixInput>({
  slug: "search-a-2d-matrix",
  name: "Search a 2D Matrix",
  code: [
    "procedure searchMatrix(matrix, target)  // m rows × n cols",
    "  lo ← 0; hi ← m·n - 1  // read it as one sorted list",
    "  while lo <= hi",
    "    mid ← (lo + hi) / 2",
    "    v ← matrix[mid / n][mid mod n]",
    "    if v == target: return true",
    "    if v < target: lo ← mid + 1 else hi ← mid - 1",
    "  return false",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "LeetCode example, target 3", input: { m: [[1, 3, 5, 7], [10, 11, 16, 20], [23, 30, 34, 60]], target: 3 } },
    { label: "Target 34", input: { m: [[1, 3, 5, 7], [10, 11, 16, 20], [23, 30, 34, 60]], target: 34 } },
    { label: "5 × 5, not there", input: { m: [[2, 4, 6, 8, 10], [12, 14, 16, 18, 20], [22, 24, 26, 28, 30], [32, 34, 36, 38, 40], [42, 44, 46, 48, 50]], target: 33 } },
  ],
  inputHint: "rows separated by /, then ; target, e.g. 1 3 5 7 / 10 11 16 20 ; 3",
  parse(text) {
    const parts = splitTwo(text, "rows separated by / ; target");
    if (typeof parts === "string") return parts;
    const rows = parts[0].split("/").map((row) => parseInts(row, { min: -99, max: 99, minLen: 1, maxLen: 6 }));
    for (const row of rows) if (typeof row === "string") return row;
    const m = rows as number[][];
    if (m.length > 6) return "Use at most 6 rows.";
    if (m.some((row) => row.length !== m[0].length)) return "Every row needs the same number of values.";
    const flat = m.flat();
    if (flat.some((v, i) => i && v < flat[i - 1])) return "Each row must be sorted, and each row must start after the previous row ends.";
    const target = parseInt1(parts[1], "The target", -99, 99);
    if (typeof target === "string") return target;
    return { m, target };
  },
  format: ({ m, target }) => `${m.map((row) => row.join(" ")).join(" / ")} ; ${target}`,
  solve({ m, target }) {
    const r = new Recorder();
    const cols = m[0].length;
    const total = m.length * cols;
    let lo = 0;
    let hi = total - 1;
    const tones = (extra: Record<number, Tone> = {}) => {
      const t: Record<number, Tone> = {};
      for (let i = 0; i < total; i++) if (i < lo || i > hi) t[i] = "dim";
      return { ...t, ...extra };
    };
    const vars = (mid?: number): Var[] => [{ label: "lo", value: String(lo) }, { label: "hi", value: String(hi) }, ...(mid === undefined ? [] : [{ label: "mid", value: `${mid} → row ${Math.floor(mid / cols)}, col ${mid % cols}` }]), { label: "target", value: String(target) }];
    r.push(1, `Each row continues where the last one ended, so reading row by row gives one sorted list of ${total} values. Binary-search that list, turning an index into a cell with / and mod.`, matrixView(m, tones(), vars()));
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const v = m[Math.floor(mid / cols)][mid % cols];
      r.ops++;
      if (v === target) {
        r.push(5, `Index ${mid} is row ${Math.floor(mid / cols)}, column ${mid % cols}: ${v}. Found it after ${r.ops} checks.`, matrixView(m, tones({ [mid]: "good" }), vars(mid)));
        return { steps: r.steps };
      }
      r.push(4, `Index ${mid} is row ${Math.floor(mid / cols)}, column ${mid % cols}: ${v} ${v < target ? "<" : ">"} ${target}.`, matrixView(m, tones({ [mid]: "active" }), vars(mid)));
      if (v < target) lo = mid + 1;
      else hi = mid - 1;
      r.push(6, v < target ? `Drop everything up to index ${mid}.` : `Drop everything from index ${mid} on.`, matrixView(m, tones(), vars()));
    }
    r.push(7, `Nothing left: ${target} isn't in the matrix. O(log(m·n)) checks.`, matrixView(m, tones(), vars()));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "scan",
      label: "Scan every cell",
      code: ["procedure searchMatrix(matrix, target)", "  for each row", "    for each value v in the row", "      if v == target: return true", "  return false"],
      run({ m, target }) {
        const r = new Recorder();
        const cols = m[0].length;
        r.push(1, "Read the matrix cell by cell.", matrixView(m, {}, []));
        for (let i = 0; i < m.length * cols; i++) {
          r.ops++;
          const v = m[Math.floor(i / cols)][i % cols];
          r.push(3, `${v}${v === target ? ": found." : "."}`, matrixView(m, { [i]: v === target ? "good" : "compare" }, []));
          if (v === target) return { steps: r.steps };
        }
        r.push(4, "Not there, after reading every cell.", matrixView(m, {}, []));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "mid", className: "bg-viz-current" },
    { label: "Found", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Ruled out", className: "border opacity-35" },
  ],
});

/* ---------- Median of Two Sorted Arrays ---------- */

type MedianInput = { a: number[]; b: number[] };

function twoRows(a: number[], b: number[], cutA: number, cutB: number, extra: Record<string, Tone>, vars: Var[], results?: GridView["results"]): GridView {
  const width = Math.max(a.length, b.length);
  const row = (xs: number[], cut: number, name: "a" | "b") =>
    Array.from({ length: width }, (_, i) => (i < xs.length ? { text: String(xs[i]), tone: extra[`${name}${i}`] ?? (i < cut ? ("write" as Tone) : "idle") } : { text: "", tone: "dim" as Tone }));
  return { kind: "grid", cells: [row(a, cutA, "a"), row(b, cutB, "b")], vars, results };
}

const fmtSide = (x: number) => (x === -Infinity ? "−∞" : x === Infinity ? "∞" : String(x));

const median = defineProblem<MedianInput>({
  slug: "median-of-two-sorted-arrays",
  name: "Median of Two Sorted Arrays",
  code: [
    "procedure findMedian(A, B)  // A is the shorter array",
    "  half ← (m + n + 1) / 2; lo ← 0; hi ← m",
    "  while lo <= hi",
    "    i ← (lo + hi) / 2; j ← half - i  // take i from A, j from B",
    "    if A[i-1] > B[j]: hi ← i - 1  // took too many from A",
    "    else if B[j-1] > A[i]: lo ← i + 1  // took too few from A",
    "    else  // every left value ≤ every right value",
    "      return max of the lefts (odd total), or",
    "             (max left + min right) / 2 (even total)",
  ],
  opsLabel: ["partition", "partitions"],
  raceHint: "Each tick is one partition tried, or one value taken while merging.",
  presets: [
    { label: "[1, 3] and [2]", input: { a: [1, 3], b: [2] } },
    { label: "Even total", input: { a: [1, 2, 7, 9], b: [3, 4, 5, 6, 8, 10] } },
    { label: "Ranges far apart", input: { a: [10, 11, 12, 13, 14, 15], b: [1, 2, 3, 4, 5, 6, 7, 8, 9] } },
    { label: "Longer arrays", input: { a: [1, 4, 7, 20, 25, 30], b: [2, 3, 5, 6, 8, 9, 10, 11] } },
  ],
  inputHint: "sorted A ; sorted B, e.g. 1, 3 ; 2",
  parse(text) {
    const parts = splitTwo(text, "A ; B");
    if (typeof parts === "string") return parts;
    const lists = parts.map((p) => (p.trim() ? parseInts(p, { min: -99, max: 99, minLen: 0, maxLen: 10 }) : []));
    for (const l of lists) if (typeof l === "string") return l;
    const [a, b] = (lists as number[][]).map((l) => [...l].sort((x, y) => x - y));
    if (!a.length && !b.length) return "Give at least one value.";
    return { a, b };
  },
  format: ({ a, b }) => `${a.join(", ")} ; ${b.join(", ")}`,
  solve(input) {
    const r = new Recorder();
    const swapped = input.a.length > input.b.length;
    const [A, B] = swapped ? [input.b, input.a] : [input.a, input.b];
    const m = A.length;
    const n = B.length;
    const half = Math.floor((m + n + 1) / 2);
    let lo = 0;
    let hi = m;
    const vars = (i?: number, j?: number): Var[] => [
      { label: "lo", value: String(lo) },
      { label: "hi", value: String(hi) },
      ...(i === undefined ? [] : [{ label: "take", value: `${i} from A, ${j} from B` }]),
      { label: "left half size", value: String(half) },
    ];
    r.push(1, `${swapped ? "Swap so A is the shorter array. " : ""}The median splits all ${m + n} values into a left half of ${half} and a right half. Choose how many come from A (i); the rest of the left half (j = ${half} − i) comes from B. Binary-search i.`, twoRows(A, B, 0, 0, {}, vars()));
    while (lo <= hi) {
      const i = Math.floor((lo + hi) / 2);
      const j = half - i;
      r.ops++;
      const aL = i > 0 ? A[i - 1] : -Infinity;
      const aR = i < m ? A[i] : Infinity;
      const bL = j > 0 ? B[j - 1] : -Infinity;
      const bR = j < n ? B[j] : Infinity;
      const marks: Record<string, Tone> = {};
      if (i > 0) marks[`a${i - 1}`] = "compare";
      if (i < m) marks[`a${i}`] = "compare";
      if (j > 0) marks[`b${j - 1}`] = "compare";
      if (j < n) marks[`b${j}`] = "compare";
      r.push(3, `Try i = ${i}, j = ${j}. Left side ends with A: ${fmtSide(aL)}, B: ${fmtSide(bL)}; right side starts with A: ${fmtSide(aR)}, B: ${fmtSide(bR)}.`, twoRows(A, B, i, j, marks, vars(i, j)));
      if (aL > bR) {
        r.push(4, `${aL} (from A) > ${bR} (from B): a left value is bigger than a right one. Took too many from A.`, twoRows(A, B, i, j, { [`a${i - 1}`]: "bad", [`b${j}`]: "bad" }, vars(i, j)));
        hi = i - 1;
      } else if (bL > aR) {
        r.push(5, `${bL} (from B) > ${aR} (from A): took too few from A.`, twoRows(A, B, i, j, { [`b${j - 1}`]: "bad", [`a${i}`]: "bad" }, vars(i, j)));
        lo = i + 1;
      } else {
        const left = Math.max(aL, bL);
        const right = Math.min(aR, bR);
        const med = (m + n) % 2 ? left : (left + right) / 2;
        r.push((m + n) % 2 ? 7 : 8, `Every left value ≤ every right value: this is the median split. ${(m + n) % 2 ? `Odd total, so the median is the largest left value: ${left}.` : `Even total: (${left} + ${right}) / 2 = ${med}.`} Found after ${r.ops} partition${r.ops === 1 ? "" : "s"}, O(log min(m, n)).`, twoRows(A, B, i, j, {}, vars(i, j), { label: "Median", items: [String(med)] }));
        return { steps: r.steps };
      }
    }
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "merge",
      label: "Merge until the middle",
      code: ["procedure findMedian(A, B)", "  merge A and B like merge sort", "  stop once the middle value(s) come out", "  return the middle (or the average of the two)"],
      run({ a, b }) {
        const r = new Recorder();
        const total = a.length + b.length;
        const stop = Math.floor(total / 2);
        const out: number[] = [];
        let i = 0;
        let j = 0;
        const view = () => twoRows(a, b, i, j, {}, [{ label: "merged", value: fmtList(out) }]);
        r.push(1, "Merge from the front until the middle.", view());
        while (out.length <= stop) {
          r.ops++;
          if (j >= b.length || (i < a.length && a[i] <= b[j])) out.push(a[i++]);
          else out.push(b[j++]);
          r.push(1, `Take ${out[out.length - 1]}.`, view());
        }
        const med = total % 2 ? out[stop] : (out[stop - 1] + out[stop]) / 2;
        r.push(3, `Median: ${med}, after taking ${out.length} values: O(m + n).`, { ...view(), results: { label: "Median", items: [String(med)] } });
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "In the left half", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Values at the cut", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Cut is wrong here", className: "border border-red-500 bg-red-500/15" },
  ],
});

export const binarySearchProblems: Record<string, AnyProblem> = Object.fromEntries(
  [searchRotated, findMin, koko, searchMatrix, median].map((p) => [p.slug, p]),
);
