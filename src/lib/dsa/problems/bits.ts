/**
 * Bit manipulation problems. Numbers are drawn as rows of bits (a grid view, decimal value in
 * the first column), or as a DP table for Counting Bits. One op = one number processed, or
 * one bit checked. Client-safe.
 */
import { defineProblem, fmtList, parseInt1, parseInts, Recorder, splitTwo, type AnyProblem, type ArrayView, type GridView, type TableView, type Tone, type Var } from "./types";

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

/* ---------- Sum of Two Integers ---------- */

const SUM_W = 9;

function parsePair(text: string, max: number): [number, number] | string {
  const nums = parseInts(text.replace(";", ","), { min: 0, max, minLen: 2, maxLen: 2 });
  return typeof nums === "string" ? `Give two numbers from 0 to ${max}, e.g. 5, 3` : [nums[0], nums[1]];
}

const sumOfTwo = defineProblem<[number, number]>({
  slug: "sum-of-two-integers",
  name: "Sum of Two Integers",
  code: [
    "procedure getSum(a, b)  // no + or − allowed",
    "  while b ≠ 0",
    "    carry ← (a AND b) << 1  // columns where both are 1 carry one place left",
    "    a ← a XOR b  // add every column, ignoring carries",
    "    b ← carry  // now add the carries the same way",
    "  return a",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one round of the loop (all columns at once) or one column added by hand. Rounds only repeat while carries keep rippling.",
  presets: [
    { label: "5 + 3", input: [5, 3] },
    { label: "No carries: 170 + 85", input: [170, 85] },
    { label: "Long carry: 255 + 1", input: [255, 1] },
    { label: "45 + 27", input: [45, 27] },
  ],
  inputHint: "two numbers from 0 to 255, e.g. 5, 3",
  parse: (text) => parsePair(text, 255),
  format: ([a, b]) => `${a}, ${b}`,
  solve([a0, b0]) {
    const r = new Recorder();
    let a = a0;
    let b = b0;
    const vars = (): Var[] => [{ label: "a", value: String(a) }, { label: "b", value: String(b) }];
    r.push(0, `Binary addition per column: 0 + 0 = 0, 1 + 0 = 1, and 1 + 1 = 0 carry 1. XOR gives the column sums; AND finds the columns that carry.`, bitRows([{ label: "a", value: a }, { label: "b", value: b }], vars(), undefined, SUM_W));
    while (b !== 0) {
      r.ops++;
      const carry = (a & b) << 1;
      const both: Record<number, Tone> = {};
      for (let k = 0; k < SUM_W; k++) if (((a & b) >> (SUM_W - 1 - k)) & 1) both[k] = "compare";
      r.push(2, `a AND b has a 1 wherever both numbers do: ${(a & b) === 0 ? "nowhere" : "those columns overflow"}. Shift left: carry = ${carry}.`, bitRows([{ label: "a", value: a, hot: both }, { label: "b", value: b, hot: both }, { label: "carry", value: carry, tone: "compare" }], vars(), undefined, SUM_W));
      a ^= b;
      b = carry;
      r.push(4, `a = a XOR b = ${a} (the sum without carries); b = carry = ${b}.${b ? " Carries left: go round again." : ""}`, bitRows([{ label: "a", value: a, tone: "good" }, { label: "b", value: b }], vars(), undefined, SUM_W));
    }
    r.push(5, `No carries left: ${a0} + ${b0} = ${a}, in ${r.ops} round${r.ops === 1 ? "" : "s"}.`, bitRows([{ label: "sum", value: a, tone: "good" }], [{ label: "answer", value: String(a), tone: "good" }], undefined, SUM_W));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "ripple",
      label: "Add column by column",
      code: ["procedure getSum(a, b)", "  carry ← 0", "  for each bit k, right to left", "    sum bit k ← a_k XOR b_k XOR carry", "    carry ← at least two of a_k, b_k, carry are 1"],
      run([a, b]) {
        const r = new Recorder();
        let carry = 0;
        let sum = 0;
        r.push(1, "Add one column at a time like on paper, every column, whether or not anything carries.", bitRows([{ label: "a", value: a }, { label: "b", value: b }, { label: "sum", value: 0, tone: "good" }], [{ label: "carry", value: "0" }], undefined, SUM_W));
        for (let k = 0; k < SUM_W; k++) {
          r.ops++;
          const x = (a >> k) & 1;
          const y = (b >> k) & 1;
          sum |= (x ^ y ^ carry) << k;
          carry = x + y + carry >= 2 ? 1 : 0;
          const col = { [SUM_W - 1 - k]: "active" as Tone };
          r.push(3, `Column ${k}: ${x} + ${y} + carry → bit ${(sum >> k) & 1}, carry ${carry}.`, bitRows([{ label: "a", value: a, hot: col }, { label: "b", value: b, hot: col }, { label: "sum", value: sum, tone: "good", hot: col }], [{ label: "carry", value: String(carry) }], undefined, SUM_W));
        }
        r.push(4, `${sum}, after visiting all ${SUM_W} columns.`, bitRows([{ label: "sum", value: sum, tone: "good" }], [{ label: "answer", value: String(sum), tone: "good" }], undefined, SUM_W));
        return { steps: r.steps };
      },
    },
  ],
  legend: [...bitLegend, { label: "Both 1: carries", className: "border border-amber-500 bg-amber-400/25" }],
});

