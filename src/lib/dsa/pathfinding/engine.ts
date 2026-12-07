/**
 * Pathfinding on a grid: the grid model, preset layouts, a maze generator and six recorded
 * searches (BFS, DFS, Dijkstra, A*, greedy best-first, bidirectional BFS). Client-safe.
 *
 * A run records one step per expanded cell. Instead of a grid snapshot per step it stores, for
 * every cell, the step it entered the frontier and the step it was expanded, so the view at
 * step k is derived in O(cells).
 */

import { rng } from "../shared";

export const ROWS = 15;
export const COLS = 31;
/** Cost of stepping onto a mud cell (an open cell costs 1). */
export const MUD_COST = 5;

/** 0 open, 1 wall, 2 mud. */
export type Cell = 0 | 1 | 2;
export type Grid = { rows: number; cols: number; cells: Cell[]; start: number; goal: number };

export const pathfindingSlugs = ["bfs", "dfs", "dijkstra", "a-star", "greedy-best-first", "bidirectional-bfs"] as const;
export type PathfindingSlug = (typeof pathfindingSlugs)[number];

export const pathfindingNames: Record<PathfindingSlug, string> = {
  bfs: "Breadth-First Search (BFS)",
  dfs: "Depth-First Search (DFS)",
  dijkstra: "Dijkstra's Algorithm",
  "a-star": "A* Search",
  "greedy-best-first": "Greedy Best-First Search",
  "bidirectional-bfs": "Bidirectional BFS",
};

/** Short names for race lanes and pickers. */
export const pathfindingShort: Record<PathfindingSlug, string> = {
  bfs: "BFS",
  dfs: "DFS",
  dijkstra: "Dijkstra",
  "a-star": "A*",
  "greedy-best-first": "Greedy best-first",
  "bidirectional-bfs": "Bidirectional BFS",
};

export type Heuristic = "manhattan" | "euclidean" | "zero";
export const heuristics: { value: Heuristic; label: string; hint: string }[] = [
  { value: "manhattan", label: "Manhattan", hint: "|Δrow| + |Δcol|: the exact distance on an empty 4-way grid, so it never overestimates." },
  { value: "euclidean", label: "Euclidean", hint: "Straight-line distance. Still admissible, but weaker than Manhattan here, so A* explores more." },
  { value: "zero", label: "Zero", hint: "h = 0 gives A* no hint at all: it becomes exactly Dijkstra. Race them to check." },
];

/* ---------- Layouts ---------- */

export const layouts = [
  { value: "open", label: "Open field" },
  { value: "wall", label: "Wall with a gap" },
  { value: "swamp", label: "Mud swamp" },
  { value: "trap", label: "U-shaped trap" },
  { value: "maze", label: "Maze" },
  { value: "random", label: "Random walls" },
] as const;
export type Layout = (typeof layouts)[number]["value"];

const idx = (r: number, c: number) => r * COLS + c;
export const rowOf = (i: number) => Math.floor(i / COLS);
export const colOf = (i: number) => i % COLS;
export const fmtCell = (i: number) => `(${rowOf(i)}, ${colOf(i)})`;

// Odd coordinates, so maze walls (always on even rows or columns) never cover them.
const START = idx(7, 3);
const GOAL = idx(7, 27);

/** A preset layout. `seed` only matters for maze and random walls. */
export function makeLayout(layout: Layout, seed = 7): Grid {
  const cells: Cell[] = Array(ROWS * COLS).fill(0);
  const set = (r: number, c: number, v: Cell) => {
    if (r >= 0 && c >= 0 && r < ROWS && c < COLS) cells[idx(r, c)] = v;
  };
  const rand = rng(seed);
  switch (layout) {
    case "open":
      break;
    case "wall":
      for (let r = 0; r <= 11; r++) set(r, 15, 1);
      break;
    case "swamp":
      for (let r = 2; r <= 12; r++) for (let c = 10; c <= 20; c++) set(r, c, 2);
      break;
    case "trap":
      for (let r = 3; r <= 11; r++) set(r, 20, 1);
      for (let c = 11; c <= 20; c++) {
        set(3, c, 1);
        set(11, c, 1);
      }
      break;
    case "maze":
      divide(cells, 0, 0, ROWS - 1, COLS - 1, rand);
      break;
    case "random":
      for (let i = 0; i < cells.length; i++) if (rand() < 0.28) cells[i] = 1;
      break;
  }
  cells[START] = 0;
  cells[GOAL] = 0;
  return { rows: ROWS, cols: COLS, cells, start: START, goal: GOAL };
}

