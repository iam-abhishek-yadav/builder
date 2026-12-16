/**
 * Bit manipulation problems. Numbers are drawn as rows of bits (a grid view, decimal value in
 * the first column), or as a DP table for Counting Bits. One op = one number processed, or
 * one bit checked. Client-safe.
 */
import { defineProblem, fmtList, parseInt1, parseInts, Recorder, type AnyProblem, type ArrayView, type GridView, type TableView, type Tone, type Var } from "./types";

const WIDTH = 8;
const bin = (v: number, w = WIDTH) => v.toString(2).padStart(w, "0");

/** One row per number: its decimal value, then its bits. `hot` marks bit columns (0 = leftmost). */
function bitRows(rows: { label: string; value: number; tone?: Tone; hot?: Record<number, Tone> }[], vars: Var[], results?: GridView["results"], w = WIDTH): GridView {
  return {
    kind: "grid",
    cells: rows.map((row) => [
      { text: row.label, tone: row.tone ?? "idle" },
      ...[...bin(row.value, w)].map((b, k) => ({ text: b, tone: row.hot?.[k] ?? (b === "1" ? (row.tone ?? ("write" as Tone)) : "idle") })),
    ]),
    vars,
    results,
  };
}

const bitLegend = [
  { label: "1 bit", className: "border border-sky-500 bg-sky-500/20" },
  { label: "Result", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Changing now", className: "border border-viz-current bg-viz-current/15" },
];

/* ---------- Single Number ---------- */

const singleNumber = defineProblem<number[]>({
  slug: "single-number",
  name: "Single Number",
  code: [
    "procedure singleNumber(nums)",
    "  x ← 0",
    "  for each n in nums",
    "    x ← x XOR n  // a XOR a = 0, so pairs cancel out",
    "  return x  // only the single one is left",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one number processed (or one map entry checked). Both are O(n); XOR uses no extra memory.",
  presets: [
    { label: "[4, 1, 2, 1, 2]", input: [4, 1, 2, 1, 2] },
    { label: "[2, 2, 1]", input: [2, 2, 1] },
    { label: "Bigger numbers", input: [37, 101, 64, 37, 200, 64, 101] },
  ],
  inputHint: "numbers 0–255, every one twice except one, e.g. 4, 1, 2, 1, 2",
  parse(text) {
    const nums = parseInts(text, { min: 0, max: 255, minLen: 1, maxLen: 11 });
    if (typeof nums === "string") return nums;
    const counts = new Map<number, number>();
    for (const v of nums) counts.set(v, (counts.get(v) ?? 0) + 1);
    const singles = [...counts.values()].filter((c) => c === 1).length;
    if (singles !== 1 || [...counts.values()].some((c) => c > 2)) return "Every number must appear exactly twice, except one that appears once.";
    return nums;
  },
  format: (xs) => xs.join(", "),
  solve(nums) {
    const r = new Recorder();
    let x = 0;
    const done: string[] = [];
    r.push(1, "XOR compares bits: 1 where they differ, 0 where they match. A number XOR itself is 0, and XOR doesn't care about order, so XOR-ing everything cancels every pair.", bitRows([{ label: "x", value: 0, tone: "good" }], [{ label: "x", value: "0" }], { label: "processed", items: [] }));
    for (const n of nums) {
      r.ops++;
      const before = x;
      x ^= n;
      const flipped: Record<number, Tone> = {};
      for (let k = 0; k < WIDTH; k++) if (bin(before)[k] !== bin(x)[k]) flipped[k] = "active";
      done.push(String(n));
      r.push(3, `x = ${before} XOR ${n} = ${x}. Every bit where ${n} has a 1 flips in x.`, bitRows([{ label: String(n), value: n }, { label: "x", value: x, tone: "good", hot: flipped }], [{ label: "x", value: String(x) }], { label: "processed", items: [...done] }));
    }
    r.push(4, `Everything that appeared twice cancelled out: the single number is ${x}. O(n) time, O(1) memory.`, bitRows([{ label: "x", value: x, tone: "good" }], [{ label: "answer", value: String(x), tone: "good" }], { label: "processed", items: done }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "hash-map",
      label: "Count with a hash map",
      code: ["procedure singleNumber(nums)", "  count ← empty map", "  for each n: count[n] ← count[n] + 1", "  return the key with count 1"],
      run(nums) {
        const r = new Recorder();
        const counts = new Map<number, number>();
        const view = (hot?: number): ArrayView => ({
          kind: "array",
          cells: nums.map((v, i) => ({ value: String(v), tone: i === hot ? "active" : "idle" })),
          pointers: [],
          vars: [{ label: "map size", value: String(counts.size) }],
          map: { label: "count", entries: [...counts].map(([k, v]) => ({ key: String(k), value: String(v), tone: v === 1 ? ("good" as Tone) : undefined })) },
        });
        r.push(1, "Count every number.", view());
        nums.forEach((n, i) => {
          r.ops++;
          counts.set(n, (counts.get(n) ?? 0) + 1);
          r.push(2, `Count ${n}.`, view(i));
        });
        for (const [k, v] of counts) {
          r.ops++;
          if (v === 1) {
            r.push(3, `${k} appears once. Right answer, but the map holds ${counts.size} entries: O(n) memory.`, view());
            break;
          }
        }
        return { steps: r.steps };
      },
    },
  ],
  legend: bitLegend,
});

/* ---------- Number of 1 Bits ---------- */

const BITS16 = 16;

const hammingWeight = defineProblem<number>({
  slug: "number-of-1-bits",
  name: "Number of 1 Bits",
  code: [
    "procedure hammingWeight(n)",
    "  count ← 0",
    "  while n ≠ 0",
    "    n ← n AND (n − 1)  // clears the lowest 1 bit",
    "    count ← count + 1",
    "  return count",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one loop iteration. Brian Kernighan's trick loops once per 1 bit, not once per bit.",
  presets: [
    { label: "11 (1011)", input: 11 },
    { label: "Sparse: 32768", input: 32768 },
    { label: "Dense: 65535", input: 65535 },
  ],
  inputHint: "a number from 0 to 65535",
  parse: (text) => parseInt1(text, "n", 0, 65535),
  format: (n) => String(n),
  solve(n0) {
    const r = new Recorder();
    let n = n0;
    let count = 0;
    r.push(1, `n = ${n0} = ${bin(n0, BITS16)}. Subtracting 1 turns the lowest 1 bit into 0 and every 0 below it into 1. AND-ing with the original then wipes exactly that lowest 1 bit.`, bitRows([{ label: "n", value: n }], [{ label: "count", value: "0" }], undefined, BITS16));
    while (n !== 0) {
      r.ops++;
      const low = BITS16 - 1 - Math.log2(n & -n);
      r.push(3, `n − 1 = ${bin(n - 1, BITS16)}. n AND (n − 1) clears bit ${BITS16 - 1 - low}.`, bitRows([{ label: "n", value: n, hot: { [low]: "bad" } }, { label: "n−1", value: n - 1, tone: "dim" }], [{ label: "count", value: String(count) }], undefined, BITS16));
      n &= n - 1;
      count++;
      r.push(4, `n = ${n}; count = ${count}.`, bitRows([{ label: "n", value: n }], [{ label: "count", value: String(count), tone: "good" }], undefined, BITS16));
    }
    r.push(5, `n is 0: ${n0} has ${count} one bit${count === 1 ? "" : "s"}, found in ${count} step${count === 1 ? "" : "s"}.`, bitRows([{ label: "n₀", value: n0, tone: "good" }], [{ label: "count", value: String(count), tone: "good" }], undefined, BITS16));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "every-bit",
      label: "Check every bit",
      code: ["procedure hammingWeight(n)", "  count ← 0", "  repeat 16 times", "    count ← count + (n AND 1); n ← n >> 1", "  return count"],
      run(n0) {
        const r = new Recorder();
        let count = 0;
        r.push(1, "Look at the last bit, shift, repeat, for every bit position.", bitRows([{ label: "n", value: n0 }], [], undefined, BITS16));
        for (let k = 0; k < BITS16; k++) {
          r.ops++;
          const bit = (n0 >> k) & 1;
          count += bit;
          r.push(3, `Bit ${k} is ${bit}. count = ${count}.`, bitRows([{ label: "n", value: n0, hot: { [BITS16 - 1 - k]: bit ? "good" : "compare" } }], [{ label: "count", value: String(count) }], undefined, BITS16));
        }
        r.push(4, `${count}, after checking all ${BITS16} bits.`, bitRows([{ label: "n", value: n0 }], [{ label: "count", value: String(count) }], undefined, BITS16));
        return { steps: r.steps };
      },
    },
  ],
  legend: [...bitLegend.slice(0, 2), { label: "Bit being cleared", className: "border border-red-500 bg-red-500/15" }],
});

/* ---------- Counting Bits ---------- */

const countingBits = defineProblem<number>({
  slug: "counting-bits",
  name: "Counting Bits",
  code: [
    "procedure countBits(n)",
    "  bits[0] ← 0",
    "  for i = 1 to n",
    "    bits[i] ← bits[i >> 1] + (i AND 1)  // i without its last bit, plus that bit",
    "  return bits",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one cell filled (DP) or one bit checked (counting each number from scratch).",
  presets: [
    { label: "n = 5", input: 5 },
    { label: "n = 10", input: 10 },
    { label: "n = 15", input: 15 },
  ],
  inputHint: "n from 1 to 16",
  parse: (text) => parseInt1(text, "n", 1, 16),
  format: (n) => String(n),
  solve(n) {
    const r = new Recorder();
    const bits: (number | null)[] = Array(n + 1).fill(null);
    const w = bin(n, 1).length;
    const view = (extra: Partial<TableView>): TableView => ({
      kind: "table",
      rowLabels: ["binary", "1 bits"],
      colLabels: bits.map((_, i) => String(i)),
      values: [bits.map((_, i) => bin(i, w)), bits.map((b) => (b === null ? null : String(b)))],
      vars: [],
      ...extra,
    });
    bits[0] = 0;
    r.ops++;
    r.push(1, "0 has no 1 bits.", view({ current: [1, 0] }));
    for (let i = 1; i <= n; i++) {
      bits[i] = (bits[i >> 1] as number) + (i & 1);
      r.ops++;
      r.push(3, `${i} = ${bin(i, w)}. Shift it right to get ${i >> 1} (${bin(i >> 1, w)}), already counted: ${bits[i >> 1]}. Add back the bit that fell off (${i & 1}): ${bits[i]}.`, view({ current: [1, i], deps: [[1, i >> 1], [0, i]] }));
    }
    r.push(4, `Done: ${fmtList(bits as number[])}. One step per number, O(n), by reusing smaller answers.`, view({}));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "each",
      label: "Count each number from scratch",
      code: ["procedure countBits(n)", "  for i = 0 to n", "    count the 1 bits of i one by one"],
      run(n) {
        const r = new Recorder();
        const bits: (number | null)[] = Array(n + 1).fill(null);
        const w = bin(n, 1).length;
        const view = (extra: Partial<TableView>): TableView => ({ kind: "table", rowLabels: ["binary", "1 bits"], colLabels: bits.map((_, i) => String(i)), values: [bits.map((_, i) => bin(i, w)), bits.map((b) => (b === null ? null : String(b)))], vars: [], ...extra });
        r.push(1, "Count every number's bits separately.", view({}));
        for (let i = 0; i <= n; i++) {
          let c = 0;
          for (let v = i; v; v >>= 1) {
            r.ops++;
            c += v & 1;
          }
          if (!i) r.ops++;
          bits[i] = c;
          r.push(2, `${i}: ${c}, after checking ${Math.max(1, bin(i, 1).length)} bit${bin(i, 1).length === 1 ? "" : "s"}.`, view({ current: [1, i] }));
        }
        r.push(2, `Done after ${r.ops} bit checks: O(n log n).`, view({}));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Cell being filled", className: "border border-viz-current bg-viz-current/15" },
    { label: "Cells it's built from", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

/* ---------- Missing Number ---------- */

const missingNumber = defineProblem<number[]>({
  slug: "missing-number",
  name: "Missing Number",
  code: [
    "procedure missingNumber(nums)  // n numbers from 0..n, one missing",
    "  x ← n",
    "  for i = 0 to n − 1",
    "    x ← x XOR i XOR nums[i]",
    "  return x  // everything present cancelled out",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one number processed. Sorting first costs O(n log n).",
  presets: [
    { label: "[3, 0, 1]", input: [3, 0, 1] },
    { label: "[9, 6, 4, 2, 3, 5, 7, 0, 1]", input: [9, 6, 4, 2, 3, 5, 7, 0, 1] },
    { label: "Missing 0", input: [4, 2, 1, 3] },
  ],
  inputHint: "distinct numbers from 0..n with one missing, e.g. 3, 0, 1",
  parse(text) {
    const nums = parseInts(text, { min: 0, max: 15, minLen: 1, maxLen: 15 });
    if (typeof nums === "string") return nums;
    if (new Set(nums).size !== nums.length || nums.some((v) => v > nums.length)) return `Use ${nums.length} distinct numbers from 0 to ${nums.length}.`;
    return nums;
  },
  format: (xs) => xs.join(", "),
  solve(nums) {
    const r = new Recorder();
    const n = nums.length;
    let x = n;
    const used: string[] = [String(n)];
    r.push(1, `XOR together every index 0..${n} and every value. Each number that's present shows up twice (once as an index, once as a value) and cancels. Start with x = n = ${n}, the one index the loop doesn't cover.`, bitRows([{ label: "x", value: x, tone: "good" }], [{ label: "x", value: String(x) }], { label: "XOR-ed in", items: [...used] }, 4));
    for (let i = 0; i < n; i++) {
      r.ops++;
      x ^= i ^ nums[i];
      used.push(String(i), String(nums[i]));
      r.push(3, `x ^= ${i} (index) ^ ${nums[i]} (value): x = ${x}.`, bitRows([{ label: String(i), value: i, tone: "dim" }, { label: String(nums[i]), value: nums[i] }, { label: "x", value: x, tone: "good" }], [{ label: "x", value: String(x) }], { label: "XOR-ed in", items: [...used] }, 4));
    }
    r.push(4, `Only the missing number has no partner: it's ${x}. O(n) time, O(1) memory. (n(n+1)/2 − sum works too.)`, bitRows([{ label: "x", value: x, tone: "good" }], [{ label: "answer", value: String(x), tone: "good" }], undefined, 4));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "sort",
      label: "Sort, then scan",
      code: ["procedure missingNumber(nums)", "  sort nums", "  for i = 0 to n − 1", "    if nums[i] ≠ i: return i", "  return n"],
      run(nums) {
        const r = new Recorder();
        const sorted = [...nums].sort((a, b) => a - b);
        const n = nums.length;
        const cost = Math.max(1, Math.round(n * Math.log2(n)));
        r.ops += cost;
        const view = (hot?: number, tone: Tone = "compare"): ArrayView => ({ kind: "array", cells: sorted.map((v, i) => ({ value: String(v), tone: i === hot ? tone : "idle" })), pointers: [], vars: [] });
        r.push(1, `Sorting costs about n log n ≈ ${cost} comparisons.`, view());
        for (let i = 0; i < n; i++) {
          r.ops++;
          if (sorted[i] !== i) {
            r.push(3, `Position ${i} holds ${sorted[i]}: ${i} is missing.`, view(i, "bad"));
            return { steps: r.steps };
          }
          r.push(3, `Position ${i} holds ${i}.`, view(i));
        }
        r.push(4, `Every position matched: ${n} is missing.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: bitLegend,
});

export const bitProblems: Record<string, AnyProblem> = Object.fromEntries(
  [singleNumber, hammingWeight, countingBits, missingNumber].map((p) => [p.slug, p]),
);
