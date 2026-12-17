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
  fmt: (v: number) => string | null = show,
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
    r.push(line, `${label} returns ${fmt(v)}.`, view());
    stack.pop();
    return v;
  };
  const result = body(call);
  r.push(0, `Done: ${fmt(result)}, after ${r.ops.toLocaleString("en-US")} calls. Many of them solved the same subproblem again and again.`, view());
  return { steps: r.steps };
}

const yesNo = (v: number) => (v ? "true" : "false");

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

/* ---------- House Robber ---------- */

const houseRobber = defineProblem<number[]>({
  slug: "house-robber",
  name: "House Robber",
  code: [
    "procedure rob(houses)",
    "  dp[0] = 0; dp[1] = houses[0]  // dp[i] = most from the first i houses",
    "  for i = 2 to n",
    "    dp[i] = max(dp[i - 1], dp[i - 2] + houses[i - 1])  // skip it, or rob it",
    "  return dp[n]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "[2, 7, 9, 3, 1]", input: [2, 7, 9, 3, 1] },
    { label: "[2, 1, 1, 2]", input: [2, 1, 1, 2] },
    { label: "Twelve houses", input: [6, 7, 1, 30, 8, 2, 4, 15, 9, 11, 3, 20] },
  ],
  inputHint: "money in each house, e.g. 2, 7, 9, 3, 1",
  parse: (text) => parseInts(text, { min: 0, max: 99, minLen: 1, maxLen: 14 }),
  format: (xs) => xs.join(", "),
  solve(houses) {
    const r = new Recorder();
    const n = houses.length;
    const dp: (number | null)[] = Array(n + 1).fill(null);
    const cols = dp.map((_, i) => String(i));
    const view = (extra: Partial<TableView>, vars: Var[] = []) => table(["house value", "best so far"], cols, [[null, ...houses], dp], extra, vars);
    dp[0] = 0;
    dp[1] = houses[0];
    r.ops += 2;
    r.push(1, `No houses: 0. Just the first house: rob it, ${houses[0]}.`, view({ current: [1, 1] }));
    for (let i = 2; i <= n; i++) {
      const skip = dp[i - 1] as number;
      const take = (dp[i - 2] as number) + houses[i - 1];
      dp[i] = Math.max(skip, take);
      r.ops++;
      r.push(3, `House ${i} (${houses[i - 1]}): skip it and keep ${skip}, or rob it on top of dp[${i - 2}] = ${dp[i - 2]} for ${take}. ${take > skip ? "Rob it." : "Skip it."}`, view({ current: [1, i], deps: [[1, i - 1], [1, i - 2], [0, i]] }));
    }
    const path: [number, number][] = [];
    const robbed: number[] = [];
    for (let i = n; i >= 1; ) {
      if (i === 1 || (dp[i] as number) !== dp[i - 1]) {
        robbed.push(i);
        path.push([0, i]);
        i -= 2;
      } else i--;
    }
    r.push(4, `The most is ${dp[n]}: rob houses ${robbed.reverse().join(", ")}. Only the last two answers are ever needed, so two variables would do instead of a table.`, view({ path }, [{ label: "robbed", value: robbed.map((i) => houses[i - 1]).join(" + "), tone: "good" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: ["procedure best(i)  // the first i houses", "  if i <= 0: return 0", "  return max(best(i - 1), best(i - 2) + houses[i - 1])"],
      unavailable: (houses) => tooMany(countCalls(MAX_CALLS, (tick) => {
        const f = (i: number): void => { tick(); if (i > 0) { f(i - 1); f(i - 2); } };
        f(houses.length);
      })),
      run: (houses) =>
        recordCalls("Rob or skip the last house, recursively.", (call) => {
          const f = (i: number): number => call(`best(${i})`, i <= 0 ? 1 : 2, () => (i <= 0 ? 0 : Math.max(f(i - 1), f(i - 2) + houses[i - 1])));
          return f(houses.length);
        }),
    },
  ],
  legend: tableLegend,
});

/* ---------- Longest Increasing Subsequence ---------- */

const lis = defineProblem<number[]>({
  slug: "longest-increasing-subsequence",
  name: "Longest Increasing Subsequence",
  code: [
    "procedure lengthOfLIS(nums)",
    "  dp[i] = 1 for every i  // dp[i] = longest ending at nums[i]",
    "  for i = 1 to n - 1",
    "    for j = 0 to i - 1",
    "      if nums[j] < nums[i]: dp[i] = max(dp[i], dp[j] + 1)",
    "  return max(dp)",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: "Each tick is one comparison (DP), one call (recursion), or one binary-search step (patience sorting).",
  presets: [
    { label: "[10, 9, 2, 5, 3, 7, 101, 18]", input: [10, 9, 2, 5, 3, 7, 101, 18] },
    { label: "[0, 1, 0, 3, 2, 3]", input: [0, 1, 0, 3, 2, 3] },
    { label: "Zigzag", input: [3, 1, 8, 2, 5, 4, 9, 6, 7, 10, 0, 11] },
  ],
  inputHint: "numbers, e.g. 10, 9, 2, 5, 3, 7, 101, 18",
  parse: (text) => parseInts(text, { min: -99, max: 999, minLen: 1, maxLen: 14 }),
  format: (xs) => xs.join(", "),
  solve(nums) {
    const r = new Recorder();
    const n = nums.length;
    const dp: (number | null)[] = Array(n).fill(null);
    const prev: number[] = Array(n).fill(-1);
    const cols = nums.map((_, i) => String(i));
    const view = (extra: Partial<TableView>, vars: Var[] = []) => table(["nums", "longest ending here"], cols, [nums, dp], extra, vars);
    r.push(1, "dp[i] is the length of the longest increasing subsequence that ends exactly at nums[i]. On its own, every number is a subsequence of length 1.", view({}));
    for (let i = 0; i < n; i++) {
      dp[i] = 1;
      for (let j = 0; j < i; j++) {
        r.ops++;
        if (nums[j] < nums[i] && (dp[j] as number) + 1 > (dp[i] as number)) {
          dp[i] = (dp[j] as number) + 1;
          prev[i] = j;
          r.push(4, `${nums[j]} < ${nums[i]}: append ${nums[i]} to the best run ending at ${nums[j]} (${dp[j]}). dp[${i}] = ${dp[i]}.`, view({ current: [1, i], deps: [[1, j], [0, j]] }));
        } else {
          r.push(4, nums[j] < nums[i] ? `${nums[j]} < ${nums[i]}, but that gives ${(dp[j] as number) + 1}, no better than ${dp[i]}.` : `${nums[j]} ≥ ${nums[i]}: can't come before it.`, view({ current: [1, i], deps: [[0, j]] }));
        }
      }
    }
    let end = 0;
    for (let i = 1; i < n; i++) if ((dp[i] as number) > (dp[end] as number)) end = i;
    const seq: number[] = [];
    const path: [number, number][] = [];
    for (let i = end; i >= 0; i = prev[i]) {
      seq.push(nums[i]);
      path.push([1, i]);
    }
    r.push(5, `The longest increasing subsequence has length ${dp[end]}: ${seq.reverse().join(", ")}. O(n²).`, view({ path }, [{ label: "LIS", value: seq.join(", "), tone: "good" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "patience",
      label: "Patience sorting (O(n log n))",
      code: ["procedure lengthOfLIS(nums)", "  tails ← []  // tails[k] = smallest end of a run of length k + 1", "  for each x in nums", "    k ← first index with tails[k] >= x  (binary search)", "    if k == length(tails): tails.push(x) else tails[k] ← x", "  return length(tails)"],
      run(nums) {
        const r = new Recorder();
        const tails: number[] = [];
        const view = (hot?: number): CallsView => ({ kind: "calls", stack: tails.map((t, k) => `length ${k + 1}: ends at ${t}${k === hot ? "  ←" : ""}`), vars: [{ label: "longest", value: String(tails.length), tone: "good" }] });
        r.push(1, "Keep, for every length, the smallest number a run of that length can end with. Smaller ends leave more room to grow.", view());
        for (const x of nums) {
          let lo = 0;
          let hi = tails.length;
          while (lo < hi) {
            r.ops++;
            const mid = (lo + hi) >> 1;
            if (tails[mid] < x) lo = mid + 1;
            else hi = mid;
          }
          if (lo === tails.length) r.ops++;
          if (lo === tails.length) tails.push(x);
          else tails[lo] = x;
          r.push(4, lo === tails.length - 1 && tails[lo] === x ? `${x} extends the longest run: length ${tails.length}.` : `${x} becomes a smaller end for runs of length ${lo + 1}.`, view(lo));
        }
        r.push(5, `Length ${tails.length}, using binary search on tails: O(n log n). (tails itself isn't the subsequence.)`, view());
        return { steps: r.steps };
      },
    },
    {
      id: "recursion",
      label: "Plain recursion",
      code: ["procedure best(i, prev)  // longest from i on, above prev", "  if i == n: return 0", "  skip ← best(i + 1, prev)", "  if nums[i] > prev: take ← 1 + best(i + 1, nums[i])", "  return max(skip, take)"],
      unavailable: (nums) => tooMany(countCalls(MAX_CALLS, (tick) => {
        const f = (i: number, prev: number): void => { tick(); if (i < nums.length) { f(i + 1, prev); if (nums[i] > prev) f(i + 1, nums[i]); } };
        f(0, -Infinity);
      })),
      run: (nums) =>
        recordCalls("Take or skip each number, recursively.", (call) => {
          const f = (i: number, prev: number): number =>
            call(`best(${i}, ${prev === -Infinity ? "−∞" : prev})`, i === nums.length ? 1 : 2, () => {
              if (i === nums.length) return 0;
              const skip = f(i + 1, prev);
              return nums[i] > prev ? Math.max(skip, 1 + f(i + 1, nums[i])) : skip;
            });
          return f(0, -Infinity);
        }),
    },
  ],
  legend: tableLegend,
});

/* ---------- Word Break ---------- */

type WordBreakInput = { s: string; words: string[] };

const wordBreak = defineProblem<WordBreakInput>({
  slug: "word-break",
  name: "Word Break",
  code: [
    "procedure wordBreak(s, words)",
    "  ok[0] = true  // the empty prefix splits trivially",
    "  for i = 1 to n",
    "    for each word w ending at i",
    "      if ok[i - len(w)] and s[i - len(w)..i - 1] == w",
    "        ok[i] = true",
    "  return ok[n]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "leetcode ; leet, code", input: { s: "leetcode", words: ["leet", "code"] } },
    { label: "catsandog (no)", input: { s: "catsandog", words: ["cats", "dog", "sand", "and", "cat"] } },
    { label: "Many ways to start", input: { s: "aaaaaaaab", words: ["a", "aa", "aaa", "aaaa"] } },
  ],
  inputHint: "string ; words, e.g. leetcode ; leet, code",
  parse(text) {
    const parts = splitTwo(text, "string ; words");
    if (typeof parts === "string") return parts;
    const s = parts[0].toLowerCase();
    if (!/^[a-z]{1,14}$/.test(s)) return "The string must be 1–14 letters.";
    const words = [...new Set(parts[1].toLowerCase().split(/[\s,]+/).filter(Boolean))];
    if (!words.length || words.length > 6 || words.some((w) => !/^[a-z]{1,8}$/.test(w))) return "Give 1–6 words of up to 8 letters.";
    return { s, words };
  },
  format: ({ s, words }) => `${s} ; ${words.join(", ")}`,
  solve({ s, words }) {
    const r = new Recorder();
    const n = s.length;
    const ok: (string | null)[] = Array(n + 1).fill(null);
    const via: string[] = Array(n + 1).fill("");
    const view = (extra: Partial<TableView>, vars: Var[] = []): TableView => ({ kind: "table", rowLabels: ["letter", "splits?"], colLabels: ok.map((_, i) => String(i)), values: [["", ...s], [...ok]], vars, ...extra });
    ok[0] = "✓";
    r.ops++;
    r.push(1, "ok[i] says whether the first i letters can be split into dictionary words. The empty prefix can.", view({ current: [1, 0] }));
    for (let i = 1; i <= n; i++) {
      ok[i] = "✗";
      for (const w of words) {
        if (w.length > i) continue;
        r.ops++;
        const start = i - w.length;
        const hit = ok[start] === "✓" && s.slice(start, i) === w;
        r.push(4, hit ? `"${s.slice(0, start)}" splits (ok[${start}]), and "${w}" fills letters ${start}–${i - 1}. So ok[${i}] = ✓.` : `"${w}" ending at ${i}: ${ok[start] !== "✓" ? `ok[${start}] is ✗` : `"${s.slice(start, i)}" isn't "${w}"`}.`, view({ current: [1, i], deps: [[1, start]] }));
        if (hit) {
          ok[i] = "✓";
          via[i] = w;
          break;
        }
      }
    }
    if (ok[n] !== "✓") {
      r.push(6, `ok[${n}] is ✗: "${s}" can't be split.`, view({}));
      return { steps: r.steps };
    }
    const parts: string[] = [];
    const path: [number, number][] = [];
    for (let i = n; i > 0; i -= via[i].length) {
      parts.push(via[i]);
      path.push([1, i]);
    }
    path.push([1, 0]);
    r.push(6, `ok[${n}] is ✓: ${parts.reverse().join(" + ")}.`, view({ path }, [{ label: "split", value: parts.join(" "), tone: "good" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: ["procedure canSplit(i)  // from letter i on", "  if i == n: return true", "  for each word w that starts at i", "    if canSplit(i + len(w)): return true", "  return false"],
      unavailable: ({ s, words }) => tooMany(countCalls(MAX_CALLS, (tick) => {
        const f = (i: number): boolean => { tick(); if (i === s.length) return true; for (const w of words) if (s.startsWith(w, i) && f(i + w.length)) return true; return false; };
        f(0);
      })),
      run: ({ s, words }) =>
        recordCalls("Try every word that fits at the front, recursively.", (call) => {
          const f = (i: number): number =>
            call(`canSplit(${i})`, i === s.length ? 1 : 3, () => {
              if (i === s.length) return 1;
              for (const w of words) if (s.startsWith(w, i) && f(i + w.length)) return 1;
              return 0;
            });
          return f(0);
        }, yesNo),
    },
  ],
  legend: tableLegend,
});

/* ---------- Partition Equal Subset Sum ---------- */

const partitionSubset = defineProblem<number[]>({
  slug: "partition-equal-subset-sum",
  name: "Partition Equal Subset Sum",
  code: [
    "procedure canPartition(nums)",
    "  if sum is odd: return false",
    "  target = sum / 2; can[0][0] = true",
    "  for i = 1 to n  // using the first i numbers",
    "    for t = 0 to target",
    "      can[i][t] = can[i - 1][t] or (t >= nums[i - 1] and can[i - 1][t - nums[i - 1]])",
    "  return can[n][target]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "[1, 5, 11, 5]", input: [1, 5, 11, 5] },
    { label: "[1, 2, 3, 8] (no)", input: [1, 2, 3, 8] },
    { label: "All even, odd half (no)", input: [2, 4, 2, 4, 2, 4, 4] },
    { label: "[3, 1, 4, 2, 2, 6]", input: [3, 1, 4, 2, 2, 6] },
  ],
  inputHint: "positive numbers, e.g. 1, 5, 11, 5",
  parse(text) {
    const nums = parseInts(text, { min: 1, max: 20, minLen: 1, maxLen: 7 });
    if (typeof nums === "string") return nums;
    if (nums.reduce((s, v) => s + v, 0) > 40) return "Keep the total at 40 or less, so the table fits.";
    return nums;
  },
  format: (xs) => xs.join(", "),
  solve(nums) {
    const r = new Recorder();
    const sum = nums.reduce((s, v) => s + v, 0);
    if (sum % 2) {
      r.ops++;
      r.push(1, `The total is ${sum}, which is odd: two equal halves are impossible.`, table(["sum"], [String(sum)], [[sum]], {}, []));
      return { steps: r.steps };
    }
    const target = sum / 2;
    const n = nums.length;
    const can: (string | null)[][] = Array.from({ length: n + 1 }, () => Array(target + 1).fill(null));
    const rows = ["none", ...nums.map((v, i) => `+${v} (#${i + 1})`)];
    const view = (extra: Partial<TableView>, vars: Var[] = []): TableView => ({ kind: "table", rowLabels: rows, colLabels: can[0].map((_, t) => String(t)), values: can.map((row) => [...row]), vars: [{ label: "target", value: String(target) }, ...vars], ...extra });
    for (let t = 0; t <= target; t++) can[0][t] = t === 0 ? "✓" : "✗";
    r.ops += target + 1;
    r.push(2, `The total is ${sum}, so look for a subset summing to ${target}: the rest is automatically the other half. With no numbers, only 0 is reachable. (This is 0/1 knapsack with yes/no answers.)`, view({ current: [0, 0] }));
    for (let i = 1; i <= n; i++) {
      const v = nums[i - 1];
      for (let t = 0; t <= target; t++) {
        r.ops++;
        const skip = can[i - 1][t] === "✓";
        const take = t >= v && can[i - 1][t - v] === "✓";
        can[i][t] = skip || take ? "✓" : "✗";
        if (t === 0 || (!skip && !take && t < v)) continue;
        r.push(5, `Sum ${t} with the first ${i}: ${skip ? `already reachable without ${v}` : take ? `reachable by adding ${v} to ${t - v}` : `not reachable`}.`, view({ current: [i, t], deps: t >= v ? [[i - 1, t], [i - 1, t - v]] : [[i - 1, t]] }));
      }
    }
    const yes = can[n][target] === "✓";
    const path: [number, number][] = [];
    const pick: number[] = [];
    if (yes)
      for (let i = n, t = target; i > 0; i--) {
        path.push([i, t]);
        if (can[i - 1][t] !== "✓") {
          pick.push(nums[i - 1]);
          t -= nums[i - 1];
        }
      }
    r.push(6, yes ? `can[${n}][${target}] = ✓: ${pick.reverse().join(" + ")} = ${target}, and the rest makes the other ${target}.` : `can[${n}][${target}] = ✗: no subset sums to ${target}.`, view({ path }, yes ? [{ label: "half", value: pick.join(" + "), tone: "good" }] : []));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: ["procedure can(i, t)  // reach t with numbers i.. on", "  if t == 0: return true", "  if i == n or t < 0: return false", "  return can(i + 1, t - nums[i]) or can(i + 1, t)"],
      unavailable: (nums) => tooMany(countCalls(MAX_CALLS, (tick) => {
        const target = nums.reduce((s, v) => s + v, 0) / 2;
        const f = (i: number, t: number): boolean => { tick(); if (t === 0) return true; if (i === nums.length || t < 0) return false; return f(i + 1, t - nums[i]) || f(i + 1, t); };
        if (Number.isInteger(target)) f(0, target);
      })),
      run: (nums) =>
        recordCalls("Take or leave each number, recursively.", (call) => {
          const sum = nums.reduce((s, v) => s + v, 0);
          if (sum % 2) return 0;
          const f = (i: number, t: number): number =>
            call(`can(${i}, ${t})`, t === 0 ? 1 : 2, () => {
              if (t === 0) return 1;
              if (i === nums.length || t < 0) return 0;
              return f(i + 1, t - nums[i]) || f(i + 1, t);
            });
          return f(0, sum / 2);
        }, yesNo),
    },
  ],
  legend: tableLegend,
});

/* ---------- Unique Paths ---------- */

type GridSize = { m: number; n: number };

const uniquePaths = defineProblem<GridSize>({
  slug: "unique-paths",
  name: "Unique Paths",
  code: [
    "procedure uniquePaths(m, n)",
    "  dp[0][*] = 1; dp[*][0] = 1  // one way along an edge",
    "  for i = 1 to m - 1",
    "    for j = 1 to n - 1",
    "      dp[i][j] = dp[i - 1][j] + dp[i][j - 1]  // from above or from the left",
    "  return dp[m - 1][n - 1]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "3 × 7", input: { m: 3, n: 7 } },
    { label: "3 × 3", input: { m: 3, n: 3 } },
    { label: "6 × 6", input: { m: 6, n: 6 } },
  ],
  inputHint: "rows ; columns, e.g. 3 ; 7",
  parse(text) {
    const parts = splitTwo(text, "rows ; columns");
    if (typeof parts === "string") return parts;
    const m = parseInt1(parts[0], "Rows", 1, 8);
    if (typeof m === "string") return m;
    const n = parseInt1(parts[1], "Columns", 1, 8);
    if (typeof n === "string") return n;
    return { m, n };
  },
  format: ({ m, n }) => `${m} ; ${n}`,
  solve({ m, n }) {
    const r = new Recorder();
    const dp: (number | null)[][] = Array.from({ length: m }, () => Array(n).fill(null));
    const view = (extra: Partial<TableView>) => table(dp.map((_, i) => String(i)), dp[0].map((_, j) => String(j)), dp, extra, []);
    for (let i = 0; i < m; i++) dp[i][0] = 1;
    for (let j = 0; j < n; j++) dp[0][j] = 1;
    r.ops += m + n - 1;
    r.push(1, "The robot only moves right or down. Every cell on the top row or left column has exactly one way in: a straight line.", view({ current: [0, 0] }));
    for (let i = 1; i < m; i++)
      for (let j = 1; j < n; j++) {
        dp[i][j] = (dp[i - 1][j] as number) + (dp[i][j - 1] as number);
        r.ops++;
        r.push(4, `Cell (${i}, ${j}) is entered from above (${dp[i - 1][j]} ways) or from the left (${dp[i][j - 1]}): ${dp[i][j]}.`, view({ current: [i, j], deps: [[i - 1, j], [i, j - 1]] }));
      }
    r.push(5, `${dp[m - 1][n - 1]} paths to the bottom-right corner, from ${m * n} cells. (It's also C(${m + n - 2}, ${m - 1}): choose which moves go down.)`, view({ path: [[m - 1, n - 1]] }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: ["procedure paths(i, j)", "  if i == 0 or j == 0: return 1", "  return paths(i - 1, j) + paths(i, j - 1)"],
      unavailable: ({ m, n }) => tooMany(countCalls(MAX_CALLS, (tick) => {
        const f = (i: number, j: number): void => { tick(); if (i && j) { f(i - 1, j); f(i, j - 1); } };
        f(m - 1, n - 1);
      })),
      run: ({ m, n }) =>
        recordCalls("Count paths into the corner from above and from the left, recursively.", (call) => {
          const f = (i: number, j: number): number => call(`paths(${i}, ${j})`, i === 0 || j === 0 ? 1 : 2, () => (i === 0 || j === 0 ? 1 : f(i - 1, j) + f(i, j - 1)));
          return f(m - 1, n - 1);
        }),
    },
  ],
  legend: tableLegend,
});

/* ---------- Decode Ways ---------- */

const decodeWays = defineProblem<{ s: string }>({
  slug: "decode-ways",
  name: "Decode Ways",
  code: [
    "procedure numDecodings(s)  // 'A' = 1 … 'Z' = 26",
    "  dp[0] = 1  // dp[i] = ways to decode the first i digits",
    "  for i = 1 to n",
    "    if s[i - 1] ≠ '0': dp[i] += dp[i - 1]  // one-digit letter",
    "    if 10 <= s[i - 2..i - 1] <= 26: dp[i] += dp[i - 2]  // two-digit letter",
    "  return dp[n]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: RACE_HINT,
  presets: [
    { label: "226", input: { s: "226" } },
    { label: "11106", input: { s: "11106" } },
    { label: "1111111111", input: { s: "1111111111" } },
  ],
  inputHint: "digits, e.g. 226",
  parse(text) {
    const s = text.trim();
    if (!/^\d{1,14}$/.test(s)) return "Use 1 to 14 digits.";
    // Wrapped in an object: a bare string result would read as a parse error.
    return { s };
  },
  format: ({ s }) => s,
  solve({ s }) {
    const r = new Recorder();
    const n = s.length;
    const dp: (number | null)[] = Array(n + 1).fill(null);
    const view = (extra: Partial<TableView>): TableView => ({ kind: "table", rowLabels: ["digit", "ways"], colLabels: dp.map((_, i) => String(i)), values: [["", ...s], dp.map((v) => (v === null ? null : String(v)))], vars: [], ...extra });
    dp[0] = 1;
    r.ops++;
    r.push(1, "dp[i] = ways to decode the first i digits. The empty prefix has one decoding: nothing.", view({ current: [1, 0] }));
    for (let i = 1; i <= n; i++) {
      dp[i] = 0;
      r.ops++;
      const deps: [number, number][] = [];
      const why: string[] = [];
      if (s[i - 1] !== "0") {
        dp[i] = (dp[i] as number) + (dp[i - 1] as number);
        deps.push([1, i - 1]);
        why.push(`'${s[i - 1]}' alone is ${String.fromCharCode(64 + Number(s[i - 1]))}: +${dp[i - 1]}`);
      } else why.push("'0' can't stand alone");
      const two = i >= 2 ? Number(s.slice(i - 2, i)) : 0;
      if (i >= 2 && two >= 10 && two <= 26) {
        dp[i] = (dp[i] as number) + (dp[i - 2] as number);
        deps.push([1, i - 2]);
        why.push(`'${two}' is ${String.fromCharCode(64 + two)}: +${dp[i - 2]}`);
      } else if (i >= 2) why.push(`'${s.slice(i - 2, i)}' isn't a letter`);
      r.push(deps.length > 1 ? 4 : 3, `Digit ${i}: ${why.join("; ")}. dp[${i}] = ${dp[i]}.`, view({ current: [1, i], deps }));
    }
    r.push(5, `${dp[n]} way${dp[n] === 1 ? "" : "s"} to decode "${s}". Like Climbing Stairs, with conditions on the steps.`, view({ path: [[1, n]] }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: ["procedure ways(i)  // from digit i on", "  if i == n: return 1", "  if s[i] == '0': return 0", "  total ← ways(i + 1)", "  if s[i..i + 1] <= 26: total += ways(i + 2)", "  return total"],
      unavailable: ({ s }) => tooMany(countCalls(MAX_CALLS, (tick) => {
        const f = (i: number): void => { tick(); if (i < s.length && s[i] !== "0") { f(i + 1); if (i + 1 < s.length && Number(s.slice(i, i + 2)) <= 26) f(i + 2); } };
        f(0);
      })),
      run: ({ s }) =>
        recordCalls("Decode one or two digits off the front, recursively.", (call) => {
          const f = (i: number): number =>
            call(`ways(${i})`, i === s.length ? 1 : 3, () => {
              if (i === s.length) return 1;
              if (s[i] === "0") return 0;
              let total = f(i + 1);
              if (i + 1 < s.length && Number(s.slice(i, i + 2)) <= 26) total += f(i + 2);
              return total;
            });
          return f(0);
        }),
    },
  ],
  legend: tableLegend,
});

/* ---------- Maximum Profit in Job Scheduling ---------- */

type Job = { s: number; e: number; p: number };

function parseJobs(text: string): Job[] | string {
  const parts = text.split(/,|;/).map((x) => x.trim()).filter(Boolean);
  if (!parts.length || parts.length > 10) return "Give 1 to 10 jobs.";
  const jobs: Job[] = [];
  for (const part of parts) {
    const m = /^(\d+)\s*[-–]\s*(\d+)\s*:\s*(\d+)$/.exec(part);
    if (!m) return `Write each job as start-end:profit, e.g. 1-3:50 ("${part}" doesn't fit).`;
    const [s, e, p] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (s >= e || e > 99) return "Each job needs start < end, with times up to 99.";
    if (p < 1 || p > 999) return "Profits must be 1 to 999.";
    jobs.push({ s, e, p });
  }
  return jobs;
}

const jobsOf = (start: number[], end: number[], profit: number[]): Job[] => start.map((s, i) => ({ s, e: end[i], p: profit[i] }));

/** Jobs sorted by end, and for each job i (1-based) how many jobs end by its start. */
function prepJobs(input: Job[]) {
  const jobs = [...input].sort((x, y) => x.e - y.e || x.s - y.s);
  const ends = jobs.map((j) => j.e);
  const prev = jobs.map((j) => {
    let lo = 0;
    let hi = ends.length;
    let steps = 0;
    while (lo < hi) {
      steps++;
      const mid = (lo + hi) >> 1;
      if (ends[mid] <= j.s) lo = mid + 1;
      else hi = mid;
    }
    return { k: lo, steps };
  });
  return { jobs, prev };
}

const jobScheduling = defineProblem<Job[]>({
  slug: "maximum-profit-in-job-scheduling",
  name: "Maximum Profit in Job Scheduling",
  code: [
    "procedure jobScheduling(jobs)",
    "  sort jobs by end time",
    "  dp[0] ← 0  // dp[i] = most profit using only the first i jobs",
    "  for i = 1 to n",
    "    k ← number of jobs that end by job i's start  // binary search on end times",
    "    dp[i] ← max(dp[i − 1], dp[k] + profit[i])  // skip job i, or take it",
    "  return dp[n]",
  ],
  opsLabel: ["operation", "operations"],
  raceHint: "Each tick is one table cell or binary-search step (DP), or one call (recursion).",
  presets: [
    { label: "LeetCode example 1", input: jobsOf([1, 2, 3, 3], [3, 4, 5, 6], [50, 10, 40, 70]) },
    { label: "LeetCode example 2", input: jobsOf([1, 2, 3, 4, 6], [3, 5, 10, 6, 9], [20, 20, 100, 70, 60]) },
    { label: "Ten jobs", input: jobsOf([1, 2, 4, 6, 5, 7, 9, 11, 10, 13], [3, 5, 6, 8, 9, 10, 12, 14, 15, 16], [20, 30, 25, 40, 60, 35, 50, 45, 70, 30]) },
  ],
  inputHint: "jobs as start-end:profit, e.g. 1-3:50, 2-4:10, 3-5:40, 3-6:70",
  parse: parseJobs,
  format: (jobs) => jobs.map((j) => `${j.s}-${j.e}:${j.p}`).join(", "),
  solve(input) {
    const r = new Recorder();
    const { jobs, prev } = prepJobs(input);
    const n = jobs.length;
    const dp: (number | null)[] = Array(n + 1).fill(null);
    const view = (extra: Partial<TableView>, vars: Var[] = []): TableView => ({
      kind: "table",
      rowLabels: ["job (start–end)", "profit", "best"],
      colLabels: dp.map((_, i) => String(i)),
      values: [["none", ...jobs.map((j) => `${j.s}–${j.e}`)], ["", ...jobs.map((j) => String(j.p))], dp.map(show)],
      vars,
      ...extra,
    });
    r.ops += Math.max(1, Math.round(n * Math.log2(Math.max(2, n))));
    r.push(1, `Sort by end time. Then any job that finishes before job i starts sits somewhere to its left, and those that do form a prefix, so a binary search finds them.`, view({}));
    dp[0] = 0;
    r.ops++;
    r.push(2, "No jobs: no profit.", view({ current: [2, 0] }));
    for (let i = 1; i <= n; i++) {
      const j = jobs[i - 1];
      const { k, steps } = prev[i - 1];
      r.ops += steps;
      r.push(4, `Job ${i} runs ${j.s}–${j.e}. Binary search over the end times: the first ${k} job${k === 1 ? "" : "s"} end by time ${j.s}, so taking job ${i} can build on dp[${k}].`, view({ deps: [[2, k], [0, i]] }, [{ label: "k", value: String(k) }]));
      const skip = dp[i - 1] as number;
      const take = (dp[k] as number) + j.p;
      dp[i] = Math.max(skip, take);
      r.ops++;
      r.push(5, `Skip it and keep ${skip}, or take it: dp[${k}] + ${j.p} = ${take}. ${take > skip ? "Take it." : "Skip it."}`, view({ current: [2, i], deps: [[2, i - 1], [2, k], [1, i]] }, [{ label: "k", value: String(k) }]));
    }
    const path: [number, number][] = [];
    const taken: string[] = [];
    for (let i = n; i > 0; ) {
      if (dp[i] === dp[i - 1]) i--;
      else {
        path.push([0, i], [1, i]);
        taken.unshift(`${jobs[i - 1].s}–${jobs[i - 1].e}`);
        i = prev[i - 1].k;
      }
    }
    r.push(6, `The most profit is ${dp[n]}, from jobs ${taken.join(", ")}. O(n log n): the sort plus one binary search per job.`, view({ path }, [{ label: "jobs", value: taken.join(", "), tone: "good" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursion",
      label: "Plain recursion",
      code: ["procedure best(i)  // the first i jobs, sorted by end", "  if i = 0: return 0", "  return max(best(i − 1), best(k(i)) + profit[i])"],
      unavailable: (input) => {
        const { prev } = prepJobs(input);
        return tooMany(countCalls(MAX_CALLS, (tick) => {
          const f = (i: number): void => {
            tick();
            if (i > 0) {
              f(i - 1);
              f(prev[i - 1].k);
            }
          };
          f(input.length);
        }));
      },
      run: (input) => {
        const { jobs, prev } = prepJobs(input);
        return recordCalls("Take or skip the last job, recursively, without remembering answers.", (call) => {
          const f = (i: number): number => call(`best(${i})`, i === 0 ? 1 : 2, () => (i === 0 ? 0 : Math.max(f(i - 1), f(prev[i - 1].k) + jobs[i - 1].p)));
          return f(jobs.length);
        });
      },
    },
  ],
  legend: tableLegend,
});

export const dpProblems: Record<string, AnyProblem> = Object.fromEntries(
  [climbingStairs, houseRobber, coinChange, lis, wordBreak, decodeWays, uniquePaths, lcs, editDistance, knapsack, partitionSubset, jobScheduling].map((p) => [p.slug, p]),
);