/** Recursive division: split a chamber with a wall on an even line, leaving one gap on an odd line. */
function divide(cells: Cell[], r0: number, c0: number, r1: number, c1: number, rand: () => number) {
  const h = r1 - r0 + 1;
  const w = c1 - c0 + 1;
  if (h < 3 || w < 3) return;
  const horizontal = h > w ? true : w > h ? false : rand() < 0.5;
  const pick = (from: number, to: number, parity: 0 | 1) => {
    const opts: number[] = [];
    for (let x = from; x <= to; x++) if (x % 2 === parity) opts.push(x);
    return opts.length ? opts[Math.floor(rand() * opts.length)] : null;
  };
  if (horizontal) {
    const wr = pick(r0 + 1, r1 - 1, 0);
    const gap = pick(c0, c1, 1);
    if (wr === null || gap === null) return;
    for (let c = c0; c <= c1; c++) if (c !== gap) cells[idx(wr, c)] = 1;
    divide(cells, r0, c0, wr - 1, c1, rand);
    divide(cells, wr + 1, c0, r1, c1, rand);
  } else {
    const wc = pick(c0 + 1, c1 - 1, 0);
    const gap = pick(r0, r1, 1);
    if (wc === null || gap === null) return;
    for (let r = r0; r <= r1; r++) if (r !== gap) cells[idx(r, wc)] = 1;
    divide(cells, r0, c0, r1, wc - 1, rand);
    divide(cells, r0, wc + 1, r1, c1, rand);
  }
}

/* ---------- Share links ---------- */

const CODE = ["e", "w", "m"] as const;

/** Run-length encodes the grid for a URL: e = open, w = wall, m = mud, e.g. "e40w3m2…". */
export function encodeGrid(g: Grid) {
  let out = "";
  let i = 0;
  while (i < g.cells.length) {
    let j = i;
    while (j < g.cells.length && g.cells[j] === g.cells[i]) j++;
    out += CODE[g.cells[i]] + (j - i);
    i = j;
  }
  return { w: out, s: String(g.start), t: String(g.goal) };
}

export function decodeGrid(w: string | null, s: string | null, t: string | null): Grid | null {
  if (!w || !s || !t || w.length > 4000) return null;
  const cells: Cell[] = [];
  for (const m of w.matchAll(/([ewm])(\d{1,4})/g)) {
    const v = CODE.indexOf(m[1] as (typeof CODE)[number]) as Cell;
    const n = Number(m[2]);
    if (cells.length + n > ROWS * COLS) return null;
    for (let k = 0; k < n; k++) cells.push(v);
  }
  const start = Number(s);
  const goal = Number(t);
  const ok = (x: number) => Number.isInteger(x) && x >= 0 && x < ROWS * COLS;
  if (cells.length !== ROWS * COLS || !ok(start) || !ok(goal) || start === goal) return null;
  cells[start] = 0;
  cells[goal] = 0;
  return { rows: ROWS, cols: COLS, cells, start, goal };
}

/* ---------- Recording ---------- */

export type PathStep = {
  line: number;
  note: string;
  /** Cells expanded so far (the race clock). */
  ops: number;
  /** The cell expanded at this step. */
  cell: number | null;
  frontier: number;
};

export type PathRun = {
  steps: PathStep[];
  /** Step at which each cell was expanded, or NEVER. */
  visitedAt: Int32Array;
  /** Step at which each cell first entered the frontier, or NEVER. */
  seenAt: Int32Array;
  /** Which search reached the cell: 0 from the start, 1 from the goal (bidirectional only). */
  side: Uint8Array;
  path: number[];
  cost: number;
  total: number;
};

export const NEVER = 0x7fffffff;

const DIRS = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
] as const;

function neighbours(g: Grid, i: number) {
  const r = rowOf(i);
  const c = colOf(i);
  const out: number[] = [];
  for (const [dr, dc] of DIRS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nc < 0 || nr >= g.rows || nc >= g.cols) continue;
    const n = idx(nr, nc);
    if (g.cells[n] !== 1) out.push(n);
  }
  return out;
}

