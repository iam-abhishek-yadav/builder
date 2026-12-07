/**
 * Maze generation on the pathfinding grid (15 × 31), recorded step by step. Client-safe.
 *
 * Rooms sit on odd rows and columns (7 × 15 of them); the cells between rooms are walls that a
 * generator either carves away (backtracker, Prim's, Kruskal's, binary tree) or, for recursive
 * division, builds up from an empty field. Each cell changes at most once, so a run stores the
 * step at which every cell flips instead of a grid snapshot per step.
 */

import { COLS, NEVER, ROWS, type Cell, type Grid } from "../pathfinding/engine";
import { rng } from "../shared";

export const mazeSlugs = ["recursive-backtracker", "prims", "kruskals", "recursive-division", "binary-tree"] as const;
export type MazeSlug = (typeof mazeSlugs)[number];

export const mazeNames: Record<MazeSlug, string> = {
  "recursive-backtracker": "Recursive Backtracker (DFS) Maze",
  prims: "Randomized Prim's Maze",
  kruskals: "Randomized Kruskal's Maze",
  "recursive-division": "Recursive Division Maze",
  "binary-tree": "Binary Tree Maze",
};

/** Short names for race lanes and pickers. */
export const mazeShort: Record<MazeSlug, string> = {
  "recursive-backtracker": "Backtracker",
  prims: "Prim's",
  kruskals: "Kruskal's",
  "recursive-division": "Division",
  "binary-tree": "Binary tree",
};

/** Rooms per column and row. */
const RR = (ROWS - 1) / 2;
const RC = (COLS - 1) / 2;

const idx = (r: number, c: number) => r * COLS + c;
const room = (rr: number, rc: number) => idx(2 * rr + 1, 2 * rc + 1);
const roomRow = (i: number) => (Math.floor(i / COLS) - 1) / 2;
const roomCol = (i: number) => ((i % COLS) - 1) / 2;
/** The wall cell between two adjacent rooms. */
const between = (a: number, b: number) => (a + b) / 2;
const fmtRoom = (i: number) => `(${Math.floor(i / COLS)}, ${i % COLS})`;

// Same start and goal as the pathfinding layouts, so a maze opens there unchanged.
export const MAZE_START = idx(7, 3);
export const MAZE_GOAL = idx(7, 27);

function roomNeighbours(i: number) {
  const rr = roomRow(i);
  const rc = roomCol(i);
  const out: number[] = [];
  if (rr > 0) out.push(room(rr - 1, rc));
  if (rc < RC - 1) out.push(room(rr, rc + 1));
  if (rr < RR - 1) out.push(room(rr + 1, rc));
  if (rc > 0) out.push(room(rr, rc - 1));
  return out;
}

/* ---------- Recording ---------- */

export type MazeStep = {
  line: number;
  note: string;
  /** Steps taken so far (the race clock). */
  ops: number;
  /** Cells being worked on right now. */
  focus: number[];
  /** The stack, frontier, merged region or chamber, depending on the algorithm. */
  marks: number[];
  /** A wall looked at and kept (Kruskal's). */
  reject?: number;
};

export type MazeRun = {
  steps: MazeStep[];
  initial: Cell[];
  /** Step at which each cell flips from its initial state, or NEVER. */
  flipAt: Int32Array;
  final: Grid;
  total: number;
  deadEnds: number;
  /** Shortest path from start to goal on the finished maze. */
  path: number[];
};

class Rec {
  steps: MazeStep[] = [];
  ops = 0;
  flipAt = new Int32Array(ROWS * COLS).fill(NEVER);
  constructor(public cells: Cell[]) {}
  /** Flips cells at the step about to be pushed. */
  flip(...cs: number[]) {
    for (const c of cs) {
      this.flipAt[c] = this.steps.length;
      this.cells[c] = this.cells[c] === 1 ? 0 : 1;
    }
  }
  push(line: number, note: string, focus: number[] = [], marks: number[] = [], reject?: number) {
    this.steps.push({ line, note, ops: this.ops, focus, marks, reject });
  }
}

function allWalls(): Cell[] {
  return Array(ROWS * COLS).fill(1);
}

function finish(rec: Rec, initial: Cell[], line: number, note: (deadEnds: number, len: number) => string): MazeRun {
  const final: Grid = { rows: ROWS, cols: COLS, cells: [...rec.cells], start: MAZE_START, goal: MAZE_GOAL };
  const deadEnds = countDeadEnds(final.cells);
  const path = solve(final);
  rec.push(line, note(deadEnds, path.length - 1));
  return { steps: rec.steps, initial, flipAt: rec.flipAt, final, total: rec.ops, deadEnds, path };
}

