/**
 * Two pointers & sliding window problems: each records its clever solution and a brute-force
 * rival. One op = one pair/element checked (or one value moved, for the in-place problems).
 */
import {
  defineProblem,
  parseInt1,
  parseInts,
  Recorder,
  splitTwo,
  type AnyProblem,
  type ArrayView,
  type Pointer,
  type Tone,
  type Var,
} from "./types";

type Win = ArrayView["window"];

function arr(values: (number | string)[], tones: Record<number, Tone>, pointers: Pointer[], vars: Var[], window?: Win, bars?: boolean): ArrayView {
  return {
    kind: "array",
    cells: values.map((v, i) => ({ value: String(v), tone: tones[i] ?? "idle" })),
    pointers,
    vars,
    window,
    bars,
  };
}

/** Tones that dim everything outside [lo, hi]. */
function dimOutside(n: number, lo: number, hi: number, extra: Record<number, Tone> = {}) {
  const t: Record<number, Tone> = {};
  for (let i = 0; i < n; i++) if (i < lo || i > hi) t[i] = "dim";
  return { ...t, ...extra };
}

const legendBase = [
  { label: "Checking", className: "border border-amber-500 bg-amber-400/25" },
  { label: "Kept / in the window", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Changed", className: "border border-sky-500 bg-sky-500/20" },
  { label: "Repeat / dropped", className: "border border-red-500 bg-red-500/15" },
];

/* ---------- Two Sum II ---------- */

type PairInput = { nums: number[]; target: number };

const parseNumsAnd = (label: string, min: number, max: number) => (text: string) => {
  const parts = splitTwo(text, `numbers ; ${label}`);
  if (typeof parts === "string") return parts;
  const nums = parseInts(parts[0], { min: -99, max: 99, minLen: 2, maxLen: 16 });
  if (typeof nums === "string") return nums;
  const v = parseInt1(parts[1], label, min, max);
  if (typeof v === "string") return v;
  return { nums, v };
};

const twoSum = defineProblem<PairInput>({
  slug: "two-sum-sorted",
  name: "Two Sum II (sorted array)",
  code: [
    "procedure twoSum(nums, target)  // nums is sorted",
    "  l = 0, r = n - 1",
    "  while l < r",
    "    sum = nums[l] + nums[r]",
    "    if sum == target: return [l, r]",
    "    if sum < target: l = l + 1  // need a bigger sum",
    "    else: r = r - 1  // need a smaller sum",
    "  return none",
  ],
  opsLabel: ["pair", "pairs"],
  presets: [
    { label: "Example: target 9", input: { nums: [2, 7, 11, 15], target: 9 } },
    { label: "Longer: target 17", input: { nums: [1, 2, 3, 4, 6, 8, 9, 11, 14], target: 17 } },
    { label: "No pair exists", input: { nums: [1, 3, 5, 7, 9, 11, 13], target: 26 } },
  ],
  inputHint: "sorted numbers ; target, e.g. 2, 7, 11, 15 ; 9",
  parse(text) {
    const p = parseNumsAnd("target", -198, 198)(text);
    if (typeof p === "string") return p;
    return { nums: [...p.nums].sort((a, b) => a - b), target: p.v };
  },
  format: ({ nums, target }) => `${nums.join(", ")} ; ${target}`,
  solve({ nums, target }) {
    const r = new Recorder();
    const n = nums.length;
    let l = 0;
    let h = n - 1;
    const vars = (sum?: number): Var[] => [
      { label: "target", value: String(target) },
      ...(sum === undefined ? [] : [{ label: "sum", value: String(sum), tone: sum === target ? ("good" as const) : undefined }]),
    ];
    const ptrs = () => [
      { label: "L", index: l },
      { label: "R", index: h },
    ];
    r.push(1, "Start with the smallest value (L) and the largest (R).", arr(nums, {}, ptrs(), vars()));
    while (l < h) {
      const sum = nums[l] + nums[h];
      r.ops++;
      if (sum === target) {
        r.push(4, `${nums[l]} + ${nums[h]} = ${sum}. Found the pair at indices [${l}, ${h}] after ${r.ops} ${r.ops === 1 ? "pair" : "pairs"}.`, arr(nums, dimOutside(n, l, h, { [l]: "good", [h]: "good" }), ptrs(), vars(sum)));
        return { steps: r.steps };
      }
      r.push(3, `${nums[l]} + ${nums[h]} = ${sum}.`, arr(nums, dimOutside(n, l, h, { [l]: "compare", [h]: "compare" }), ptrs(), vars(sum)));
      if (sum < target) {
        r.push(5, `${sum} < ${target}: too small. ${nums[l]} can't pair with anything (R is already the biggest left), so move L right.`, arr(nums, dimOutside(n, l, h, { [l]: "bad" }), ptrs(), vars(sum)));
        l++;
      } else {
        r.push(6, `${sum} > ${target}: too big. ${nums[h]} can't pair with anything (L is already the smallest left), so move R left.`, arr(nums, dimOutside(n, l, h, { [h]: "bad" }), ptrs(), vars(sum)));
        h--;
      }
    }
    r.push(7, `L met R: no two values add up to ${target}.`, arr(nums, dimOutside(n, 1, 0), [], vars()));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (all pairs)",
      code: [
        "procedure twoSumBrute(nums, target)",
        "  for i = 0 to n - 1",
        "    for j = i + 1 to n - 1",
        "      if nums[i] + nums[j] == target",
        "        return [i, j]",
        "  return none",
      ],
      run({ nums, target }) {
        const r = new Recorder();
        const n = nums.length;
        r.push(1, "Try every pair (i, j).", arr(nums, {}, [], [{ label: "target", value: String(target) }]));
        for (let i = 0; i < n; i++)
          for (let j = i + 1; j < n; j++) {
            r.ops++;
            const sum = nums[i] + nums[j];
            const hit = sum === target;
            r.push(hit ? 4 : 3, `${nums[i]} + ${nums[j]} = ${sum}${hit ? ". Found it." : "."}`, arr(nums, { [i]: hit ? "good" : "compare", [j]: hit ? "good" : "compare" }, [{ label: "i", index: i }, { label: "j", index: j }], [{ label: "target", value: String(target) }, { label: "sum", value: String(sum) }]));
            if (hit) return { steps: r.steps };
          }
        r.push(5, "Tried every pair: none adds up to the target.", arr(nums, {}, [], [{ label: "target", value: String(target) }]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [...legendBase.slice(0, 2), { label: "Ruled out", className: "border opacity-35" }],
});

/* ---------- Container With Most Water ---------- */

const container = defineProblem<number[]>({
  slug: "container-with-most-water",
  name: "Container With Most Water",
  code: [
    "procedure maxArea(h)",
    "  l = 0, r = n - 1, best = 0",
    "  while l < r",
    "    area = min(h[l], h[r]) * (r - l)",
    "    best = max(best, area)",
    "    if h[l] < h[r]: l = l + 1  // the shorter wall limits the area",
    "    else: r = r - 1",
    "  return best",
  ],
  opsLabel: ["area", "areas"],
  presets: [
    { label: "Example", input: [1, 8, 6, 2, 5, 4, 8, 3, 7] },
    { label: "Tall walls inside", input: [1, 2, 4, 3, 6, 2, 9, 5, 7, 3] },
    { label: "Equal ends", input: [4, 3, 2, 1, 4] },
  ],
  inputHint: "wall heights, e.g. 1, 8, 6, 2, 5, 4, 8, 3, 7",
  parse: (text) => parseInts(text, { min: 0, max: 20, minLen: 2, maxLen: 16 }),
  format: (h) => h.join(", "),
  solve(h) {
    const r = new Recorder();
    const n = h.length;
    let l = 0;
    let rr = n - 1;
    let best = 0;
    let bestPair = "";
    const ptrs = () => [
      { label: "L", index: l },
      { label: "R", index: rr },
    ];
    const vars = (area?: number): Var[] => [
      ...(area === undefined ? [] : [{ label: "area", value: String(area) }]),
      { label: "best", value: bestPair ? `${best} ${bestPair}` : String(best), tone: "good" },
    ];
    r.push(1, "Start with the widest container: the first and last walls.", arr(h, {}, ptrs(), vars(), null, true));
    while (l < rr) {
      const level = Math.min(h[l], h[rr]);
      const area = level * (rr - l);
      r.ops++;
      const better = area > best;
      if (better) {
        best = area;
        bestPair = `(${l}, ${rr})`;
      }
      r.push(better ? 4 : 3, `Water level min(${h[l]}, ${h[rr]}) = ${level}, width ${rr - l}: area ${area}.${better ? " New best!" : ""}`, arr(h, dimOutside(n, l, rr, { [l]: "compare", [rr]: "compare" }), ptrs(), vars(area), { from: l, to: rr, tone: "water", level }, true));
      if (h[l] < h[rr]) {
        r.push(5, `The left wall (${h[l]}) is shorter. Any narrower container using it holds less, so drop it: move L right.`, arr(h, dimOutside(n, l, rr, { [l]: "bad" }), ptrs(), vars(), null, true));
        l++;
      } else {
        r.push(6, `The right wall (${h[rr]}) is ${h[l] === h[rr] ? "no taller" : "shorter"}. Drop it: move R left.`, arr(h, dimOutside(n, l, rr, { [rr]: "bad" }), ptrs(), vars(), null, true));
        rr--;
      }
    }
    r.push(7, `L met R. The most water is ${best}, between walls ${bestPair}.`, arr(h, {}, [], vars(), null, true));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (all pairs)",
      code: [
        "procedure maxAreaBrute(h)",
        "  best = 0",
        "  for i = 0 to n - 1",
        "    for j = i + 1 to n - 1",
        "      best = max(best, min(h[i], h[j]) * (j - i))",
        "  return best",
      ],
      run(h) {
        const r = new Recorder();
        let best = 0;
        r.push(1, "Try every pair of walls.", arr(h, {}, [], [], null, true));
        for (let i = 0; i < h.length; i++)
          for (let j = i + 1; j < h.length; j++) {
            r.ops++;
            const level = Math.min(h[i], h[j]);
            best = Math.max(best, level * (j - i));
            r.push(4, `Walls ${i} and ${j}: area ${level * (j - i)}.`, arr(h, { [i]: "compare", [j]: "compare" }, [{ label: "i", index: i }, { label: "j", index: j }], [{ label: "best", value: String(best), tone: "good" }], { from: i, to: j, tone: "water", level }, true));
          }
        r.push(5, `Tried every pair. The most water is ${best}.`, arr(h, {}, [], [{ label: "best", value: String(best), tone: "good" }], null, true));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Walls being measured", className: "bg-amber-400" },
    { label: "Wall dropped", className: "bg-red-500" },
    { label: "Water", className: "bg-sky-500/30" },
  ],
});

/* ---------- Remove Duplicates ---------- */

const removeDuplicates = defineProblem<number[]>({
  slug: "remove-duplicates",
  name: "Remove Duplicates from Sorted Array",
  code: [
    "procedure removeDuplicates(nums)  // sorted",
    "  k = 1  // nums[0..k-1] holds the unique values so far",
    "  for i = 1 to n - 1",
    "    if nums[i] != nums[k - 1]",
    "      nums[k] = nums[i]",
    "      k = k + 1",
    "  return k",
  ],
  opsLabel: ["step", "steps"],
  presets: [
    { label: "Example", input: [0, 0, 1, 1, 1, 2, 2, 3, 3, 4] },
    { label: "Short", input: [1, 1, 2] },
    { label: "Already unique", input: [1, 2, 3, 4, 5, 6] },
  ],
  inputHint: "numbers (sorted for you), e.g. 0, 0, 1, 1, 2",
  parse(text) {
    const nums = parseInts(text, { min: -99, max: 99, minLen: 1, maxLen: 16 });
    return typeof nums === "string" ? nums : [...nums].sort((a, b) => a - b);
  },
  format: (nums) => nums.join(", "),
  solve(input) {
    const a = [...input];
    const n = a.length;
    const r = new Recorder();
    let k = 1;
    const view = (i: number | null, extra: Record<number, Tone>, note?: Var) =>
      arr(a, { ...Object.fromEntries(Array.from({ length: k }, (_, x) => [x, "good" as Tone])), ...extra }, [{ label: "k", index: k }, ...(i === null ? [] : [{ label: "i", index: i }])].filter((p) => p.index < n), [{ label: "k (unique so far)", value: String(k), tone: "good" }, ...(note ? [note] : [])]);
    r.push(1, "nums[0] is always unique. k is where the next new value will be written.", view(null, {}));
    for (let i = 1; i < n; i++) {
      r.ops++;
      if (a[i] !== a[k - 1]) {
        r.push(3, `${a[i]} differs from the last unique value ${a[k - 1]}: it's new.`, view(i, { [i]: "compare", [k - 1]: "compare" }));
        a[k] = a[i];
        r.push(4, `Write ${a[i]} to position ${k}.`, view(i, { [k]: "write" }));
        k++;
      } else {
        r.push(3, `${a[i]} equals the last unique value: a duplicate, skip it.`, view(i, { [i]: "bad", [k - 1]: "compare" }));
      }
    }
    const done: Record<number, Tone> = {};
    for (let x = k; x < n; x++) done[x] = "dim";
    r.push(6, `Done in one pass: the first ${k} values are unique. Everything after them is leftover.`, view(null, done));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (shift on every duplicate)",
      code: [
        "procedure removeDuplicatesBrute(nums)",
        "  len = n, i = 1",
        "  while i < len",
        "    if nums[i] == nums[i - 1]",
        "      shift nums[i + 1 .. len - 1] one place left",
        "      len = len - 1",
        "    else",
        "      i = i + 1",
        "  return len",
      ],
      run(input) {
        const a = [...input];
        const r = new Recorder();
        let len = a.length;
        let i = 1;
        const view = (t: Record<number, Tone>) => {
          const tones: Record<number, Tone> = { ...t };
          for (let x = len; x < a.length; x++) tones[x] = "dim";
          return arr(a, tones, [{ label: "i", index: i }].filter((p) => p.index < a.length), [{ label: "len", value: String(len) }]);
        };
        r.push(1, "Whenever two neighbours match, shift everything after them left.", view({}));
        while (i < len) {
          r.ops++;
          if (a[i] === a[i - 1]) {
            r.push(3, `${a[i]} repeats: shift the rest left.`, view({ [i]: "bad", [i - 1]: "compare" }));
            for (let x = i; x < len - 1; x++) {
              a[x] = a[x + 1];
              r.ops++;
            }
            len--;
            r.push(4, `Shifted ${Math.max(0, len - i)} values one place left.`, view({ [i]: "write" }));
          } else {
            r.push(7, `${a[i]} is new, move on.`, view({ [i]: "good" }));
            i++;
          }
        }
        r.push(8, `Done: ${len} unique values, but every shift cost extra moves.`, view({}));
        return { steps: r.steps };
      },
    },
  ],
  legend: [...legendBase, { label: "Leftover", className: "border opacity-35" }],
});

/* ---------- Move Zeroes ---------- */

const moveZeroes = defineProblem<number[]>({
  slug: "move-zeroes",
  name: "Move Zeroes",
  code: [
    "procedure moveZeroes(nums)",
    "  k = 0  // next place for a non-zero",
    "  for i = 0 to n - 1",
    "    if nums[i] != 0",
    "      swap(nums[k], nums[i])",
    "      k = k + 1",
  ],
  opsLabel: ["step", "steps"],
  presets: [
    { label: "Example", input: [0, 1, 0, 3, 12] },
    { label: "Many zeroes", input: [0, 0, 0, 4, 5, 1, 0, 2] },
    { label: "Zeroes at the end", input: [1, 2, 3, 0, 0] },
  ],
  inputHint: "numbers, e.g. 0, 1, 0, 3, 12",
  parse: (text) => parseInts(text, { min: -99, max: 99, minLen: 1, maxLen: 16 }),
  format: (nums) => nums.join(", "),
  solve(input) {
    const a = [...input];
    const r = new Recorder();
    let k = 0;
    const view = (i: number | null, extra: Record<number, Tone>) =>
      arr(a, { ...Object.fromEntries(Array.from({ length: k }, (_, x) => [x, "good" as Tone])), ...extra }, [{ label: "k", index: k }, ...(i === null ? [] : [{ label: "i", index: i }])].filter((p) => p.index < a.length), [{ label: "non-zeroes placed", value: String(k), tone: "good" }]);
    r.push(1, "k marks where the next non-zero belongs. i reads every value once.", view(null, {}));
    for (let i = 0; i < a.length; i++) {
      r.ops++;
      if (a[i] !== 0) {
        r.push(3, `${a[i]} isn't zero: it belongs at position ${k}.`, view(i, { [i]: "compare" }));
        [a[k], a[i]] = [a[i], a[k]];
        r.push(4, k === i ? `It's already there.` : `Swap it with the zero at ${k}.`, view(i, { [k]: "write", [i]: "write" }));
        k++;
      } else {
        r.push(3, "A zero: leave it; a later non-zero will swap with it.", view(i, { [i]: "bad" }));
      }
    }
    r.push(2, `Done in one pass: ${k} non-zeroes kept their order, zeroes are at the end.`, view(null, {}));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (bubble zeroes right)",
      code: [
        "procedure moveZeroesBrute(nums)",
        "  repeat",
        "    swapped = false",
        "    for i = 0 to n - 2",
        "      if nums[i] == 0 and nums[i + 1] != 0",
        "        swap(nums[i], nums[i + 1]); swapped = true",
        "  until not swapped",
      ],
      run(input) {
        const a = [...input];
        const r = new Recorder();
        r.push(1, "Keep sweeping, swapping any zero with a non-zero on its right.", arr(a, {}, [], []));
        let swapped = true;
        let pass = 0;
        while (swapped) {
          swapped = false;
          pass++;
          for (let i = 0; i < a.length - 1; i++) {
            r.ops++;
            if (a[i] === 0 && a[i + 1] !== 0) {
              [a[i], a[i + 1]] = [a[i + 1], a[i]];
              swapped = true;
              r.push(5, `Pass ${pass}: swap the zero right.`, arr(a, { [i]: "write", [i + 1]: "write" }, [{ label: "i", index: i }], [{ label: "pass", value: String(pass) }]));
            } else {
              r.push(4, `Pass ${pass}: nothing to swap here.`, arr(a, { [i]: "compare", [i + 1]: "compare" }, [{ label: "i", index: i }], [{ label: "pass", value: String(pass) }]));
            }
          }
        }
        r.push(6, `A pass with no swaps: done after ${pass} passes.`, arr(a, {}, [], []));
        return { steps: r.steps };
      },
    },
  ],
  legend: legendBase,
});

/* ---------- Max sum of a window of size k ---------- */

type WindowInput = { nums: number[]; k: number };

const maxSumWindow = defineProblem<WindowInput>({
  slug: "max-sum-subarray-k",
  name: "Max Sum Subarray of Size k",
  code: [
    "procedure maxSumWindow(nums, k)",
    "  sum = nums[0] + ... + nums[k - 1]",
    "  best = sum",
    "  for i = k to n - 1",
    "    sum = sum + nums[i] - nums[i - k]  // add the new value, drop the old",
    "    best = max(best, sum)",
    "  return best",
  ],
  opsLabel: ["addition", "additions"],
  presets: [
    { label: "k = 3", input: { nums: [2, 1, 5, 1, 3, 2, 9, 1, 4], k: 3 } },
    { label: "k = 4", input: { nums: [1, 4, 2, 10, 23, 3, 1, 0, 20], k: 4 } },
    { label: "With negatives, k = 3", input: { nums: [-1, 3, -2, 5, 3, -5, 2, 2], k: 3 } },
  ],
  inputHint: "numbers ; k, e.g. 2, 1, 5, 1, 3, 2 ; 3",
  parse(text) {
    const p = parseNumsAnd("k", 1, 16)(text);
    if (typeof p === "string") return p;
    if (p.v > p.nums.length) return "k can't be bigger than the number of values.";
    return { nums: p.nums, k: p.v };
  },
  format: ({ nums, k }) => `${nums.join(", ")} ; ${k}`,
  solve({ nums, k }) {
    const r = new Recorder();
    const n = nums.length;
    let sum = 0;
    for (let j = 0; j < k; j++) {
      sum += nums[j];
      r.ops++;
      r.push(1, `Build the first window: add ${nums[j]}, sum = ${sum}.`, arr(nums, { [j]: "write" }, [], [{ label: "sum", value: String(sum) }], { from: 0, to: j, tone: "ok" }));
    }
    let best = sum;
    let bestAt = 0;
    const vars = (): Var[] => [
      { label: "sum", value: String(sum) },
      { label: "best", value: `${best} at [${bestAt}..${bestAt + k - 1}]`, tone: "good" },
    ];
    r.push(2, `The first window sums to ${sum}. That's the best so far.`, arr(nums, {}, [], vars(), { from: 0, to: k - 1, tone: "ok" }));
    for (let i = k; i < n; i++) {
      sum += nums[i] - nums[i - k];
      r.ops += 2;
      const better = sum > best;
      if (better) {
        best = sum;
        bestAt = i - k + 1;
      }
      r.push(better ? 5 : 4, `Slide right: add ${nums[i]}, drop ${nums[i - k]}. sum = ${sum}.${better ? " New best!" : ""}`, arr(nums, { [i]: "write", [i - k]: "bad" }, [{ label: "i", index: i }], vars(), { from: i - k + 1, to: i, tone: "ok" }));
    }
    r.push(6, `The best window is [${bestAt}..${bestAt + k - 1}] with sum ${best}. Each slide cost 2 operations instead of ${k}.`, arr(nums, {}, [], vars(), { from: bestAt, to: bestAt + k - 1, tone: "ok" }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (re-add every window)",
      code: [
        "procedure maxSumBrute(nums, k)",
        "  best = -infinity",
        "  for i = 0 to n - k",
        "    sum = 0",
        "    for j = i to i + k - 1",
        "      sum = sum + nums[j]",
        "    best = max(best, sum)",
        "  return best",
      ],
      run({ nums, k }) {
        const r = new Recorder();
        let best = -Infinity;
        r.push(1, "Add up every window from scratch.", arr(nums, {}, [], []));
        for (let i = 0; i + k <= nums.length; i++) {
          let sum = 0;
          for (let j = i; j < i + k; j++) {
            sum += nums[j];
            r.ops++;
            r.push(5, `Window starting at ${i}: add ${nums[j]}, sum = ${sum}.`, arr(nums, { [j]: "write" }, [{ label: "i", index: i }, { label: "j", index: j }], [{ label: "sum", value: String(sum) }, { label: "best", value: String(best === -Infinity ? "–" : best), tone: "good" }], { from: i, to: i + k - 1, tone: "ok" }));
          }
          best = Math.max(best, sum);
        }
        r.push(7, `The best sum is ${best}.`, arr(nums, {}, [], [{ label: "best", value: String(best), tone: "good" }]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Added", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Dropped", className: "border border-red-500 bg-red-500/15" },
    { label: "Window", className: "bg-emerald-500/15" },
  ],
});

/* ---------- Longest substring without repeating characters ---------- */

/** Error message for a bad text input, or null. */
function textError(s: string, min: number, max: number, label: string) {
  if (s.length < min || s.length > max) return `${label} must be ${min}–${max} characters.`;
  if (/\s/.test(s)) return `${label} can't contain spaces.`;
  return null;
}

const longestSubstring = defineProblem<{ s: string }>({
  slug: "longest-substring-without-repeating-characters",
  name: "Longest Substring Without Repeating Characters",
  code: [
    "procedure lengthOfLongestSubstring(s)",
    "  last = empty map, l = 0, best = 0",
    "  for r = 0 to n - 1",
    "    if s[r] in last and last[s[r]] >= l",
    "      l = last[s[r]] + 1  // jump past the earlier copy",
    "    last[s[r]] = r",
    "    best = max(best, r - l + 1)",
    "  return best",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "abcabcbb", input: { s: "abcabcbb" } },
    { label: "pwwkew", input: { s: "pwwkew" } },
    { label: "dvdfabcxa", input: { s: "dvdfabcxa" } },
    { label: "bbbbb", input: { s: "bbbbb" } },
  ],
  inputHint: "a string, e.g. abcabcbb",
  // Wrapped in an object: a bare string result would read as a parse error.
  parse: (text) => textError(text.trim(), 1, 24, "The string") ?? { s: text.trim() },
  format: ({ s }) => s,
  solve({ s }) {
    const r = new Recorder();
    const chars = [...s];
    const last = new Map<string, number>();
    let l = 0;
    let best = 0;
    let bestAt = 0;
    const vars = (to: number): Var[] => [
      { label: "window", value: `"${chars.slice(l, to + 1).join("")}"` },
      { label: "best", value: best ? `${best} "${chars.slice(bestAt, bestAt + best).join("")}"` : "0", tone: "good" },
    ];
    r.push(1, "Grow the window to the right; when a character repeats, move the left edge past its earlier copy.", arr(chars, {}, [], []));
    for (let rr = 0; rr < chars.length; rr++) {
      const c = chars[rr];
      const seen = last.get(c);
      r.ops++;
      if (seen !== undefined && seen >= l) {
        r.push(3, `"${c}" is already in the window at ${seen}.`, arr(chars, { [rr]: "bad", [seen]: "bad" }, [{ label: "l", index: l }, { label: "r", index: rr }], vars(rr - 1), { from: l, to: rr - 1, tone: "bad" }));
        l = seen + 1;
        r.push(4, `Jump l to ${l}, just past the earlier "${c}".`, arr(chars, { [rr]: "compare" }, [{ label: "l", index: l }, { label: "r", index: rr }], vars(rr), { from: l, to: rr, tone: "ok" }));
      }
      last.set(c, rr);
      if (rr - l + 1 > best) {
        best = rr - l + 1;
        bestAt = l;
      }
      r.push(6, `Window "${chars.slice(l, rr + 1).join("")}" has no repeats: length ${rr - l + 1}.`, arr(chars, { [rr]: "write" }, [{ label: "l", index: l }, { label: "r", index: rr }], vars(rr), { from: l, to: rr, tone: "ok" }));
    }
    r.push(7, `The longest substring without repeats is "${chars.slice(bestAt, bestAt + best).join("")}" (length ${best}). Each character was looked at once.`, arr(chars, {}, [], vars(bestAt + best - 1), { from: bestAt, to: bestAt + best - 1, tone: "ok" }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (every start)",
      code: [
        "procedure longestBrute(s)",
        "  best = 0",
        "  for i = 0 to n - 1",
        "    seen = empty set",
        "    for j = i to n - 1",
        "      if s[j] in seen: break  // a repeat ends substrings from i",
        "      add s[j] to seen",
        "      best = max(best, j - i + 1)",
        "  return best",
      ],
      run({ s }) {
        const r = new Recorder();
        const chars = [...s];
        let best = 0;
        r.push(1, "From every start, extend until a character repeats.", arr(chars, {}, [], []));
        for (let i = 0; i < chars.length; i++) {
          const seen = new Set<string>();
          for (let j = i; j < chars.length; j++) {
            r.ops++;
            if (seen.has(chars[j])) {
              r.push(5, `"${chars[j]}" repeats: stop extending from ${i}.`, arr(chars, { [j]: "bad" }, [{ label: "i", index: i }, { label: "j", index: j }], [{ label: "best", value: String(best), tone: "good" }], { from: i, to: j - 1, tone: "bad" }));
              break;
            }
            seen.add(chars[j]);
            best = Math.max(best, j - i + 1);
            r.push(7, `"${chars.slice(i, j + 1).join("")}" has no repeats.`, arr(chars, { [j]: "write" }, [{ label: "i", index: i }, { label: "j", index: j }], [{ label: "best", value: String(best), tone: "good" }], { from: i, to: j, tone: "ok" }));
          }
        }
        r.push(8, `The longest is ${best}.`, arr(chars, {}, [], [{ label: "best", value: String(best), tone: "good" }]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Just added", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Repeat", className: "border border-red-500 bg-red-500/15" },
    { label: "Window", className: "bg-emerald-500/15" },
  ],
});

/* ---------- Minimum window substring ---------- */

type MinWindowInput = { s: string; t: string };

const minWindow = defineProblem<MinWindowInput>({
  slug: "minimum-window-substring",
  name: "Minimum Window Substring",
  code: [
    "procedure minWindow(s, t)",
    "  need = count of each char in t, missing = len(t)",
    "  l = 0, best = none",
    "  for r = 0 to n - 1",
    "    if need[s[r]] > 0: missing = missing - 1",
    "    need[s[r]] = need[s[r]] - 1",
    "    while missing == 0  // s[l..r] has every char of t",
    "      best = shorter of best and s[l..r]",
    "      need[s[l]] = need[s[l]] + 1",
    "      if need[s[l]] > 0: missing = missing + 1",
    "      l = l + 1",
    "  return best",
  ],
  opsLabel: ["step", "steps"],
  presets: [
    { label: "ADOBECODEBANC / ABC", input: { s: "ADOBECODEBANC", t: "ABC" } },
    { label: "AAXBYCAZB / ABC", input: { s: "AAXBYCAZB", t: "ABC" } },
    { label: "No window: a / aa", input: { s: "a", t: "aa" } },
  ],
  inputHint: "s ; t, e.g. ADOBECODEBANC ; ABC",
  parse(text) {
    const parts = splitTwo(text, "s ; t");
    if (typeof parts === "string") return parts;
    const [s, t] = parts;
    return textError(s, 1, 24, "s") ?? textError(t, 1, 8, "t") ?? { s, t };
  },
  format: ({ s, t }) => `${s} ; ${t}`,
  solve({ s, t }) {
    const r = new Recorder();
    const chars = [...s];
    const need = new Map<string, number>();
    for (const c of t) need.set(c, (need.get(c) ?? 0) + 1);
    const wanted = [...new Set(t)];
    let missing = t.length;
    let l = 0;
    let best: [number, number] | null = null;
    const vars = (): Var[] => [
      { label: "still need", value: wanted.map((c) => `${c}:${Math.max(0, need.get(c) ?? 0)}`).join(" ") },
      { label: "missing", value: String(missing), tone: missing === 0 ? "good" : undefined },
      { label: "best", value: best ? `"${chars.slice(best[0], best[1] + 1).join("")}"` : "none", tone: "good" },
    ];
    r.push(1, `Count what t needs: ${wanted.map((c) => `${c}×${need.get(c)}`).join(", ")}. Grow the window until it has all of it.`, arr(chars, {}, [], vars()));
    for (let rr = 0; rr < chars.length; rr++) {
      const c = chars[rr];
      r.ops++;
      const useful = (need.get(c) ?? 0) > 0;
      if (useful) missing--;
      need.set(c, (need.get(c) ?? 0) - 1);
      r.push(useful ? 4 : 5, useful ? `Add "${c}": t needed it. ${missing} still missing.` : `Add "${c}": not needed (or already have enough).`, arr(chars, { [rr]: useful ? "write" : "compare" }, [{ label: "l", index: l }, { label: "r", index: rr }], vars(), { from: l, to: rr, tone: missing === 0 ? "ok" : "bad" }));
      while (missing === 0) {
        if (!best || rr - l < best[1] - best[0]) best = [l, rr];
        r.push(7, `"${chars.slice(l, rr + 1).join("")}" has everything. Best so far: "${chars.slice(best[0], best[1] + 1).join("")}". Now shrink from the left.`, arr(chars, {}, [{ label: "l", index: l }, { label: "r", index: rr }], vars(), { from: l, to: rr, tone: "ok" }));
        const d = chars[l];
        r.ops++;
        need.set(d, (need.get(d) ?? 0) + 1);
        const lost = (need.get(d) ?? 0) > 0;
        if (lost) missing++;
        r.push(lost ? 9 : 8, lost ? `Drop "${d}": now the window is missing it, so stop shrinking.` : `Drop "${d}": the window still has everything t needs.`, arr(chars, { [l]: lost ? "bad" : "dim" }, [{ label: "l", index: l + 1 }, { label: "r", index: rr }].filter((p) => p.index < chars.length), vars(), { from: l + 1, to: rr, tone: missing === 0 ? "ok" : "bad" }));
        l++;
      }
    }
    r.push(11, best ? `The smallest window is "${chars.slice(best[0], best[1] + 1).join("")}". Each pointer only moved forward.` : `No window of s contains all of t.`, arr(chars, {}, [], vars(), best ? { from: best[0], to: best[1], tone: "ok" } : null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (every start)",
      code: [
        "procedure minWindowBrute(s, t)",
        "  best = none",
        "  for i = 0 to n - 1",
        "    for j = i to n - 1",
        "      if s[i..j] has every char of t  // counted as j grows",
        "        best = shorter of best and s[i..j]",
        "        break  // longer windows from i can't be shorter",
        "  return best",
      ],
      run({ s, t }) {
        const r = new Recorder();
        const chars = [...s];
        let best: [number, number] | null = null;
        const show = () => (best ? `"${chars.slice(best[0], best[1] + 1).join("")}"` : "none");
        r.push(1, "From every start, extend until the window has all of t.", arr(chars, {}, [], []));
        for (let i = 0; i < chars.length; i++) {
          const need = new Map<string, number>();
          for (const c of t) need.set(c, (need.get(c) ?? 0) + 1);
          let missing = t.length;
          for (let j = i; j < chars.length; j++) {
            r.ops++;
            const c = chars[j];
            if ((need.get(c) ?? 0) > 0) missing--;
            need.set(c, (need.get(c) ?? 0) - 1);
            if (missing === 0) {
              if (!best || j - i < best[1] - best[0]) best = [i, j];
              r.push(5, `"${chars.slice(i, j + 1).join("")}" has everything.`, arr(chars, { [j]: "write" }, [{ label: "i", index: i }, { label: "j", index: j }], [{ label: "best", value: show(), tone: "good" }], { from: i, to: j, tone: "ok" }));
              break;
            }
            r.push(4, `"${chars.slice(i, j + 1).join("")}" is still missing ${missing}.`, arr(chars, { [j]: "compare" }, [{ label: "i", index: i }, { label: "j", index: j }], [{ label: "best", value: show(), tone: "good" }], { from: i, to: j, tone: "bad" }));
          }
        }
        r.push(7, best ? `The smallest window is ${show()}.` : "No window contains all of t.", arr(chars, {}, [], [{ label: "best", value: show(), tone: "good" }]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Needed char added", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Window has everything", className: "bg-emerald-500/15" },
    { label: "Window still missing chars", className: "bg-red-500/10" },
  ],
});

export const twoPointerProblems: Record<string, AnyProblem> = Object.fromEntries(
  [twoSum, container, removeDuplicates, moveZeroes, maxSumWindow, longestSubstring, minWindow].map((p) => [p.slug, p]),
);