const stepCost = (g: Grid, i: number) => (g.cells[i] === 2 ? MUD_COST : 1);

function heuristic(h: Heuristic, a: number, b: number) {
  const dr = Math.abs(rowOf(a) - rowOf(b));
  const dc = Math.abs(colOf(a) - colOf(b));
  if (h === "zero") return 0;
  if (h === "euclidean") return Math.sqrt(dr * dr + dc * dc);
  return dr + dc;
}

const round = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

class Rec {
  steps: PathStep[] = [];
  ops = 0;
  visitedAt: Int32Array;
  seenAt: Int32Array;
  side: Uint8Array;
  constructor(n: number) {
    this.visitedAt = new Int32Array(n).fill(NEVER);
    this.seenAt = new Int32Array(n).fill(NEVER);
    this.side = new Uint8Array(n);
  }
  /** Marks `cell` as entering the frontier at the step about to be pushed. */
  see(cell: number, side = 0) {
    if (this.seenAt[cell] === NEVER) {
      this.seenAt[cell] = this.steps.length;
      this.side[cell] = side;
    }
  }
  expand(cell: number, line: number, note: string, frontier: number) {
    this.ops++;
    this.visitedAt[cell] = this.steps.length;
    if (this.seenAt[cell] === NEVER) this.seenAt[cell] = this.steps.length;
    this.steps.push({ line, note, ops: this.ops, cell, frontier });
  }
  push(line: number, note: string, frontier: number) {
    this.steps.push({ line, note, ops: this.ops, cell: null, frontier });
  }
  finish(g: Grid, path: number[], line: number, note: (len: number, cost: number) => string): PathRun {
    const cost = path.slice(1).reduce((s, i) => s + stepCost(g, i), 0);
    const len = Math.max(0, path.length - 1);
    this.push(line, path.length ? note(len, cost) : note(0, 0), 0);
    return { steps: this.steps, visitedAt: this.visitedAt, seenAt: this.seenAt, side: this.side, path, cost, total: this.ops };
  }
}

function walk(parent: Int32Array, to: number) {
  const out: number[] = [];
  for (let i = to; i !== -1; i = parent[i]) out.push(i);
  return out.reverse();
}