/** Rooms with exactly one way out. */
function countDeadEnds(cells: Cell[]) {
  let n = 0;
  for (let rr = 0; rr < RR; rr++)
    for (let rc = 0; rc < RC; rc++) {
      const i = room(rr, rc);
      const exits = [i - COLS, i + 1, i + COLS, i - 1].filter((j) => cells[j] === 0).length;
      if (exits === 1) n++;
    }
  return n;
}

/** BFS from start to goal. */
function solve(g: Grid) {
  const parent = new Int32Array(g.cells.length).fill(-2);
  parent[g.start] = -1;
  const q = [g.start];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === g.goal) break;
    const r = Math.floor(c / COLS);
    const col = c % COLS;
    for (const [nr, nc] of [
      [r - 1, col],
      [r, col + 1],
      [r + 1, col],
      [r, col - 1],
    ]) {
      if (nr < 0 || nc < 0 || nr >= ROWS || nc >= COLS) continue;
      const n = idx(nr, nc);
      if (g.cells[n] === 1 || parent[n] !== -2) continue;
      parent[n] = c;
      q.push(n);
    }
  }
  if (parent[g.goal] === -2) return [];
  const out: number[] = [];
  for (let i = g.goal; i !== -1; i = parent[i]) out.push(i);
  return out.reverse();
}

const summary = (name: string, extra: string) => (deadEnds: number, len: number) =>
  `${name} is done: every room is connected by exactly one route. ${deadEnds} dead ends; the path from S to G is ${len} steps. ${extra}`;

/* ---------- Pseudocode ---------- */

export const mazeCode: Record<MazeSlug, string[]> = {
  "recursive-backtracker": [
    "procedure backtracker(grid)  // all walls",
    "  carve the first room; stack ← [it]",
    "  while stack is not empty",
    "    cell ← stack.top()",
    "    if cell has unvisited neighbours",
    "      n ← a random unvisited neighbour",
    "      carve the wall between cell and n, and n",
    "      stack.push(n)",
    "    else",
    "      stack.pop()  // dead end: backtrack",
  ],
  prims: [
    "procedure prims(grid)  // all walls",
    "  carve the first room",
    "  frontier ← its neighbours",
    "  while frontier is not empty",
    "    f ← remove a random cell from frontier",
    "    m ← a random neighbour of f already in the maze",
    "    carve the wall between f and m, and f",
    "    add f's neighbours not in the maze to frontier",
  ],
  kruskals: [
    "procedure kruskals(grid)  // every room alone",
    "  walls ← every wall between two rooms, shuffled",
    "  for each wall w between rooms a and b",
    "    if find(a) ≠ find(b)  // not connected yet",
    "      carve w",
    "      union(a, b)",
    "    else",
    "      keep w  // carving it would make a loop",
  ],
  "recursive-division": [
    "procedure divide(chamber)  // starts empty",
    "  if chamber is one room wide or tall: return",
    "  pick a direction: across the longer side",
    "  build a wall across the chamber",
    "  leave one random gap in it",
    "  divide(the chamber on one side)",
    "  divide(the chamber on the other side)",
  ],
  "binary-tree": [
    "procedure binaryTree(grid)  // all walls",
    "  for each room, row by row",
    "    carve the room",
    "    if it can go both north and west",
    "      carve north or west, at random",
    "    else carve whichever one exists",
  ],
};

/* ---------- Generators ---------- */

export function generateMaze(slug: MazeSlug, seed: number): MazeRun {
  const rand = rng(seed);
  switch (slug) {
    case "recursive-backtracker":
      return backtracker(rand);
    case "prims":
      return prims(rand);
    case "kruskals":
      return kruskals(rand);
    case "recursive-division":
      return division(rand);
    case "binary-tree":
      return binaryTree(rand);
  }
}

const pick = <T>(xs: T[], rand: () => number) => xs[Math.floor(rand() * xs.length)];

function shuffle<T>(xs: T[], rand: () => number) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

function backtracker(rand: () => number): MazeRun {
  const initial = allWalls();
  const rec = new Rec([...initial]);
  const visited = new Set([MAZE_START]);
  const stack = [MAZE_START];
  // Cells along the current stack, walls included, for drawing it.
  const trail = [MAZE_START];
  rec.flip(MAZE_START);
  rec.push(1, `Start with every wall up. Carve the room at S and put it on the stack. The search always continues from the newest room, so it digs one long tunnel before it ever turns back.`, [MAZE_START], [...trail]);
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const open = roomNeighbours(cur).filter((n) => !visited.has(n));
    rec.ops++;
    if (open.length) {
      const n = pick(open, rand);
      const w = between(cur, n);
      visited.add(n);
      stack.push(n);
      trail.push(w, n);
      rec.flip(w, n);
      rec.push(6, `From ${fmtRoom(cur)}, ${open.length} neighbour${open.length === 1 ? " is" : "s are"} unvisited. Pick ${fmtRoom(n)} at random, knock down the wall and step in.`, [w, n], [...trail]);
    } else {
      stack.pop();
      trail.splice(-2, 2);
      rec.push(9, stack.length ? `${fmtRoom(cur)} has no unvisited neighbours: a dead end. Pop it and back up to ${fmtRoom(stack[stack.length - 1])}.` : `Back at the first room with nothing left to visit.`, [cur], [...trail]);
    }
  }
  return finish(rec, initial, 2, summary("The backtracker", "Long, winding corridors with few branches: it only turns back when it's stuck."));
}

