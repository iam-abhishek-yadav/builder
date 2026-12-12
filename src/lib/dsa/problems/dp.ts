/**
 * Dynamic programming problems: the main run fills a table bottom-up (one op = one cell or
 * one candidate checked); rivals are plain recursion (one op = one call), drawn as a call stack,
 * or as a tree for climbing stairs.
 */
import {
  countCalls,
  defineProblem,
  parseInt1,
  parseInts,
  Recorder,
  splitTwo,
  TreeBuilder,
  type AnyProblem,
  type CallsView,
  type Run,
  type TableView,
  type Var,
} from "./types";

const MAX_CALLS = 20000;
const RACE_HINT = "Each tick is one operation: filling a table cell (or checking a coin) on the DP side, one call on the recursion side.";
const INF = Number.POSITIVE_INFINITY;
const show = (v: number | null) => (v === null ? null : v === INF ? "∞" : String(v));

const tableLegend = [
  { label: "Cell being filled", className: "border border-viz-current bg-viz-current/15" },
  { label: "Cells it's built from", className: "border border-amber-500 bg-amber-400/25" },
  { label: "Answer path", className: "border border-emerald-500 bg-emerald-500/20" },
];

function table(rowLabels: string[], colLabels: string[], grid: (number | null)[][], extra: Partial<TableView>, vars: Var[]): TableView {
  return { kind: "table", rowLabels, colLabels, values: grid.map((row) => row.map(show)), vars, ...extra };
}

/** Records a plain recursive function as a call stack. `fn(frame, call)` returns the result. */
function recordCalls(
  intro: string,
  body: (call: (label: string, line: number, fn: () => number) => number) => number,
): Run {
  const r = new Recorder();
  const stack: string[] = [];
  const view = (): CallsView => ({ kind: "calls", stack: [...stack], vars: [{ label: "calls", value: String(r.ops) }, { label: "depth", value: String(stack.length) }] });
  r.push(0, intro, view());
  const call = (label: string, line: number, fn: () => number) => {
    r.ops++;
    stack.push(label);
    r.push(line, `Call ${label}.`, view());
    const v = fn();
    r.push(line, `${label} returns ${show(v)}.`, view());
    stack.pop();
    return v;
  };
  const result = body(call);
  r.push(0, `Done: ${show(result)}, after ${r.ops.toLocaleString("en-US")} calls. Many of them solved the same subproblem again and again.`, view());
  return { steps: r.steps };
}

const tooMany = (calls: number) =>
  calls > MAX_CALLS ? `Plain recursion would make over ${MAX_CALLS.toLocaleString("en-US")} calls here: too many to animate. Try a smaller input.` : null;

/* ---------- Climbing Stairs ---------- */

function stairsTree(n: number, memo: boolean): Run {
  const r = new Recorder();
  const t = new TreeBuilder();
  const cache = new Map<number, number>();
  const vars = (): Var[] => [{ label: "calls", value: String(r.ops) }];
  const go = (k: number, parent: number | null): number => {
    r.ops++;
    if (memo && cache.has(k)) {
      const id = t.add(parent, `w(${k})`, "cached");
      const v = cache.get(k)!;
      t.resolve(id, String(v));
      r.push(2, `w(${k}) was solved before: reuse ${v} from the memo, no new calls.`, t.view(id, vars()));
      return v;
    }
    const id = t.add(parent, `w(${k})`);
    if (k <= 1) {
      t.resolve(id, "1");
      r.push(1, `w(${k}) is a base case: 1 way.`, t.view(id, vars()));
      return 1;
    }
    r.push(memo ? 3 : 2, `w(${k}) needs w(${k - 1}) + w(${k - 2}).`, t.view(id, vars()));
    const v = go(k - 1, id) + go(k - 2, id);
    if (memo) cache.set(k, v);
    t.resolve(id, String(v));
    r.push(memo ? 4 : 2, `w(${k}) = ${v}${memo ? ", saved in the memo" : ""}.`, t.view(id, vars()));
    return v;
  };
  const v = go(n, null);
  r.push(0, `Done: ${v} ways, after ${r.ops} calls.${memo ? "" : " The same subproblems were solved many times."}`, t.view(null, vars()));
  return { steps: r.steps, tree: t.nodes };
}