/** Binary min-heap; ties are broken by `tie`, then by insertion order (FIFO). */
class Heap {
  private a: { cell: number; key: number; tie: number; seq: number }[] = [];
  private seq = 0;
  get size() {
    return this.a.length;
  }
  private less(x: Heap["a"][number], y: Heap["a"][number]) {
    return x.key !== y.key ? x.key < y.key : x.tie !== y.tie ? x.tie < y.tie : x.seq < y.seq;
  }
  push(cell: number, key: number, tie = 0) {
    const a = this.a;
    a.push({ cell, key, tie, seq: this.seq++ });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(a[i], a[p])) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.less(a[l], a[m])) m = l;
        if (r < a.length && this.less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

const noPath = () => "The frontier is empty: every reachable cell was explored and the goal isn't one of them. There is no path.";

/* ---------- Pseudocode ---------- */

export const pathfindingCode: Record<PathfindingSlug, string[]> = {
  bfs: [
    "procedure bfs(grid, start, goal)",
    "  queue ← [start]; mark start seen",
    "  while queue is not empty",
    "    cell ← queue.popFront()  // oldest first",
    "    if cell == goal: return path to cell",
    "    for each open neighbour n of cell",
    "      if n is not seen",
    "        mark n seen; parent[n] ← cell",
    "        queue.pushBack(n)",
    "  return no path",
  ],
  dfs: [
    "procedure dfs(grid, start, goal)",
    "  stack ← [start]",
    "  while stack is not empty",
    "    cell ← stack.pop()  // newest first",
    "    if cell is visited: continue",
    "    mark cell visited",
    "    if cell == goal: return path to cell",
    "    for each open neighbour n of cell",
    "      if n is not visited",
    "        stack.push(n, parent = cell)",
    "  return no path",
  ],
  dijkstra: [
    "procedure dijkstra(grid, start, goal)",
    "  dist[start] ← 0; pq ← {start: 0}",
    "  while pq is not empty",
    "    cell ← pq.popMin()  // smallest dist",
    "    if cell is done: continue",
    "    mark cell done",
    "    if cell == goal: return path to cell",
    "    for each open neighbour n of cell",
    `      d ← dist[cell] + cost(n)  // mud costs ${MUD_COST}`,
    "      if d < dist[n]",
    "        dist[n] ← d; parent[n] ← cell",
    "        pq.push(n, d)",
    "  return no path",
  ],
  "a-star": [
    "procedure aStar(grid, start, goal)",
    "  g[start] ← 0; pq ← {start: h(start)}",
    "  while pq is not empty",
    "    cell ← pq.popMin()  // smallest f = g + h",
    "    if cell is done: continue",
    "    mark cell done",
    "    if cell == goal: return path to cell",
    "    for each open neighbour n of cell",
    `      d ← g[cell] + cost(n)  // mud costs ${MUD_COST}`,
    "      if d < g[n]",
    "        g[n] ← d; parent[n] ← cell",
    "        pq.push(n, d + h(n))  // h = guess to goal",
    "  return no path",
  ],
  "greedy-best-first": [
    "procedure greedyBestFirst(grid, start, goal)",
    "  pq ← {start: h(start)}; mark start seen",
    "  while pq is not empty",
    "    cell ← pq.popMin()  // looks closest to goal",
    "    if cell == goal: return path to cell",
    "    for each open neighbour n of cell",
    "      if n is not seen",
    "        mark n seen; parent[n] ← cell",
    "        pq.push(n, h(n))  // ignores distance so far",
    "  return no path",
  ],
  "bidirectional-bfs": [
    "procedure bidirectionalBfs(grid, start, goal)",
    "  qS ← [start]; qG ← [goal]",
    "  while qS and qG are not empty",
    "    pick the side with the smaller queue",
    "    for each cell in that side's current layer",
    "      for each open neighbour n of cell",
    "        if the other side has seen n",
    "          remember the meeting point n",
    "        else if this side hasn't seen n",
    "          mark n seen; parent[n] ← cell; enqueue n",
    "    if the sides met: return start → n → goal",
    "  return no path",
  ],
};

/* ---------- Searches ---------- */

export function runPathfinding(slug: PathfindingSlug, g: Grid, h: Heuristic = "manhattan"): PathRun {
  switch (slug) {
    case "bfs":
      return bfs(g);
    case "dfs":
      return dfs(g);
    case "dijkstra":
      return bestFirst(g, "dijkstra", "zero");
    case "a-star":
      return bestFirst(g, "a-star", h);
    case "greedy-best-first":
      return greedy(g, h === "zero" ? "manhattan" : h);
    case "bidirectional-bfs":
      return bidirectional(g);
  }
}

const done = (name: string, extra = "") => (len: number, cost: number) =>
  len ? `${name} reached the goal: a path of ${len} steps costing ${cost}.${extra}` : noPath();

function bfs(g: Grid): PathRun {
  const n = g.cells.length;
  const rec = new Rec(n);
  const parent = new Int32Array(n).fill(-1);
  const dist = new Int32Array(n).fill(-1);
  const queue = [g.start];
  let head = 0;
  dist[g.start] = 0;
  rec.see(g.start);
  rec.push(1, `Put the start ${fmtCell(g.start)} in the queue. BFS explores in rings: every cell at distance 1, then 2, and so on.`, 1);
  while (head < queue.length) {
    const cell = queue[head++];
    if (cell === g.goal) {
      rec.expand(cell, 4, `Took the goal ${fmtCell(cell)} off the queue at distance ${dist[cell]}.`, queue.length - head);
      return rec.finish(g, walk(parent, cell), 4, done("BFS", " BFS counts steps, not cost, so it walks straight through mud."));
    }
    let added = 0;
    for (const nb of neighbours(g, cell)) {
      if (dist[nb] !== -1) continue;
      dist[nb] = dist[cell] + 1;
      parent[nb] = cell;
      queue.push(nb);
      rec.see(nb);
      added++;
    }
    rec.expand(cell, 3, `Take ${fmtCell(cell)} from the front of the queue (distance ${dist[cell]}) and add ${added} new neighbour${added === 1 ? "" : "s"} to the back.`, queue.length - head);
  }
  return rec.finish(g, [], 9, done("BFS"));
}

function dfs(g: Grid): PathRun {
  const n = g.cells.length;
  const rec = new Rec(n);
  const parent = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);
  const stack: [number, number][] = [[g.start, -1]];
  rec.see(g.start);
  rec.push(1, `Push the start ${fmtCell(g.start)}. DFS always continues from the newest cell, so it dives down one corridor as far as it can.`, 1);
  while (stack.length) {
    const [cell, from] = stack.pop()!;
    if (visited[cell]) continue;
    visited[cell] = 1;
    parent[cell] = from;
    if (cell === g.goal) {
      rec.expand(cell, 6, `Popped the goal ${fmtCell(cell)}.`, stack.length);
      return rec.finish(g, walk(parent, cell), 6, done("DFS", " It found a path, but nothing makes it the shortest one."));
    }
    const nbs = neighbours(g, cell).filter((x) => !visited[x]);
    // Push in reverse so the first direction (up) is explored first.
    for (let k = nbs.length - 1; k >= 0; k--) {
      stack.push([nbs[k], cell]);
      rec.see(nbs[k]);
    }
    rec.expand(cell, 5, `Pop ${fmtCell(cell)}, the newest cell on the stack, and push its ${nbs.length} unvisited neighbour${nbs.length === 1 ? "" : "s"}.`, stack.length);
  }
  return rec.finish(g, [], 10, done("DFS"));
}