/* ---------- Reverse Bits ---------- */

const REV_W = 16;

const reverseBits = defineProblem<number>({
  slug: "reverse-bits",
  name: "Reverse Bits",
  code: [
    "procedure reverseBits(n)  // 16 bits here; LeetCode uses 32",
    "  result ← 0",
    "  repeat 16 times",
    "    result ← (result << 1) OR (n AND 1)  // move n's last bit onto result's end",
    "    n ← n >> 1",
    "  return result",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one loop round (one bit moved) or one block swap. Swapping halves, then quarters, then pairs needs only log₂(16) = 4 rounds: the answer to 'what if it's called many times?'.",
  presets: [
    { label: "11 (1011)", input: 11 },
    { label: "1", input: 1 },
    { label: "43261 (LeetCode-ish)", input: 43261 },
  ],
  inputHint: "a number from 0 to 65535",
  parse: (text) => parseInt1(text, "n", 0, 65535),
  format: (n) => String(n),
  solve(n0) {
    const r = new Recorder();
    let n = n0;
    let result = 0;
    const vars = (): Var[] => [{ label: "result", value: String(result) }];
    r.push(1, "Pop bits off the right end of n and push them onto the right end of result. The first bit off n ends up furthest left in result.", bitRows([{ label: "n", value: n }, { label: "result", value: result, tone: "good" }], vars(), undefined, REV_W));
    for (let k = 0; k < REV_W; k++) {
      r.ops++;
      const bit = n & 1;
      result = (result << 1) | bit;
      r.push(3, `n's last bit is ${bit}. Shift result left and drop it in: result = ${result}.`, bitRows([{ label: "n", value: n, hot: { [REV_W - 1]: "active" } }, { label: "result", value: result, tone: "good", hot: { [REV_W - 1]: "active" } }], vars(), undefined, REV_W));
      n >>= 1;
    }
    r.push(5, `${n0} = ${bin(n0, REV_W)} reversed is ${bin(result, REV_W)} = ${result}. O(number of bits).`, bitRows([{ label: "n₀", value: n0 }, { label: "result", value: result, tone: "good" }], [{ label: "answer", value: String(result), tone: "good" }], undefined, REV_W));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "blocks",
      label: "Swap halves, then quarters…",
      code: [
        "procedure reverseBits(n)",
        "  n ← (n >> 8) OR (n << 8)  // swap the two bytes",
        "  n ← ((n AND 0xF0F0) >> 4) OR ((n AND 0x0F0F) << 4)  // swap nibbles",
        "  n ← ((n AND 0xCCCC) >> 2) OR ((n AND 0x3333) << 2)  // swap pairs",
        "  n ← ((n AND 0xAAAA) >> 1) OR ((n AND 0x5555) << 1)  // swap neighbours",
      ],
      run(n0) {
        const r = new Recorder();
        let n = n0;
        r.push(0, "Reversing is swapping the two halves, then swapping the halves inside each half, and so on down to single bits.", bitRows([{ label: "n", value: n }], [], undefined, REV_W));
        const rounds: [number, number, number, string][] = [
          [8, 0xff00, 0x00ff, "bytes"],
          [4, 0xf0f0, 0x0f0f, "nibbles"],
          [2, 0xcccc, 0x3333, "pairs"],
          [1, 0xaaaa, 0x5555, "neighbours"],
        ];
        rounds.forEach(([s, hi, lo, what], k) => {
          r.ops++;
          n = ((n & hi) >> s) | ((n & lo) << s);
          n &= 0xffff;
          r.push(k + 1, `Swap ${what} (blocks of ${s}): n = ${bin(n, REV_W)}.`, bitRows([{ label: "n", value: n, tone: "good" }], [], undefined, REV_W));
        });
        r.push(4, `Reversed in 4 rounds: ${n}.`, bitRows([{ label: "n", value: n, tone: "good" }], [{ label: "answer", value: String(n), tone: "good" }], undefined, REV_W));
        return { steps: r.steps };
      },
    },
  ],
  legend: [...bitLegend.slice(0, 2), { label: "Bit moving now", className: "border border-viz-current bg-viz-current/15" }],
});

/* ---------- Add Binary ---------- */

type BinPair = { a: string; b: string };

/** Columns: a label, then the bits right-aligned; `col` is counted from the right. */
function addRows(w: number, rows: { label: string; bits: string; tone?: Tone }[], col: number | null, vars: Var[], results?: GridView["results"]): GridView {
  return {
    kind: "grid",
    cells: rows.map((row) => {
      const padded = row.bits.padStart(w, " ");
      return [
        { text: row.label, tone: "idle" as Tone },
        ...[...padded].map((ch, k) => ({ text: ch.trim(), tone: (col !== null && w - 1 - k === col ? "active" : ch === "1" ? (row.tone ?? "write") : "idle") as Tone })),
      ];
    }),
    vars,
    results,
  };
}

