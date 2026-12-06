/**
 * Recursion & backtracking problems. Tree problems draw their recursion tree; N-Queens and word
 * search draw a board. One op = one call (tree problems) or one square checked (boards).
 */
import {
  defineProblem,
  fmtList,
  parseInt1,
  parseInts,
  Recorder,
  splitTwo,
  TreeBuilder,
  type AnyProblem,
  type GridView,
  type Tone,
  type Var,
} from "./types";

const treeLegend = [
  { label: "Current call", className: "bg-brand" },
  { label: "Solution", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Pruned / dead end", className: "border border-dashed border-red-500 bg-red-500/10" },
];

/* ---------- Subsets ---------- */

const subsets = defineProblem<number[]>({
  slug: "subsets",
  name: "Subsets",
  code: [
    "procedure subsets(nums)",
    "  backtrack(0, [])",
    "",
    "procedure backtrack(start, path)",
    "  record a copy of path  // every call is a subset",
    "  for i = start to n - 1",
    "    path.push(nums[i])",
    "    backtrack(i + 1, path)",
    "    path.pop()  // undo the choice",
  ],
  opsLabel: ["call", "calls"],
  presets: [
    { label: "[1, 2, 3]", input: [1, 2, 3] },
    { label: "[1, 2, 3, 4]", input: [1, 2, 3, 4] },
    { label: "[5, 9]", input: [5, 9] },
  ],
  inputHint: "1–4 different numbers, e.g. 1, 2, 3",
  parse(text) {
    const nums = parseInts(text, { min: -9, max: 99, minLen: 1, maxLen: 4 });
    if (typeof nums === "string") return nums;
    return new Set(nums).size === nums.length ? nums : "Use different numbers.";
  },
  format: (nums) => nums.join(", "),
  solve(nums) {
    const r = new Recorder();
    const t = new TreeBuilder();
    const results: string[] = [];
    const path: number[] = [];
    const vars = (): Var[] => [
      { label: "path", value: fmtList(path) },
      { label: "subsets", value: String(results.length), tone: "good" },
    ];
    const res = () => ({ label: "Subsets found", items: [...results] });
    const go = (start: number, parent: number | null) => {
      r.ops++;
      const id = t.add(parent, fmtList(path), "solution");
      results.push(fmtList(path));
      r.push(4, `Every call is a subset: record ${fmtList(path)}.`, t.view(id, vars(), res()));
      for (let i = start; i < nums.length; i++) {
        path.push(nums[i]);
        r.push(6, `Choose ${nums[i]}. Only later numbers can follow, so no subset is built twice.`, t.view(id, vars(), res()));
        go(i + 1, id);
        path.pop();
        r.push(8, `Back at ${fmtList(path)}: undo ${nums[i]} and try the next choice.`, t.view(id, vars(), res()));
      }
      t.resolve(id);
    };
    go(0, null);
    r.push(1, `Done: ${results.length} subsets (2^${nums.length}), one per call.`, t.view(null, vars(), res()));
    return { steps: r.steps, tree: t.nodes };
  },
  legend: [treeLegend[0], { label: "Subset (every call)", className: treeLegend[1].className }],
});

/* ---------- Permutations ---------- */

const permutations = defineProblem<number[]>({
  slug: "permutations",
  name: "Permutations",
  code: [
    "procedure permute(nums)",
    "  backtrack([])",
    "",
    "procedure backtrack(path)",
    "  if length(path) == n",
    "    record a copy of path",
    "    return",
    "  for each x in nums not in path",
    "    path.push(x)",
    "    backtrack(path)",
    "    path.pop()  // undo the choice",
  ],
  opsLabel: ["call", "calls"],
  presets: [
    { label: "[1, 2, 3]", input: [1, 2, 3] },
    { label: "[1, 2, 3, 4]", input: [1, 2, 3, 4] },
    { label: "[7, 8]", input: [7, 8] },
  ],
  inputHint: "1–4 different numbers, e.g. 1, 2, 3",
  parse(text) {
    const nums = parseInts(text, { min: -9, max: 99, minLen: 1, maxLen: 4 });
    if (typeof nums === "string") return nums;
    return new Set(nums).size === nums.length ? nums : "Use different numbers.";
  },
  format: (nums) => nums.join(", "),
  solve(nums) {
    const r = new Recorder();
    const t = new TreeBuilder();
    const results: string[] = [];
    const path: number[] = [];
    const vars = (): Var[] => [
      { label: "path", value: fmtList(path) },
      { label: "permutations", value: String(results.length), tone: "good" },
    ];
    const res = () => ({ label: "Permutations found", items: [...results] });
    const go = (parent: number | null) => {
      r.ops++;
      const full = path.length === nums.length;
      const id = t.add(parent, fmtList(path), full ? "solution" : "normal");
      if (full) {
        results.push(fmtList(path));
        r.push(5, `All ${nums.length} numbers used: record ${fmtList(path)}.`, t.view(id, vars(), res()));
        t.resolve(id);
        return;
      }
      r.push(7, `${fmtList(path)}: try each number not used yet.`, t.view(id, vars(), res()));
      for (const x of nums) {
        if (path.includes(x)) continue;
        path.push(x);
        r.push(8, `Choose ${x}.`, t.view(id, vars(), res()));
        go(id);
        path.pop();
        r.push(10, `Back at ${fmtList(path)}: undo ${x}.`, t.view(id, vars(), res()));
      }
      t.resolve(id);
    };
    go(null);
    r.push(1, `Done: ${results.length} permutations (${nums.length}!).`, t.view(null, vars(), res()));
    return { steps: r.steps, tree: t.nodes };
  },
  legend: [treeLegend[0], { label: "Full permutation", className: treeLegend[1].className }],
});

/* ---------- Combination Sum ---------- */

type CombInput = { cands: number[]; target: number };

const combLabel = (path: number[], sum: number) => (path.length ? `${fmtList(path)} =${sum}` : "[] =0");

function combinationTreeSize({ cands, target }: CombInput, limit: number) {
  let nodes = 0;
  const go = (start: number, sum: number) => {
    if (++nodes > limit) throw new Error("limit");
    if (sum >= target) return;
    for (let i = start; i < cands.length; i++) go(i, sum + cands[i]);
  };
  try {
    go(0, 0);
    return nodes;
  } catch {
    return Infinity;
  }
}

const combinationSum = defineProblem<CombInput>({
  slug: "combination-sum",
  name: "Combination Sum",
  code: [
    "procedure combinationSum(cands, target)  // cands sorted",
    "  backtrack(0, [], 0)",
    "",
    "procedure backtrack(start, path, sum)",
    "  if sum == target",
    "    record a copy of path; return",
    "  for i = start to n - 1",
    "    if sum + cands[i] > target",
    "      break  // sorted: every later candidate is too big too",
    "    path.push(cands[i])",
    "    backtrack(i, path, sum + cands[i])  // i: reuse allowed",
    "    path.pop()",
  ],
  opsLabel: ["call", "calls"],
  presets: [
    { label: "[2, 3, 6, 7], target 7", input: { cands: [2, 3, 6, 7], target: 7 } },
    { label: "[2, 3, 5], target 8", input: { cands: [2, 3, 5], target: 8 } },
    { label: "[3, 4, 5], target 11", input: { cands: [3, 4, 5], target: 11 } },
  ],
  inputHint: "candidates ; target, e.g. 2, 3, 6, 7 ; 7",
  parse(text) {
    const parts = splitTwo(text, "candidates ; target");
    if (typeof parts === "string") return parts;
    const cands = parseInts(parts[0], { min: 2, max: 20, minLen: 1, maxLen: 4 });
    if (typeof cands === "string") return cands;
    const target = parseInt1(parts[1], "Target", 1, 15);
    if (typeof target === "string") return target;
    return { cands: [...new Set(cands)].sort((a, b) => a - b), target };
  },
  format: ({ cands, target }) => `${cands.join(", ")} ; ${target}`,
  solve({ cands, target }) {
    const r = new Recorder();
    const t = new TreeBuilder();
    const results: string[] = [];
    const path: number[] = [];
    const vars = (sum: number): Var[] => [
      { label: "path", value: fmtList(path) },
      { label: "sum", value: `${sum} / ${target}` },
    ];
    const res = () => ({ label: "Combinations found", items: [...results] });
    const go = (start: number, sum: number, parent: number | null) => {
      r.ops++;
      const hit = sum === target;
      const id = t.add(parent, combLabel(path, sum), hit ? "solution" : "normal");
      if (hit) {
        results.push(fmtList(path));
        r.push(5, `${fmtList(path)} adds up to ${target}: record it.`, t.view(id, vars(sum), res()));
        t.resolve(id);
        return;
      }
      r.push(6, `${combLabel(path, sum)}: try candidates from ${cands[start]} on.`, t.view(id, vars(sum), res()));
      for (let i = start; i < cands.length; i++) {
        if (sum + cands[i] > target) {
          t.add(id, `+${cands[i]} ✗`, "pruned");
          r.push(8, `${sum} + ${cands[i]} > ${target}. The rest are even bigger, so cut this whole branch here.`, t.view(id, vars(sum), res()));
          break;
        }
        path.push(cands[i]);
        go(i, sum + cands[i], id);
        path.pop();
        r.push(11, `Back at ${combLabel(path, sum)}: undo ${cands[i]}.`, t.view(id, vars(sum), res()));
      }
      t.resolve(id);
    };
    go(0, 0, null);
    r.push(1, results.length ? `Done: ${results.length} combination${results.length === 1 ? "" : "s"} in ${r.ops} calls.` : `Done: no combination adds up to ${target}.`, t.view(null, vars(0), res()));
    return { steps: r.steps, tree: t.nodes };
  },
  rivals: [
    {
      id: "no-pruning",
      label: "No pruning",
      code: [
        "procedure combinationSumBrute(cands, target)",
        "  backtrack(0, [], 0)",
        "",
        "procedure backtrack(start, path, sum)",
        "  if sum > target: return  // only notices after going over",
        "  if sum == target",
        "    record a copy of path; return",
        "  for i = start to n - 1",
        "    path.push(cands[i])",
        "    backtrack(i, path, sum + cands[i])",
        "    path.pop()",
      ],
      unavailable: (input) =>
        combinationTreeSize(input, 600) === Infinity ? "Without pruning this input makes over 600 calls: too many to draw. Try a smaller target." : null,
      run({ cands, target }) {
        const r = new Recorder();
        const t = new TreeBuilder();
        const results: string[] = [];
        const path: number[] = [];
        const res = () => ({ label: "Combinations found", items: [...results] });
        const go = (start: number, sum: number, parent: number | null) => {
          r.ops++;
          const over = sum > target;
          const hit = sum === target;
          const id = t.add(parent, combLabel(path, sum), over ? "pruned" : hit ? "solution" : "normal");
          if (over) {
            r.push(4, `${sum} > ${target}: a dead end, found only after making the call.`, t.view(id, [], res()));
            t.resolve(id);
            return;
          }
          if (hit) {
            results.push(fmtList(path));
            r.push(6, `${fmtList(path)} adds up to ${target}.`, t.view(id, [], res()));
            t.resolve(id);
            return;
          }
          r.push(7, `${combLabel(path, sum)}: try every candidate.`, t.view(id, [], res()));
          for (let i = start; i < cands.length; i++) {
            path.push(cands[i]);
            go(i, sum + cands[i], id);
            path.pop();
          }
          t.resolve(id);
        };
        go(0, 0, null);
        r.push(1, `Done in ${r.ops} calls.`, t.view(null, [], res()));
        return { steps: r.steps, tree: t.nodes };
      },
    },
  ],
  legend: treeLegend,
});

/* ---------- N-Queens ---------- */

function board(n: number, queens: number[], tones: Record<string, Tone> = {}, solved = false): GridView["cells"] {
  return Array.from({ length: n }, (_, row) =>
    Array.from({ length: n }, (_, col) => {
      const q = queens[row] === col;
      return { text: q ? "♛" : "", tone: tones[`${row},${col}`] ?? (q ? (solved ? "good" : "active") : "idle") };
    }),
  );
}

/** The queen attacking (row, col), if any. */
function attacker(queens: number[], row: number, col: number) {
  for (let r = 0; r < row; r++) {
    const c = queens[r];
    if (c === col || Math.abs(c - col) === row - r) return [r, c] as const;
  }
  return null;
}

const nQueens = defineProblem<number>({
  slug: "n-queens",
  name: "N-Queens",
  code: [
    "procedure solveNQueens(n)",
    "  place(0)",
    "",
    "procedure place(row)",
    "  if row == n",
    "    record the board; return",
    "  for col = 0 to n - 1",
    "    if no queen attacks (row, col)  // column or diagonal",
    "      put a queen at (row, col)",
    "      place(row + 1)",
    "      remove the queen  // backtrack",
  ],
  opsLabel: ["square", "squares"],
  presets: [
    { label: "4 × 4", input: 4 },
    { label: "5 × 5", input: 5 },
    { label: "6 × 6", input: 6 },
  ],
  inputHint: "board size from 4 to 6",
  parse: (text) => parseInt1(text, "Board size", 4, 6),
  format: (n) => String(n),
  solve(n) {
    const r = new Recorder();
    const queens: number[] = [];
    const results: string[] = [];
    const view = (tones: Record<string, Tone> = {}, solved = false): GridView => ({
      kind: "grid",
      checker: true,
      cells: board(n, queens, tones, solved),
      vars: [
        { label: "queens placed", value: `${queens.length} / ${n}` },
        { label: "solutions", value: String(results.length), tone: "good" },
      ],
      results: { label: "Solutions (column per row)", items: [...results] },
    });
    const place = (row: number) => {
      if (row === n) {
        results.push(fmtList(queens));
        r.push(5, `All ${n} queens placed with no attacks: solution ${fmtList(queens)}.`, view({}, true));
        return;
      }
      for (let col = 0; col < n; col++) {
        r.ops++;
        const a = attacker(queens, row, col);
        if (a) {
          r.push(7, `Row ${row}, column ${col}: attacked by the queen at (${a[0]}, ${a[1]}).`, view({ [`${row},${col}`]: "bad", [`${a[0]},${a[1]}`]: "bad" }));
          continue;
        }
        queens.push(col);
        r.push(8, `Row ${row}, column ${col} is safe: place a queen.`, view({ [`${row},${col}`]: "compare" }));
        place(row + 1);
        queens.pop();
        r.push(10, `Backtrack: remove the queen from (${row}, ${col}) and try the next column.`, view({ [`${row},${col}`]: "dim" }));
      }
    };
    r.push(1, `Place one queen per row, checking each square before using it.`, view());
    place(0);
    r.push(1, `Done: ${results.length} solution${results.length === 1 ? "" : "s"} after checking ${r.ops} squares.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (check full boards)",
      code: [
        "procedure nQueensBrute(n)",
        "  place(0)",
        "",
        "procedure place(row)",
        "  if row == n",
        "    if no two queens attack each other",
        "      record the board",
        "    return",
        "  for col = 0 to n - 1",
        "    put a queen at (row, col)  // no checks yet",
        "    place(row + 1)",
        "    remove the queen",
      ],
      unavailable: (n) => (n > 5 ? `Brute force would try ${(n ** n).toLocaleString("en-US")} full boards: too many to animate. Use 4 or 5.` : null),
      run(n) {
        const r = new Recorder();
        const queens: number[] = [];
        let found = 0;
        const view = (tones: Record<string, Tone> = {}, solved = false): GridView => ({
          kind: "grid",
          checker: true,
          cells: board(n, queens, tones, solved),
          vars: [{ label: "solutions", value: String(found), tone: "good" }],
        });
        const place = (row: number) => {
          if (row === n) {
            r.ops++;
            const ok = queens.every((c, rr) => attacker(queens.slice(0, rr), rr, c) === null);
            if (ok) found++;
            r.push(ok ? 6 : 5, ok ? "A full board with no attacks!" : "A full board, but queens attack each other.", view({}, ok));
            return;
          }
          for (let col = 0; col < n; col++) {
            r.ops++;
            queens.push(col);
            r.push(9, `Place at (${row}, ${col}) without checking.`, view());
            place(row + 1);
            queens.pop();
          }
        };
        place(0);
        r.push(1, `Done: ${found} solutions, after trying ${n ** n} full boards.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Queen", className: "border border-brand bg-brand/15" },
    { label: "Safe square being used", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Attacked / attacker", className: "border border-red-500 bg-red-500/15" },
    { label: "Solution", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Word Search ---------- */

type WordInput = { board: string[]; word: string };

const MAX_WORD_STEPS = 6000;

const wordSearch = defineProblem<WordInput>({
  slug: "word-search",
  name: "Word Search",
  code: [
    "procedure exist(board, word)",
    "  for each cell (r, c)",
    "    if dfs(r, c, 0): return true",
    "  return false",
    "",
    "procedure dfs(r, c, k)  // k = letters matched so far",
    "  if k == len(word): return true",
    "  if (r, c) is off the board, visited, or board[r][c] != word[k]",
    "    return false",
    "  mark (r, c) visited",
    "  if any neighbour dfs(.., k + 1) is true: return true",
    "  unmark (r, c)  // backtrack",
    "  return false",
  ],
  opsLabel: ["square", "squares"],
  presets: [
    { label: "ABCCED", input: { board: ["ABCE", "SFCS", "ADEE"], word: "ABCCED" } },
    { label: "SEE", input: { board: ["ABCE", "SFCS", "ADEE"], word: "SEE" } },
    { label: "ABCB (not there)", input: { board: ["ABCE", "SFCS", "ADEE"], word: "ABCB" } },
  ],
  inputHint: "rows ; word, e.g. ABCE, SFCS, ADEE ; ABCCED",
  parse(text) {
    const parts = splitTwo(text, "rows ; word");
    if (typeof parts === "string") return parts;
    const rows = parts[0].split(/[\s,]+/).filter(Boolean).map((x) => x.toUpperCase());
    const word = parts[1].toUpperCase();
    if (rows.length < 2 || rows.length > 5) return "Use 2–5 rows.";
    if (rows.some((x) => x.length !== rows[0].length) || rows[0].length < 2 || rows[0].length > 5) return "Every row needs the same length, 2–5 letters.";
    if (!/^[A-Z]{1,10}$/.test(word) || rows.some((x) => !/^[A-Z]+$/.test(x))) return "Use letters only; the word can be up to 10 letters.";
    return { board: rows, word };
  },
  format: ({ board, word }) => `${board.join(", ")} ; ${word}`,
  solve({ board: rows, word }) {
    const r = new Recorder();
    const R = rows.length;
    const C = rows[0].length;
    const visited: boolean[][] = rows.map((row) => [...row].map(() => false));
    const path: [number, number][] = [];
    const view = (tones: Record<string, Tone> = {}, found = false): GridView => {
      const base: Record<string, Tone> = {};
      for (const [pr, pc] of path) base[`${pr},${pc}`] = found ? "good" : "write";
      return {
        kind: "grid",
        cells: rows.map((row, ri) => [...row].map((ch, ci) => ({ text: ch, tone: tones[`${ri},${ci}`] ?? base[`${ri},${ci}`] ?? "idle" }))),
        vars: [{ label: "matched", value: `${word.slice(0, path.length) || "–"} | ${word.slice(path.length)}`, tone: found ? "good" : undefined }],
      };
    };
    const dfs = (rr: number, cc: number, k: number): boolean => {
      if (k === word.length) return true;
      if (r.steps.length > MAX_WORD_STEPS) throw new Error("limit");
      r.ops++;
      const key = `${rr},${cc}`;
      if (visited[rr][cc] || rows[rr][cc] !== word[k]) {
        r.push(7, visited[rr][cc] ? `(${rr}, ${cc}) is already on the path.` : `(${rr}, ${cc}) is "${rows[rr][cc]}", but we need "${word[k]}".`, view({ [key]: "bad" }));
        return false;
      }
      visited[rr][cc] = true;
      path.push([rr, cc]);
      r.push(9, `(${rr}, ${cc}) is "${word[k]}": letter ${k + 1} of ${word.length}. Mark it and look at its neighbours.`, view({ [key]: "active" }));
      if (k + 1 === word.length) {
        r.push(6, `All ${word.length} letters matched: "${word}" is on the board.`, view({}, true));
        return true;
      }
      for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
        const nr = rr + dr;
        const nc = cc + dc;
        if (nr < 0 || nc < 0 || nr >= R || nc >= C) continue;
        if (dfs(nr, nc, k + 1)) return true;
      }
      visited[rr][cc] = false;
      path.pop();
      r.push(11, `No neighbour continues the word: unmark (${rr}, ${cc}) and backtrack.`, view({ [key]: "dim" }));
      return false;
    };
    r.push(1, `Try each square as the start of "${word}".`, view());
    try {
      for (let rr = 0; rr < R; rr++)
        for (let cc = 0; cc < C; cc++) {
          if (dfs(rr, cc, 0)) return { steps: r.steps };
        }
    } catch {
      r.push(3, `Stopped after ${r.ops} checks: this board makes the search explode. Try a smaller one.`, view());
      return { steps: r.steps };
    }
    r.push(3, `Tried every start: "${word}" isn't on the board.`, view());
    return { steps: r.steps };
  },
  legend: [
    { label: "Current letter", className: "border border-brand bg-brand/15" },
    { label: "On the path", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Mismatch", className: "border border-red-500 bg-red-500/15" },
    { label: "Word found", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

export const backtrackingProblems: Record<string, AnyProblem> = Object.fromEntries(
  [subsets, permutations, combinationSum, nQueens, wordSearch].map((p) => [p.slug, p]),
);