function bestFirst(g: Grid, kind: "dijkstra" | "a-star", hk: Heuristic): PathRun {
  const n = g.cells.length;
  const rec = new Rec(n);
  const parent = new Int32Array(n).fill(-1);
  const dist = new Float64Array(n).fill(Infinity);
  const closed = new Uint8Array(n);
  const pq = new Heap();
  const hOf = (i: number) => heuristic(hk, i, g.goal);
  dist[g.start] = 0;
  pq.push(g.start, hOf(g.start), hOf(g.start));
  rec.see(g.start);
  rec.push(
    1,
    kind === "dijkstra"
      ? `Start ${fmtCell(g.start)} at distance 0. Dijkstra always expands the cheapest cell it knows, so cost spreads out evenly like a ripple.`
      : `Start ${fmtCell(g.start)} with g = 0 and h = ${round(hOf(g.start))}. A* expands the cell with the smallest f = g + h: cost so far plus a guess of the cost left.`,
    1,
  );
  let open = 1;
  while (pq.size) {
    const { cell } = pq.pop();
    open--;
    if (closed[cell]) continue;
    closed[cell] = 1;
    const label =
      kind === "dijkstra" ? `dist ${round(dist[cell])}` : `f = ${round(dist[cell])} + ${round(hOf(cell))} = ${round(dist[cell] + hOf(cell))}`;
    if (cell === g.goal) {
      rec.expand(cell, 6, `Popped the goal ${fmtCell(cell)} (${label}). Nothing cheaper is left in the queue, so this path is optimal.`, open);
      return rec.finish(g, walk(parent, cell), 6, done(kind === "dijkstra" ? "Dijkstra" : "A*"));
    }
    let improved = 0;
    for (const nb of neighbours(g, cell)) {
      if (closed[nb]) continue;
      const d = dist[cell] + stepCost(g, nb);
      if (d < dist[nb]) {
        dist[nb] = d;
        parent[nb] = cell;
        pq.push(nb, d + hOf(nb), hOf(nb));
        open++;
        rec.see(nb);
        improved++;
      }
    }
    rec.expand(cell, 5, `Expand ${fmtCell(cell)}, the cheapest open cell (${label}); ${improved} neighbour${improved === 1 ? "" : "s"} got a better ${kind === "dijkstra" ? "distance" : "g"}.`, open);
  }
  return rec.finish(g, [], 12, done(kind === "dijkstra" ? "Dijkstra" : "A*"));
}