const addBinary = defineProblem<BinPair>({
  slug: "add-binary",
  name: "Add Binary",
  code: [
    "procedure addBinary(a, b)",
    "  i ← len(a) − 1; j ← len(b) − 1; carry ← 0; out ← \"\"",
    "  while i ≥ 0 or j ≥ 0 or carry = 1",
    "    sum ← carry + (a[i] if i ≥ 0) + (b[j] if j ≥ 0)",
    "    out ← (sum mod 2) + out; carry ← sum div 2",
    "    i ← i − 1; j ← j − 1",
    "  return out",
  ],
  opsLabel: ["column", "columns"],
  raceHint: "Each tick is one column added. The rival redoes every column on each XOR-and-carry round.",
  presets: [
    { label: "11 + 1", input: { a: "11", b: "1" } },
    { label: "1010 + 1011", input: { a: "1010", b: "1011" } },
    { label: "Carry all the way: 111111111 + 1", input: { a: "111111111", b: "1" } },
  ],
  inputHint: "two binary strings, a ; b, e.g. 1010 ; 1011",
  parse(text) {
    const parts = splitTwo(text, "a ; b");
    if (typeof parts === "string") return parts;
    const [a, b] = parts;
    if (!/^[01]{1,12}$/.test(a) || !/^[01]{1,12}$/.test(b)) return "Use 1 to 12 binary digits (0 and 1) on each side.";
    if ((a.length > 1 && a[0] === "0") || (b.length > 1 && b[0] === "0")) return "No leading zeros, please.";
    return { a, b };
  },
  format: ({ a, b }) => `${a} ; ${b}`,
  solve({ a, b }) {
    const r = new Recorder();
    const w = Math.max(a.length, b.length) + 1;
    let i = a.length - 1;
    let j = b.length - 1;
    let carry = 0;
    let out = "";
    const carried = new Set<number>();
    const carriesText = () => Array.from({ length: w }, (_, k) => (carried.has(w - 1 - k) ? "1" : " ")).join("");
    const view = (col: number | null) =>
      addRows(w, [{ label: "carry", bits: carriesText(), tone: "compare" }, { label: "a", bits: a }, { label: "b", bits: b }, { label: "sum", bits: out, tone: "good" }], col, [{ label: "carry", value: String(carry) }, { label: "out", value: out || "\"\"" }]);
    r.push(1, "Line the numbers up on the right and add like on paper: two pointers walk from the last digit, with a carry between columns.", view(null));
    let col = 0;
    while (i >= 0 || j >= 0 || carry) {
      r.ops++;
      const x = i >= 0 ? Number(a[i]) : 0;
      const y = j >= 0 ? Number(b[j]) : 0;
      const sum = carry + x + y;
      r.push(3, `Column ${col}: carry ${carry} + ${i >= 0 ? x : "nothing"} + ${j >= 0 ? y : "nothing"} = ${sum}.`, view(col));
      out = String(sum % 2) + out;
      carry = sum >> 1;
      if (carry) carried.add(col + 1);
      r.push(4, `Write ${sum % 2}${carry ? ", carry 1 into the next column" : ", nothing to carry"}.`, view(col));
      i--;
      j--;
      col++;
    }
    r.push(6, `${a} + ${b} = ${out}. One pass over the longer string: O(max(m, n)).`, view(null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "xor-rounds",
      label: "XOR, then add the carries again",
      code: ["procedure addBinary(a, b)", "  while b has a 1", "    carry ← (a AND b) << 1  // every column", "    a ← a XOR b  // every column", "    b ← carry", "  return a"],
      run({ a: as, b: bs }) {
        const r = new Recorder();
        const w = Math.max(as.length, bs.length) + 1;
        let a = parseInt(as, 2);
        let b = parseInt(bs, 2);
        let rounds = 0;
        const str = (v: number) => (v ? v.toString(2) : "0");
        const view = () => addRows(w, [{ label: "a", bits: str(a), tone: "good" }, { label: "b", bits: str(b) }], null, [{ label: "rounds", value: String(rounds) }]);
        r.push(0, "The trick from Sum of Two Integers: XOR adds every column at once, AND finds the carries, repeat until no carries are left. Each round touches every column.", view());
        while (b) {
          r.ops += w;
          rounds++;
          const carry = (a & b) << 1;
          a ^= b;
          b = carry;
          r.push(4, `One round over all ${w} columns: a = ${str(a)}, carries = ${str(b)}.`, view());
        }
        r.push(5, `${str(a)}, after ${r.ops} column operations. A long carry chain means one round per carry: O(n²) at worst.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current column", className: "border border-viz-current bg-viz-current/15" },
    { label: "1 bit", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Carry", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Sum", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

export const bitProblems: Record<string, AnyProblem> = Object.fromEntries(
  [singleNumber, hammingWeight, countingBits, missingNumber, sumOfTwo, reverseBits, addBinary].map((p) => [p.slug, p]),
);