const climbingStairs = defineProblem<number>({
  slug: "climbing-stairs",
  name: "Climbing Stairs",
  code: [
    "procedure climbStairs(n)",
    "  dp[0] = 1, dp[1] = 1",
    "  for i = 2 to n",
    "    dp[i] = dp[i - 1] + dp[i - 2]  // last move was 1 or 2 steps",
    "  return dp[n]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "n = 5", input: 5 },
    { label: "n = 8", input: 8 },
    { label: "n = 12", input: 12 },
  ],
  inputHint: "number of stairs, 1–12",
  parse: (text) => parseInt1(text, "n", 1, 12),
  format: (n) => String(n),
  solve(n) {
    const r = new Recorder();
    const dp: (number | null)[] = Array.from({ length: n + 1 }, () => null);
    const cols = dp.map((_, i) => String(i));
    const view = (extra: Partial<TableView>) => table(["ways"], cols, [dp], extra, [{ label: "answer", value: show(dp[n]) ?? "?", tone: "good" }]);
    dp[0] = 1;
    dp[1] = 1;
    r.ops += Math.min(2, n + 1);
    r.push(1, "Base cases: 1 way to stand at step 0, and 1 way to reach step 1.", view({ current: [0, 1] }));
    for (let i = 2; i <= n; i++) {
      dp[i] = (dp[i - 1] as number) + (dp[i - 2] as number);
      r.ops++;
      r.push(3, `To reach step ${i}, the last move came from ${i - 1} or ${i - 2}: ${dp[i - 1]} + ${dp[i - 2]} = ${dp[i]}.`, view({ current: [0, i], deps: [[0, i - 1], [0, i - 2]] }));
    }
    r.push(4, `There are ${dp[n]} ways to climb ${n} stairs. Each step was computed once.`, view({ path: [[0, n]] }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: ["procedure ways(n)", "  if n <= 1: return 1", "  return ways(n - 1) + ways(n - 2)"],
      run: (n) => stairsTree(n, false),
    },
    {
      id: "memo",
      label: "Memoised recursion",
      code: [
        "procedure ways(n)",
        "  if n <= 1: return 1",
        "  if n in memo: return memo[n]  // solved before",
        "  memo[n] = ways(n - 1) + ways(n - 2)",
        "  return memo[n]",
      ],
      run: (n) => stairsTree(n, true),
    },
  ],
  legend: [
    ...tableLegend,
    { label: "Recursive call", className: "border bg-card" },
    { label: "Memo hit (no new calls)", className: "border border-sky-500 bg-sky-500/20" },
  ],
});

/* ---------- Coin Change ---------- */

type CoinInput = { coins: number[]; amount: number };

const coinChange = defineProblem<CoinInput>({
  slug: "coin-change",
  name: "Coin Change",
  code: [
    "procedure coinChange(coins, amount)",
    "  dp[0] = 0, dp[1..amount] = ∞",
    "  for a = 1 to amount",
    "    for each coin c",
    "      if c <= a and dp[a - c] + 1 < dp[a]",
    "        dp[a] = dp[a - c] + 1  // use coin c last",
    "  return dp[amount], or -1 if it's ∞",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "[1, 2, 5], amount 11", input: { coins: [1, 2, 5], amount: 11 } },
    { label: "[1, 3, 4], amount 6", input: { coins: [1, 3, 4], amount: 6 } },
    { label: "[2, 5], amount 3 (impossible)", input: { coins: [2, 5], amount: 3 } },
  ],
  inputHint: "coins ; amount, e.g. 1, 2, 5 ; 11",
  parse(text) {
    const parts = splitTwo(text, "coins ; amount");
    if (typeof parts === "string") return parts;
    const coins = parseInts(parts[0], { min: 1, max: 20, minLen: 1, maxLen: 4 });
    if (typeof coins === "string") return coins;
    const amount = parseInt1(parts[1], "Amount", 1, 20);
    if (typeof amount === "string") return amount;
    return { coins: [...new Set(coins)].sort((a, b) => a - b), amount };
  },
  format: ({ coins, amount }) => `${coins.join(", ")} ; ${amount}`,
  solve({ coins, amount }) {
    const r = new Recorder();
    const dp: (number | null)[] = Array.from({ length: amount + 1 }, (_, a) => (a === 0 ? 0 : INF));
    const choice: number[] = Array.from({ length: amount + 1 }, () => 0);
    const cols = dp.map((_, a) => String(a));
    const view = (extra: Partial<TableView>, vars: Var[] = []) => table(["fewest coins"], cols, [dp], extra, vars);
    r.push(1, "0 coins make amount 0. Every other amount starts as ∞ (not possible yet).", view({ current: [0, 0] }));
    for (let a = 1; a <= amount; a++) {
      for (const c of coins) {
        r.ops++;
        if (c > a) {
          r.push(4, `Amount ${a}: coin ${c} is too big.`, view({ current: [0, a] }));
          continue;
        }
        const cand = (dp[a - c] as number) + 1;
        if (cand < (dp[a] as number)) {
          dp[a] = cand;
          choice[a] = c;
          r.push(5, `Amount ${a}: end with coin ${c}. ${show(dp[a - c])} coins for ${a - c}, plus 1 = ${cand}. Better!`, view({ current: [0, a], deps: [[0, a - c]] }));
        } else {
          r.push(4, `Amount ${a}: ending with coin ${c} needs ${cand === INF ? "∞" : cand} coins, no better than ${show(dp[a])}.`, view({ current: [0, a], deps: [[0, a - c]] }));
        }
      }
    }
    if (dp[amount] === INF) {
      r.push(6, `Amount ${amount} can't be made from these coins: return -1.`, view({}));
      return { steps: r.steps };
    }
    const used: number[] = [];
    const path: [number, number][] = [[0, amount]];
    for (let a = amount; a > 0; a -= choice[a]) {
      used.push(choice[a]);
      path.push([0, a - choice[a]]);
    }
    r.push(6, `${amount} needs ${dp[amount]} coins: ${used.join(" + ")}. Follow the path back through the table to read them.`, view({ path }, [{ label: "coins", value: used.join(" + "), tone: "good" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: [
        "procedure fewest(a)",
        "  if a == 0: return 0",
        "  best = ∞",
        "  for each coin c <= a",
        "    best = min(best, fewest(a - c) + 1)",
        "  return best",
      ],
      unavailable: ({ coins, amount }) =>
        tooMany(
          countCalls(MAX_CALLS, (tick) => {
            const f = (a: number) => {
              tick();
              for (const c of coins) if (c <= a) f(a - c);
            };
            f(amount);
          }),
        ),
      run: ({ coins, amount }) =>
        recordCalls(`Try every coin as the last one, recursively.`, (call) => {
          const f = (a: number): number =>
            call(`fewest(${a})`, a === 0 ? 1 : 4, () => {
              if (a === 0) return 0;
              let best = INF;
              for (const c of coins) if (c <= a) best = Math.min(best, f(a - c) + 1);
              return best;
            });
          return f(amount);
        }),
    },
  ],
  legend: tableLegend,
});

/* ---------- LCS & Edit Distance ---------- */

type TwoStrings = { a: string; b: string };

const parseTwoStrings = (text: string): TwoStrings | string => {
  const parts = splitTwo(text, "first ; second");
  if (typeof parts === "string") return parts;
  const [a, b] = parts.map((x) => x.toUpperCase());
  if (!/^[A-Z]{1,8}$/.test(a) || !/^[A-Z]{1,8}$/.test(b)) return "Use 1–8 letters for each word.";
  return { a, b };
};

const lcs = defineProblem<TwoStrings>({
  slug: "longest-common-subsequence",
  name: "Longest Common Subsequence",
  code: [
    "procedure lcs(a, b)",
    "  dp[0][*] = 0, dp[*][0] = 0  // an empty prefix shares nothing",
    "  for i = 1 to m",
    "    for j = 1 to n",
    "      if a[i - 1] == b[j - 1]",
    "        dp[i][j] = dp[i - 1][j - 1] + 1  // extend the match",
    "      else",
    "        dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])",
    "  return dp[m][n]  // then walk back to read the subsequence",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "ABCBDAB / BDCABA", input: { a: "ABCBDAB", b: "BDCABA" } },
    { label: "STONE / LONGEST", input: { a: "STONE", b: "LONGEST" } },
    { label: "ABC / DEF", input: { a: "ABC", b: "DEF" } },
  ],
  inputHint: "two words ; e.g. ABCBDAB ; BDCABA",
  parse: parseTwoStrings,
  format: ({ a, b }) => `${a} ; ${b}`,
  solve({ a, b }) {
    const r = new Recorder();
    const m = a.length;
    const n = b.length;
    const dp: (number | null)[][] = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === 0 || j === 0 ? 0 : null)));
    const rows = ["", ...a];
    const cols = ["", ...b];
    const view = (extra: Partial<TableView>, vars: Var[] = []) => table(rows, cols, dp, extra, vars);
    r.push(1, "The first row and column are 0: an empty prefix has nothing in common with anything.", view({}));
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++) {
        r.ops++;
        if (a[i - 1] === b[j - 1]) {
          dp[i][j] = (dp[i - 1][j - 1] as number) + 1;
          r.push(5, `"${a[i - 1]}" = "${b[j - 1]}": extend the match from the diagonal, ${dp[i - 1][j - 1]} + 1 = ${dp[i][j]}.`, view({ current: [i, j], deps: [[i - 1, j - 1]] }));
        } else {
          dp[i][j] = Math.max(dp[i - 1][j] as number, dp[i][j - 1] as number);
          r.push(7, `"${a[i - 1]}" ≠ "${b[j - 1]}": drop a letter from one word and keep the better result, max(${dp[i - 1][j]}, ${dp[i][j - 1]}) = ${dp[i][j]}.`, view({ current: [i, j], deps: [[i - 1, j], [i, j - 1]] }));
        }
      }
    // Walk back from the corner to read one LCS.
    const path: [number, number][] = [];
    const out: string[] = [];
    let i = m;
    let j = n;
    while (i > 0 && j > 0) {
      path.push([i, j]);
      if (a[i - 1] === b[j - 1]) {
        out.unshift(a[i - 1]);
        i--;
        j--;
      } else if ((dp[i - 1][j] as number) >= (dp[i][j - 1] as number)) i--;
      else j--;
    }
    const word = out.join("");
    r.push(8, `The LCS has length ${dp[m][n]}${word ? `: "${word}"` : ""}. Walking back from the corner, every diagonal step on a match adds one letter.`, view({ path }, [{ label: "LCS", value: word ? `"${word}"` : "none", tone: "good" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: [
        "procedure lcs(i, j)  // lengths of the prefixes",
        "  if i == 0 or j == 0: return 0",
        "  if a[i - 1] == b[j - 1]: return lcs(i - 1, j - 1) + 1",
        "  return max(lcs(i - 1, j), lcs(i, j - 1))",
      ],
      unavailable: ({ a, b }) =>
        tooMany(
          countCalls(MAX_CALLS, (tick) => {
            const f = (i: number, j: number) => {
              tick();
              if (i === 0 || j === 0) return;
              if (a[i - 1] === b[j - 1]) f(i - 1, j - 1);
              else {
                f(i - 1, j);
                f(i, j - 1);
              }
            };
            f(a.length, b.length);
          }),
        ),
      run: ({ a, b }) =>
        recordCalls("Compare the last letters, recursively.", (call) => {
          const f = (i: number, j: number): number =>
            call(`lcs(${i}, ${j})`, i === 0 || j === 0 ? 1 : a[i - 1] === b[j - 1] ? 2 : 3, () => {
              if (i === 0 || j === 0) return 0;
              if (a[i - 1] === b[j - 1]) return f(i - 1, j - 1) + 1;
              return Math.max(f(i - 1, j), f(i, j - 1));
            });
          return f(a.length, b.length);
        }),
    },
  ],
  legend: tableLegend,
});

const editDistance = defineProblem<TwoStrings>({
  slug: "edit-distance",
  name: "Edit Distance",
  code: [
    "procedure editDistance(a, b)",
    "  dp[i][0] = i, dp[0][j] = j  // delete or insert everything",
    "  for i = 1 to m",
    "    for j = 1 to n",
    "      if a[i - 1] == b[j - 1]",
    "        dp[i][j] = dp[i - 1][j - 1]  // same letter: no edit",
    "      else",
    "        dp[i][j] = 1 + min(dp[i - 1][j - 1],  // replace",
    "                           dp[i - 1][j],      // delete",
    "                           dp[i][j - 1])      // insert",
    "  return dp[m][n]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "HORSE → ROS", input: { a: "HORSE", b: "ROS" } },
    { label: "KITTEN → SITTING", input: { a: "KITTEN", b: "SITTING" } },
    { label: "SUNDAY → SATURDAY", input: { a: "SUNDAY", b: "SATURDAY" } },
  ],
  inputHint: "from ; to, e.g. HORSE ; ROS",
  parse: parseTwoStrings,
  format: ({ a, b }) => `${a} ; ${b}`,
  solve({ a, b }) {
    const r = new Recorder();
    const m = a.length;
    const n = b.length;
    const dp: (number | null)[][] = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : null)));
    const rows = ["", ...a];
    const cols = ["", ...b];
    const view = (extra: Partial<TableView>, vars: Var[] = []) => table(rows, cols, dp, extra, vars);
    r.push(1, `Edges first: turning "${a.slice(0, 1)}…" into "" takes i deletes, and "" into "${b.slice(0, 1)}…" takes j inserts.`, view({}));
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++) {
        r.ops++;
        if (a[i - 1] === b[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
          r.push(5, `"${a[i - 1]}" = "${b[j - 1]}": no edit needed, copy the diagonal (${dp[i][j]}).`, view({ current: [i, j], deps: [[i - 1, j - 1]] }));
        } else {
          const rep = dp[i - 1][j - 1] as number;
          const del = dp[i - 1][j] as number;
          const ins = dp[i][j - 1] as number;
          dp[i][j] = 1 + Math.min(rep, del, ins);
          r.push(7, `"${a[i - 1]}" ≠ "${b[j - 1]}": 1 + the cheapest of replace (${rep}), delete (${del}), insert (${ins}) = ${dp[i][j]}.`, view({ current: [i, j], deps: [[i - 1, j - 1], [i - 1, j], [i, j - 1]] }));
        }
      }
    const path: [number, number][] = [];
    const edits: string[] = [];
    let i = m;
    let j = n;
    while (i > 0 || j > 0) {
      path.push([i, j]);
      const here = dp[i][j] as number;
      if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && here === dp[i - 1][j - 1]) {
        i--;
        j--;
      } else if (i > 0 && j > 0 && here === (dp[i - 1][j - 1] as number) + 1) {
        edits.unshift(`replace ${a[i - 1]}→${b[j - 1]}`);
        i--;
        j--;
      } else if (i > 0 && here === (dp[i - 1][j] as number) + 1) {
        edits.unshift(`delete ${a[i - 1]}`);
        i--;
      } else {
        edits.unshift(`insert ${b[j - 1]}`);
        j--;
      }
    }
    path.push([0, 0]);
    r.push(10, `${a} → ${b} takes ${dp[m][n]} edit${dp[m][n] === 1 ? "" : "s"}${edits.length ? `: ${edits.join(", ")}` : ""}.`, view({ path }, [{ label: "edits", value: edits.join(", ") || "none", tone: "good" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: [
        "procedure ed(i, j)",
        "  if i == 0: return j",
        "  if j == 0: return i",
        "  if a[i - 1] == b[j - 1]: return ed(i - 1, j - 1)",
        "  return 1 + min(ed(i - 1, j - 1), ed(i - 1, j), ed(i, j - 1))",
      ],
      unavailable: ({ a, b }) =>
        tooMany(
          countCalls(MAX_CALLS, (tick) => {
            const f = (i: number, j: number) => {
              tick();
              if (i === 0 || j === 0) return;
              if (a[i - 1] === b[j - 1]) f(i - 1, j - 1);
              else {
                f(i - 1, j - 1);
                f(i - 1, j);
                f(i, j - 1);
              }
            };
            f(a.length, b.length);
          }),
        ),
      run: ({ a, b }) =>
        recordCalls("Fix the last letters, recursively.", (call) => {
          const f = (i: number, j: number): number =>
            call(`ed(${i}, ${j})`, i === 0 ? 1 : j === 0 ? 2 : a[i - 1] === b[j - 1] ? 3 : 4, () => {
              if (i === 0) return j;
              if (j === 0) return i;
              if (a[i - 1] === b[j - 1]) return f(i - 1, j - 1);
              return 1 + Math.min(f(i - 1, j - 1), f(i - 1, j), f(i, j - 1));
            });
          return f(a.length, b.length);
        }),
    },
  ],
  legend: tableLegend,
});