function greedy(g: Grid, hk: Heuristic): PathRun {
  const n = g.cells.length;
  const rec = new Rec(n);
  const parent = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const pq = new Heap();
  const hOf = (i: number) => heuristic(hk, i, g.goal);
  seen[g.start] = 1;
  pq.push(g.start, hOf(g.start));
  rec.see(g.start);
  rec.push(1, `Start at ${fmtCell(g.start)}. Greedy best-first always moves to whichever cell looks closest to the goal, ignoring how far it has already walked.`, 1);
  while (pq.size) {
    const { cell } = pq.pop();
    if (cell === g.goal) {
      rec.expand(cell, 4, `Reached the goal ${fmtCell(cell)}.`, pq.size);
      return rec.finish(g, walk(parent, cell), 4, done("Greedy best-first", " Fast, but with no guarantee the path is short."));
    }
    let added = 0;
    for (const nb of neighbours(g, cell)) {
      if (seen[nb]) continue;
      seen[nb] = 1;
      parent[nb] = cell;
      pq.push(nb, hOf(nb));
      rec.see(nb);
      added++;
    }
    rec.expand(cell, 3, `Move to ${fmtCell(cell)}: h = ${round(hOf(cell))}, the smallest guess in the queue. ${added} new neighbour${added === 1 ? "" : "s"} queued.`, pq.size);
  }
  return rec.finish(g, [], 9, done("Greedy best-first"));
}

function bidirectional(g: Grid): PathRun {
  const n = g.cells.length;
  const rec = new Rec(n);
  const parent = [new Int32Array(n).fill(-1), new Int32Array(n).fill(-1)];
  const dist = [new Int32Array(n).fill(-1), new Int32Array(n).fill(-1)];
  let queues = [[g.start], [g.goal]];
  dist[0][g.start] = 0;
  dist[1][g.goal] = 0;
  rec.see(g.start, 0);
  rec.see(g.goal, 1);
  rec.push(1, `Run two BFS searches at once: one from the start, one from the goal. They each only need to cover about half the distance.`, 2);
  const sideName = ["start", "goal"];
  while (queues[0].length && queues[1].length) {
    const s = queues[0].length <= queues[1].length ? 0 : 1;
    const o = 1 - s;
    const next: number[] = [];
    let best: { a: number; b: number; len: number } | null = null;
    for (const cell of queues[s]) {
      let added = 0;
      let met: number | null = null;
      for (const nb of neighbours(g, cell)) {
        if (dist[o][nb] !== -1) {
          const len = dist[s][cell] + 1 + dist[o][nb];
          if (!best || len < best.len) best = s === 0 ? { a: cell, b: nb, len } : { a: nb, b: cell, len };
          met = nb;
        } else if (dist[s][nb] === -1) {
          dist[s][nb] = dist[s][cell] + 1;
          parent[s][nb] = cell;
          next.push(nb);
          rec.see(nb, s);
          added++;
        }
      }
      rec.expand(
        cell,
        met !== null ? 7 : 4,
        met !== null
          ? `The ${sideName[s]} side expands ${fmtCell(cell)} and touches ${fmtCell(met)}, already seen from the ${sideName[o]}: the searches meet.`
          : `The ${sideName[s]} side expands ${fmtCell(cell)} (layer ${dist[s][cell]}) and queues ${added} new cell${added === 1 ? "" : "s"}.`,
        next.length + queues[o].length,
      );
    }
    if (best) {
      const left = walk(parent[0], best.a);
      const right = walk(parent[1], best.b).reverse();
      return rec.finish(g, [...left, ...right], 10, done("Bidirectional BFS", " Like BFS, it ignores mud."));
    }
    queues = s === 0 ? [next, queues[1]] : [queues[0], next];
  }
  return rec.finish(g, [], 11, done("Bidirectional BFS"));
}

/** Facts for the page and race lanes. */
export const pathfindingTraits: Record<PathfindingSlug, { shortest: "steps" | "cost" | "no"; weights: boolean; heuristic: boolean }> = {
  bfs: { shortest: "steps", weights: false, heuristic: false },
  dfs: { shortest: "no", weights: false, heuristic: false },
  dijkstra: { shortest: "cost", weights: true, heuristic: false },
  "a-star": { shortest: "cost", weights: true, heuristic: true },
  "greedy-best-first": { shortest: "no", weights: false, heuristic: true },
  "bidirectional-bfs": { shortest: "steps", weights: false, heuristic: false },
};
