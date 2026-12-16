/**
 * Greedy problems: one pass that makes the locally best choice and never looks back, raced
 * against the brute force or DP that does look back. One op = one element (or pair) checked.
 * Client-safe.
 */
import { defineProblem, fmtList, parseInts, Recorder, splitTwo, type AnyProblem, type ArrayView, type Pointer, type Tone, type Var } from "./types";

function arr(values: (number | string)[], tones: Record<number, Tone>, pointers: Pointer[], vars: Var[], extra: Partial<ArrayView> = {}): ArrayView {
  return { kind: "array", cells: values.map((v, i) => ({ value: String(v), tone: tones[i] ?? "idle" })), pointers, vars, ...extra };
}

const greedyLegend = [
  { label: "Current", className: "bg-viz-current" },
  { label: "Reachable / in range", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Checking", className: "border border-amber-500 bg-amber-400/25" },
  { label: "Stuck / dropped", className: "border border-red-500 bg-red-500/15" },
];

const parseJumps = (text: string) => parseInts(text, { min: 0, max: 9, minLen: 1, maxLen: 14 });

/* ---------- Jump Game ---------- */

const jumpGame = defineProblem<number[]>({
  slug: "jump-game",
  name: "Jump Game",
  code: [
    "procedure canJump(nums)",
    "  reach ← 0  // farthest index we can get to",
    "  for i = 0 to n - 1",
    "    if i > reach: return false  // i itself can't be reached",
    "    reach ← max(reach, i + nums[i])",
    "    if reach >= n - 1: return true",
    "  return true",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "[2, 3, 1, 1, 4]", input: [2, 3, 1, 1, 4] },
    { label: "[3, 2, 1, 0, 4]: stuck", input: [3, 2, 1, 0, 4] },
    { label: "Long, with a trap", input: [1, 2, 1, 3, 0, 0, 2, 1, 0, 1, 2, 1] },
  ],
  inputHint: "max jump at each index, e.g. 2, 3, 1, 1, 4",
  parse: parseJumps,
  format: (xs) => xs.join(", "),
  solve(nums) {
    const r = new Recorder();
    const n = nums.length;
    let reach = 0;
    const view = (i: number | null, tones: Record<number, Tone> = {}) => {
      const t: Record<number, Tone> = {};
      for (let k = 0; k < n; k++) t[k] = k <= reach ? "good" : "idle";
      return arr(nums, { ...t, ...tones }, i === null ? [] : [{ label: "i", index: i }], [{ label: "reach", value: String(reach), tone: "good" }], { window: { from: 0, to: Math.min(reach, n - 1), tone: "ok" } });
    };
    r.push(1, "Don't try every path. Just track the farthest index any path could reach so far: every index up to it is reachable.", view(null));
    for (let i = 0; i < n; i++) {
      r.ops++;
      if (i > reach) {
        r.push(3, `Index ${i} is past the farthest reach (${reach}). Nothing can jump over the gap: return false.`, view(i, { [i]: "bad" }));
        return { steps: r.steps };
      }
      const before = reach;
      reach = Math.max(reach, i + nums[i]);
      r.push(4, `From ${i}, you can jump up to ${nums[i]}: as far as ${i + nums[i]}. ${reach > before ? `Reach grows to ${reach}.` : `That doesn't beat ${reach}.`}`, view(i, { [i]: "active" }));
      if (reach >= n - 1) {
        r.push(5, `Reach ${reach} covers the last index (${n - 1}): return true, after ${r.ops} checks.`, view(i));
        return { steps: r.steps };
      }
    }
    r.push(6, "Return true.", view(null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "dp",
      label: "DP: is each index reachable?",
      code: ["procedure canJump(nums)", "  ok[0] ← true", "  for i = 1 to n - 1", "    ok[i] ← some j < i has ok[j] and j + nums[j] >= i", "  return ok[n - 1]"],
      run(nums) {
        const r = new Recorder();
        const n = nums.length;
        const ok: boolean[] = [true];
        const view = (tones: Record<number, Tone>) => arr(nums, { ...Object.fromEntries(ok.map((v, k) => [k, v ? ("good" as Tone) : ("bad" as Tone)])), ...tones }, [], []);
        r.push(1, "Index 0 is reachable. For every later index, look back for a reachable index that can jump to it.", view({}));
        for (let i = 1; i < n; i++) {
          ok[i] = false;
          for (let j = 0; j < i; j++) {
            r.ops++;
            const hit = ok[j] && j + nums[j] >= i;
            r.push(3, `Can ${j} jump to ${i}? ${hit ? "Yes." : "No."}`, view({ [i]: "active", [j]: "compare" }));
            if (hit) {
              ok[i] = true;
              break;
            }
          }
        }
        r.push(4, `${ok[n - 1] ? "Reachable" : "Not reachable"}, after ${r.ops} checks: O(n²).`, view({}));
        return { steps: r.steps };
      },
    },
  ],
  legend: greedyLegend,
});

/* ---------- Jump Game II ---------- */

const jumpGame2 = defineProblem<number[]>({
  slug: "jump-game-ii",
  name: "Jump Game II",
  code: [
    "procedure jump(nums)",
    "  jumps ← 0; end ← 0; farthest ← 0",
    "  for i = 0 to n - 2",
    "    farthest ← max(farthest, i + nums[i])",
    "    if i == end  // used up this jump's range",
    "      jumps ← jumps + 1; end ← farthest",
    "  return jumps",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "[2, 3, 1, 1, 4]", input: [2, 3, 1, 1, 4] },
    { label: "Ten steps", input: [2, 1, 3, 1, 1, 2, 4, 1, 1, 1, 1] },
    { label: "One big jump", input: [9, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  ],
  inputHint: "max jump at each index (the end must be reachable), e.g. 2, 3, 1, 1, 4",
  parse(text) {
    const nums = parseJumps(text);
    if (typeof nums === "string") return nums;
    let reach = 0;
    for (let i = 0; i < nums.length && i <= reach; i++) reach = Math.max(reach, i + nums[i]);
    if (reach < nums.length - 1) return "The last index can't be reached from that input.";
    return nums;
  },
  format: (xs) => xs.join(", "),
  solve(nums) {
    const r = new Recorder();
    const n = nums.length;
    let jumps = 0;
    let end = 0;
    let farthest = 0;
    let start = 0;
    const view = (i: number | null, tones: Record<number, Tone> = {}) =>
      arr(nums, tones, i === null ? [] : [{ label: "i", index: i }, { label: "end", index: Math.min(end, n - 1) }], [{ label: "jumps", value: String(jumps), tone: "good" }, { label: "farthest", value: String(farthest) }], { window: { from: start, to: Math.min(end, n - 1), tone: "ok" } });
    r.push(1, "Think of it as BFS by levels: the window holds every index reachable with the current number of jumps. Scanning it tells you how far the next jump can go.", view(null));
    for (let i = 0; i < n - 1; i++) {
      r.ops++;
      farthest = Math.max(farthest, i + nums[i]);
      r.push(3, `From ${i} you could reach ${i + nums[i]}. Farthest the next jump can go: ${farthest}.`, view(i, { [i]: "active" }));
      if (i === end) {
        jumps++;
        start = end + 1;
        end = farthest;
        r.push(5, `Reached the end of this jump's window. Take jump ${jumps}: the next window is ${start}–${Math.min(end, n - 1)}.`, view(i));
        if (end >= n - 1) break;
      }
    }
    r.push(6, `The last index is inside window ${jumps}: ${jumps} jump${jumps === 1 ? "" : "s"}, in one pass.`, view(null, { [n - 1]: "good" }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "dp",
      label: "DP: fewest jumps to each index",
      code: ["procedure jump(nums)", "  best[0] ← 0; others ← ∞", "  for i = 0 to n - 1", "    for k = 1 to nums[i]", "      best[i + k] ← min(best[i + k], best[i] + 1)", "  return best[n - 1]"],
      run(nums) {
        const r = new Recorder();
        const n = nums.length;
        const best: number[] = nums.map((_, i) => (i ? Infinity : 0));
        const show = () => best.map((b) => (b === Infinity ? "∞" : String(b)));
        const view = (tones: Record<number, Tone>) => arr(nums, tones, [], [{ label: "best", value: fmtList(show()) }]);
        r.push(1, "Relax every jump from every index.", view({}));
        for (let i = 0; i < n; i++)
          for (let k = 1; k <= nums[i] && i + k < n; k++) {
            r.ops++;
            best[i + k] = Math.min(best[i + k], best[i] + 1);
            r.push(4, `${i} → ${i + k}: best[${i + k}] = ${best[i + k]}.`, view({ [i]: "active", [i + k]: "compare" }));
          }
        r.push(5, `${best[n - 1]} jump${best[n - 1] === 1 ? "" : "s"}, after ${r.ops} relaxations: O(n · max jump).`, view({}));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current", className: "bg-viz-current" },
    { label: "This jump's window", className: "bg-emerald-500/15 ring-1 ring-emerald-500/40" },
    { label: "Relaxing (rival)", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

/* ---------- Gas Station ---------- */

type GasInput = { gas: number[]; cost: number[] };

const gasStation = defineProblem<GasInput>({
  slug: "gas-station",
  name: "Gas Station",
  code: [
    "procedure canCompleteCircuit(gas, cost)",
    "  if sum(gas) < sum(cost): return -1  // not enough gas overall",
    "  tank ← 0; start ← 0",
    "  for i = 0 to n - 1",
    "    tank ← tank + gas[i] - cost[i]",
    "    if tank < 0  // can't reach i + 1 from start",
    "      start ← i + 1; tank ← 0  // no station in between works either",
    "  return start",
  ],
  opsLabel: ["station", "stations"],
  presets: [
    { label: "LeetCode example", input: { gas: [1, 2, 3, 4, 5], cost: [3, 4, 5, 1, 2] } },
    { label: "Late start", input: { gas: [2, 1, 1, 3, 1, 2, 6, 4], cost: [3, 2, 2, 2, 3, 3, 2, 1] } },
    { label: "Every early start runs dry late", input: { gas: [2, 2, 2, 2, 2, 2, 2, 1, 4], cost: [1, 1, 1, 1, 1, 1, 1, 9, 1] } },
    { label: "Not enough gas", input: { gas: [2, 3, 4], cost: [3, 4, 3] } },
  ],
  inputHint: "gas ; cost, e.g. 1, 2, 3, 4, 5 ; 3, 4, 5, 1, 2",
  parse(text) {
    const parts = splitTwo(text, "gas ; cost");
    if (typeof parts === "string") return parts;
    const gas = parseInts(parts[0], { min: 0, max: 9, minLen: 1, maxLen: 10 });
    if (typeof gas === "string") return gas;
    const cost = parseInts(parts[1], { min: 0, max: 9, minLen: gas.length, maxLen: gas.length });
    if (typeof cost === "string") return `Give one cost per station (${gas.length}).`;
    return { gas, cost };
  },
  format: ({ gas, cost }) => `${gas.join(", ")} ; ${cost.join(", ")}`,
  solve({ gas, cost }) {
    const r = new Recorder();
    const n = gas.length;
    const net = gas.map((g, i) => g - cost[i]);
    const total = net.reduce((s, v) => s + v, 0);
    const labels = net.map((v) => (v > 0 ? `+${v}` : String(v)));
    let tank = 0;
    let start = 0;
    const view = (i: number | null, tones: Record<number, Tone> = {}) => {
      const t: Record<number, Tone> = {};
      for (let k = 0; k < start; k++) t[k] = "dim";
      return arr(labels, { ...t, ...tones }, [{ label: "start", index: Math.min(start, n - 1) }, ...(i === null ? [] : [{ label: "i", index: i }])], [{ label: "tank", value: String(tank) }, { label: "gas − cost overall", value: String(total), tone: total >= 0 ? "good" : "bad" }]);
    };
    r.ops += n;
    r.push(1, `Each cell is gas − cost: what one station adds to the tank. Overall that's ${total}. ${total < 0 ? "Negative: no start can make it round. Return -1." : "Not negative, so some start works. Find it in one pass."}`, view(null));
    if (total < 0) return { steps: r.steps };
    for (let i = 0; i < n; i++) {
      r.ops++;
      tank += net[i];
      if (tank < 0) {
        r.push(5, `Tank ${tank} < 0 at station ${i}: starting at ${start} fails. Any station between ${start} and ${i} would arrive here with even less gas, so skip them all: start at ${i + 1}.`, view(i, { [i]: "bad" }));
        start = i + 1;
        tank = 0;
      } else {
        r.push(4, `Station ${i}: tank ${tank}.`, view(i, { [i]: "good" }));
      }
    }
    r.push(7, `Start at station ${start}. The part before it adds up to a deficit that the rest of the loop covers, since the total is ${total} ≥ 0.`, view(null, { [start]: "good" }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Try every start",
      code: ["procedure canCompleteCircuit(gas, cost)", "  for each start s", "    drive round from s; stop if the tank goes negative", "    if it got all the way round: return s", "  return -1"],
      run({ gas, cost }) {
        const r = new Recorder();
        const n = gas.length;
        const labels = gas.map((g, i) => (g - cost[i] > 0 ? `+${g - cost[i]}` : String(g - cost[i])));
        r.push(1, "Simulate the drive from every station.", arr(labels, {}, [], []));
        for (let s = 0; s < n; s++) {
          let tank = 0;
          let k = 0;
          for (; k < n; k++) {
            const i = (s + k) % n;
            r.ops++;
            tank += gas[i] - cost[i];
            r.push(2, `Start ${s}, station ${i}: tank ${tank}.`, arr(labels, { [s]: "active", [i]: tank < 0 ? "bad" : "compare" }, [{ label: "s", index: s }], [{ label: "tank", value: String(tank) }]));
            if (tank < 0) break;
          }
          if (k === n) {
            r.push(3, `Start ${s} makes it round, after ${r.ops} station visits.`, arr(labels, { [s]: "good" }, [], []));
            return { steps: r.steps };
          }
        }
        r.push(4, "No start works: -1.", arr(labels, {}, [], []));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Tank ok here", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Ran dry here", className: "border border-red-500 bg-red-500/15" },
    { label: "Ruled out as a start", className: "border opacity-35" },
  ],
});

/* ---------- Partition Labels ---------- */

const partitionLabels = defineProblem<{ s: string }>({
  slug: "partition-labels",
  name: "Partition Labels",
  code: [
    "procedure partitionLabels(s)",
    "  last[c] ← last index of c, for every letter",
    "  start ← 0; end ← 0",
    "  for i = 0 to n - 1",
    "    end ← max(end, last[s[i]])  // this part must reach that far",
    "    if i == end: cut here; start ← i + 1",
    "  return the part sizes",
  ],
  opsLabel: ["letter", "letters"],
  presets: [
    { label: "ababcbacadefegdehijhklij", input: { s: "ababcbacadefegdehijhklij" } },
    { label: "eccbbbbdec", input: { s: "eccbbbbdec" } },
    { label: "abcdef", input: { s: "abcdef" } },
  ],
  inputHint: "lowercase letters, e.g. eccbbbbdec",
  parse(text) {
    const s = text.trim().toLowerCase();
    if (!/^[a-z]{1,24}$/.test(s)) return "Use 1 to 24 lowercase letters.";
    // Wrapped in an object: a bare string result would read as a parse error.
    return { s };
  },
  format: ({ s }) => s,
  solve({ s }) {
    const r = new Recorder();
    const chars = [...s];
    const n = chars.length;
    const last = new Map<string, number>();
    chars.forEach((c, i) => last.set(c, i));
    r.ops += n;
    let start = 0;
    let end = 0;
    const sizes: number[] = [];
    const cuts: number[] = [];
    const view = (i: number | null, tones: Record<number, Tone> = {}) => {
      const t: Record<number, Tone> = {};
      for (let k = 0; k < start; k++) t[k] = "good";
      return arr(chars, { ...t, ...tones }, i === null ? [] : [{ label: "i", index: i }, { label: "end", index: end }], [{ label: "parts", value: fmtList(sizes) }, { label: "cuts after", value: fmtList(cuts) }], {
        window: i === null ? null : { from: start, to: end, tone: "ok" },
        map: { label: "last index of each letter", entries: [...last].sort((a, b) => a[0].localeCompare(b[0])).map(([key, v]) => ({ key, value: String(v), tone: i !== null && chars[i] === key ? ("active" as Tone) : undefined })) },
      });
    };
    r.push(1, "First pass: remember where each letter appears last. A part that contains a letter has to stretch at least to that letter's last appearance.", view(null));
    for (let i = 0; i < n; i++) {
      r.ops++;
      const before = end;
      end = Math.max(end, last.get(chars[i])!);
      r.push(4, `'${chars[i]}' last appears at ${last.get(chars[i])}. ${end > before ? `This part must now reach ${end}.` : `The part already reaches ${end}.`}`, view(i, { [i]: "active" }));
      if (i === end) {
        sizes.push(end - start + 1);
        cuts.push(i);
        r.push(5, `i reached the end (${end}): no letter in ${start}–${end} appears later. Cut: a part of ${end - start + 1}.`, view(i, { [i]: "good" }));
        start = i + 1;
      }
    }
    r.push(6, `Parts: ${fmtList(sizes)}, as many as possible. Two passes, O(n).`, view(null));
    return { steps: r.steps };
  },
  legend: [
    { label: "Current letter", className: "bg-viz-current" },
    { label: "Current part", className: "bg-emerald-500/15 ring-1 ring-emerald-500/40" },
    { label: "Finished parts", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

export const greedyProblems: Record<string, AnyProblem> = Object.fromEntries(
  [jumpGame, jumpGame2, gasStation, partitionLabels].map((p) => [p.slug, p]),
);