function prims(rand: () => number): MazeRun {
  const initial = allWalls();
  const rec = new Rec([...initial]);
  const inMaze = new Set([MAZE_START]);
  const frontier: number[] = [];
  const inFrontier = new Set<number>();
  const addFrontier = (c: number) => {
    for (const n of roomNeighbours(c))
      if (!inMaze.has(n) && !inFrontier.has(n)) {
        frontier.push(n);
        inFrontier.add(n);
      }
  };
  rec.flip(MAZE_START);
  addFrontier(MAZE_START);
  rec.push(3, `Carve the room at S. Its ${frontier.length} neighbours form the frontier: rooms next to the maze but not in it yet.`, [MAZE_START], [...frontier]);
  while (frontier.length) {
    rec.ops++;
    const k = Math.floor(rand() * frontier.length);
    const f = frontier[k];
    frontier[k] = frontier[frontier.length - 1];
    frontier.pop();
    inFrontier.delete(f);
    const m = pick(roomNeighbours(f).filter((n) => inMaze.has(n)), rand);
    const w = between(f, m);
    inMaze.add(f);
    rec.flip(w, f);
    const before = frontier.length;
    addFrontier(f);
    rec.push(6, `Pick ${fmtRoom(f)} at random from the frontier of ${before + 1} and join it to ${fmtRoom(m)} in the maze. ${frontier.length - before} new frontier room${frontier.length - before === 1 ? "" : "s"}.`, [w, f], [...frontier]);
  }
  return finish(rec, initial, 3, summary("Prim's", "It grows outward from S in every direction at once, which leaves lots of short dead ends."));
}

function kruskals(rand: () => number): MazeRun {
  const initial = allWalls();
  for (let rr = 0; rr < RR; rr++) for (let rc = 0; rc < RC; rc++) initial[room(rr, rc)] = 0;
  const rec = new Rec([...initial]);
  const walls: [number, number][] = [];
  for (let rr = 0; rr < RR; rr++)
    for (let rc = 0; rc < RC; rc++) {
      if (rc < RC - 1) walls.push([room(rr, rc), room(rr, rc + 1)]);
      if (rr < RR - 1) walls.push([room(rr, rc), room(rr + 1, rc)]);
    }
  shuffle(walls, rand);
  const parent = new Map<number, number>();
  const members = new Map<number, number[]>();
  for (let rr = 0; rr < RR; rr++)
    for (let rc = 0; rc < RC; rc++) {
      const i = room(rr, rc);
      parent.set(i, i);
      members.set(i, [i]);
    }
  const find = (x: number): number => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    while (parent.get(x) !== r) {
      const next = parent.get(x)!;
      parent.set(x, r);
      x = next;
    }
    return r;
  };
  let sets = RR * RC;
  rec.push(1, `Every room starts as its own region (${sets} of them). Go through the ${walls.length} walls between rooms in random order; carve a wall only if it joins two different regions.`);
  for (const [a, b] of walls) {
    if (sets === 1) break;
    rec.ops++;
    const w = between(a, b);
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) {
      rec.push(7, `The wall between ${fmtRoom(a)} and ${fmtRoom(b)} stays: they're already connected, so carving it would make a loop.`, [a, b], [], w);
      continue;
    }
    const [big, small] = members.get(ra)!.length >= members.get(rb)!.length ? [ra, rb] : [rb, ra];
    parent.set(small, big);
    const merged = members.get(big)!;
    merged.push(...members.get(small)!, w);
    members.delete(small);
    sets--;
    rec.flip(w);
    rec.push(4, `${fmtRoom(a)} and ${fmtRoom(b)} are in different regions: carve the wall and merge them. ${sets} region${sets === 1 ? "" : "s"} left.`, [w], [...merged]);
  }
  return finish(rec, initial, 2, summary("Kruskal's", "It builds many small pieces all over the grid and merges them, so the texture is even everywhere."));
}