/* ---------- 0/1 Knapsack ---------- */

type Item = { w: number; v: number };
type KnapInput = { items: Item[]; cap: number };

const knapsack = defineProblem<KnapInput>({
  slug: "knapsack",
  name: "0/1 Knapsack",
  code: [
    "procedure knapsack(items, W)",
    "  dp[0][*] = 0  // no items, no value",
    "  for i = 1 to n",
    "    for w = 0 to W",
    "      dp[i][w] = dp[i - 1][w]  // skip item i",
    "      if weight[i] <= w",
    "        dp[i][w] = max(dp[i][w], dp[i - 1][w - weight[i]] + value[i])  // take it",
    "  return dp[n][W]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "4 items, capacity 7", input: { items: [{ w: 1, v: 1 }, { w: 3, v: 4 }, { w: 4, v: 5 }, { w: 5, v: 7 }], cap: 7 } },
    { label: "3 items, capacity 5", input: { items: [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }], cap: 5 } },
    { label: "5 items, capacity 10", input: { items: [{ w: 2, v: 6 }, { w: 2, v: 10 }, { w: 3, v: 12 }, { w: 5, v: 13 }, { w: 6, v: 16 }], cap: 10 } },
    {
      label: "8 items, capacity 10",
      input: {
        items: [{ w: 1, v: 2 }, { w: 2, v: 5 }, { w: 3, v: 7 }, { w: 2, v: 4 }, { w: 4, v: 9 }, { w: 1, v: 3 }, { w: 3, v: 6 }, { w: 2, v: 5 }],
        cap: 10,
      },
    },
  ],
  inputHint: "weight:value pairs ; capacity, e.g. 1:1, 3:4, 4:5 ; 7",
  parse(text) {
    const parts = splitTwo(text, "weight:value, … ; capacity");
    if (typeof parts === "string") return parts;
    const pairs = parts[0].split(/[\s,]+/).filter(Boolean);
    if (pairs.length < 1 || pairs.length > 8) return "Use 1–8 items.";
    const items: Item[] = [];
    for (const p of pairs) {
      const m = /^(\d+):(\d+)$/.exec(p);
      if (!m) return `"${p}" should look like weight:value, e.g. 3:4.`;
      const w = Number(m[1]);
      const v = Number(m[2]);
      if (w < 1 || w > 10 || v < 1 || v > 99) return "Weights must be 1–10 and values 1–99.";
      items.push({ w, v });
    }
    const cap = parseInt1(parts[1], "Capacity", 1, 10);
    if (typeof cap === "string") return cap;
    return { items, cap };
  },
  format: ({ items, cap }) => `${items.map((it) => `${it.w}:${it.v}`).join(", ")} ; ${cap}`,
  solve({ items, cap }) {
    const r = new Recorder();
    const n = items.length;
    const dp: (number | null)[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: cap + 1 }, () => (i === 0 ? 0 : null)));
    const rows = ["none", ...items.map((it, i) => `#${i + 1} w${it.w} v${it.v}`)];
    const cols = Array.from({ length: cap + 1 }, (_, w) => String(w));
    const view = (extra: Partial<TableView>, vars: Var[] = []) => table(rows, cols, dp, extra, vars);
    r.push(1, "With no items, every capacity is worth 0.", view({}));
    for (let i = 1; i <= n; i++) {
      const { w: wt, v: val } = items[i - 1];
      for (let w = 0; w <= cap; w++) {
        r.ops++;
        const skip = dp[i - 1][w] as number;
        if (wt > w) {
          dp[i][w] = skip;
          r.push(4, `Capacity ${w}: item #${i} (weight ${wt}) doesn't fit, so skip it: ${skip}.`, view({ current: [i, w], deps: [[i - 1, w]] }));
          continue;
        }
        const take = (dp[i - 1][w - wt] as number) + val;
        dp[i][w] = Math.max(skip, take);
        r.push(6, `Capacity ${w}: skip item #${i} → ${skip}, or take it → ${dp[i - 1][w - wt]} + ${val} = ${take}. Keep ${dp[i][w]}.`, view({ current: [i, w], deps: [[i - 1, w], [i - 1, w - wt]] }));
      }
    }
    const path: [number, number][] = [];
    const taken: number[] = [];
    let w = cap;
    for (let i = n; i >= 1; i--) {
      path.push([i, w]);
      if (dp[i][w] !== dp[i - 1][w]) {
        taken.unshift(i);
        w -= items[i - 1].w;
      }
    }
    path.push([0, w]);
    r.push(7, `Best value: ${dp[n][cap]}. Walking back up, a value that changed from the row above means that item was taken: ${taken.length ? taken.map((i) => `#${i}`).join(", ") : "none"}.`, view({ path }, [{ label: "take", value: taken.map((i) => `#${i}`).join(", ") || "nothing", tone: "good" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: [
        "procedure best(i, w)  // items i.., capacity w",
        "  if i == n: return 0",
        "  skip = best(i + 1, w)",
        "  if weight[i] > w: return skip",
        "  take = best(i + 1, w - weight[i]) + value[i]",
        "  return max(skip, take)",
      ],
      run: ({ items, cap }) =>
        recordCalls("Decide take-or-skip for each item, recursively.", (call) => {
          const f = (i: number, w: number): number =>
            call(`best(${i}, ${w})`, i === items.length ? 1 : 2, () => {
              if (i === items.length) return 0;
              const skip = f(i + 1, w);
              if (items[i].w > w) return skip;
              return Math.max(skip, f(i + 1, w - items[i].w) + items[i].v);
            });
          return f(0, cap);
        }),
    },
  ],
  legend: tableLegend,
});

export const dpProblems: Record<string, AnyProblem> = Object.fromEntries(
  [climbingStairs, coinChange, lcs, editDistance, knapsack].map((p) => [p.slug, p]),
);