function division(rand: () => number): MazeRun {
  const initial: Cell[] = Array(ROWS * COLS).fill(0);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) if (r === 0 || c === 0 || r === ROWS - 1 || c === COLS - 1) initial[idx(r, c)] = 1;
  const rec = new Rec([...initial]);
  const chamberCells = (rr0: number, rc0: number, rr1: number, rc1: number) => {
    const out: number[] = [];
    for (let r = 2 * rr0 + 1; r <= 2 * rr1 + 1; r++) for (let c = 2 * rc0 + 1; c <= 2 * rc1 + 1; c++) out.push(idx(r, c));
    return out;
  };
  rec.push(0, `Start with an empty field inside the border. Recursive division works the other way round: it adds walls instead of carving them.`);
  const divide = (rr0: number, rc0: number, rr1: number, rc1: number) => {
    const h = rr1 - rr0 + 1;
    const w = rc1 - rc0 + 1;
    if (h < 2 || w < 2) return;
    rec.ops++;
    const horizontal = h > w ? true : w > h ? false : rand() < 0.5;
    const area = chamberCells(rr0, rc0, rr1, rc1);
    if (horizontal) {
      const k = rr0 + Math.floor(rand() * (h - 1));
      const gap = rc0 + Math.floor(rand() * w);
      const r = 2 * k + 2;
      const line: number[] = [];
      for (let c = 2 * rc0 + 1; c <= 2 * rc1 + 1; c++) if (c !== 2 * gap + 1) line.push(idx(r, c));
      rec.flip(...line);
      rec.push(4, `This chamber is ${w} × ${h} rooms, taller than wide: build a wall across it on row ${r}, leaving a gap at column ${2 * gap + 1}.`, [idx(r, 2 * gap + 1)], area);
      divide(rr0, rc0, k, rc1);
      divide(k + 1, rc0, rr1, rc1);
    } else {
      const k = rc0 + Math.floor(rand() * (w - 1));
      const gap = rr0 + Math.floor(rand() * h);
      const c = 2 * k + 2;
      const line: number[] = [];
      for (let r = 2 * rr0 + 1; r <= 2 * rr1 + 1; r++) if (r !== 2 * gap + 1) line.push(idx(r, c));
      rec.flip(...line);
      rec.push(4, `This chamber is ${w} × ${h} rooms${w === h ? "" : ", wider than tall"}: build a wall down it on column ${c}, leaving a gap at row ${2 * gap + 1}.`, [idx(2 * gap + 1, c)], area);
      divide(rr0, rc0, rr1, k);
      divide(rr0, k + 1, rr1, rc1);
    }
  };
  divide(0, 0, RR - 1, RC - 1);
  return finish(rec, initial, 1, summary("Recursive division", "Long straight walls with a single gap give it a boxy, rectangular look."));
}

function binaryTree(rand: () => number): MazeRun {
  const initial = allWalls();
  const rec = new Rec([...initial]);
  rec.push(1, `Visit the rooms row by row. Each room carves a passage north or west, never both, so every room links back towards the top-left corner.`);
  for (let rr = 0; rr < RR; rr++)
    for (let rc = 0; rc < RC; rc++) {
      rec.ops++;
      const i = room(rr, rc);
      const north = rr > 0 ? i - COLS : null;
      const west = rc > 0 ? i - 1 : null;
      if (north !== null && west !== null) {
        const w = rand() < 0.5 ? north : west;
        rec.flip(i, w);
        rec.push(4, `${fmtRoom(i)}: both ways are open, flip a coin: carve ${w === north ? "north" : "west"}.`, [i, w]);
      } else if (north !== null || west !== null) {
        const w = (north ?? west)!;
        rec.flip(i, w);
        rec.push(5, `${fmtRoom(i)} is on the ${north === null ? "top row, so it can only go west" : "left edge, so it can only go north"}. That's why the top row and left column are always one straight corridor.`, [i, w]);
      } else {
        rec.flip(i);
        rec.push(2, `${fmtRoom(i)} is the top-left corner: it has nowhere to go, and every other room will lead back here.`, [i]);
      }
    }
  return finish(rec, initial, 1, summary("The binary tree", "Notice the bias: paths run diagonally up and to the left, and the top row and left column are straight corridors."));
}

/** Facts for the page and race lanes. */
export const mazeTraits: Record<MazeSlug, { builds: "passages" | "walls"; texture: string; bias: string }> = {
  "recursive-backtracker": { builds: "passages", texture: "Long, winding corridors", bias: "None, but few junctions" },
  prims: { builds: "passages", texture: "Many short dead ends", bias: "Radiates from the start" },
  kruskals: { builds: "passages", texture: "Even, lots of short dead ends", bias: "None to the eye" },
  "recursive-division": { builds: "walls", texture: "Long straight walls, boxy", bias: "Rectangular chambers" },
  "binary-tree": { builds: "passages", texture: "Short and simple", bias: "Strong diagonal (north-west)" },
};
