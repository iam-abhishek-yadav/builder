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

export const mazeSlugs = [
  "recursive-backtracker",
  "prims",
  "kruskals",
  "recursive-division",
  "binary-tree",
  "wilsons",
  "aldous-broder",
  "hunt-and-kill",
  "sidewinder",
  "ellers",
  "growing-tree",
] as const;
export type MazeSlug = (typeof mazeSlugs)[number];

export const mazeNames: Record<MazeSlug, string> = {
  "recursive-backtracker": "Recursive Backtracker (DFS) Maze",
  prims: "Randomized Prim's Maze",
  kruskals: "Randomized Kruskal's Maze",
  "recursive-division": "Recursive Division Maze",
  "binary-tree": "Binary Tree Maze",
  wilsons: "Wilson's Algorithm Maze",
  "aldous-broder": "Aldous-Broder Maze",
  "hunt-and-kill": "Hunt-and-Kill Maze",
  sidewinder: "Sidewinder Maze",
  ellers: "Eller's Algorithm Maze",
  "growing-tree": "Growing Tree Maze",
};

/** Short names for race lanes and pickers. */
export const mazeShort: Record<MazeSlug, string> = {
  "recursive-backtracker": "Backtracker",
  prims: "Prim's",
  kruskals: "Kruskal's",
  "recursive-division": "Division",
  "binary-tree": "Binary tree",
  wilsons: "Wilson's",
  "aldous-broder": "Aldous-Broder",
  "hunt-and-kill": "Hunt-and-kill",
  sidewinder: "Sidewinder",
  ellers: "Eller's",
  "growing-tree": "Growing tree",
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

  wilsons: [
    "procedure wilsons(grid)  // all walls",
    "  add one room to the maze",
    "  for each room r not in the maze",
    "    walk ← [r]",
    "    step to a random neighbour until the walk hits the maze",
    "      if the walk crosses itself: erase the loop",
    "    carve the walk into the maze",
  ],
  "aldous-broder": [
    "procedure aldousBroder(grid)  // all walls",
    "  cell ← a room; mark it visited",
    "  while some room is unvisited",
    "    n ← a random neighbour of cell",
    "    if n is unvisited",
    "      carve the wall between cell and n; mark n visited",
    "    cell ← n",
  ],
  "hunt-and-kill": [
    "procedure huntAndKill(grid)  // all walls",
    "  cell ← a room; carve it",
    "  loop",
    "    if cell has unvisited neighbours",
    "      carve into a random one n; cell ← n",
    "    else  // hunt",
    "      scan rows for an unvisited room next to the maze",
    "      if found: carve it to the maze; cell ← it",
    "      else: done",
  ],
  sidewinder: [
    "procedure sidewinder(grid)  // all walls",
    "  for each row, west to east",
    "    run ← []",
    "    for each room: run.push(room)",
    "      if top row or (not at the east edge and coin says go on): carve east",
    "      else",
    "        carve north from a random room in run",
    "        run ← []",
  ],
  ellers: [
    "procedure ellers(grid)  // rooms open, walls between",
    "  each room in the first row gets its own set",
    "  for each row",
    "    join random east neighbours in different sets (all, on the last row)",
    "    never join rooms already in the same set",
    "    for each set",
    "      carve at least one passage down",
    "    next row: rooms below a passage keep the set, others get new sets",
    "  done",
  ],
  "growing-tree": [
    "procedure growingTree(grid)  // all walls",
    "  active ← [a room]; carve it",
    "  while active is not empty",
    "    cell ← pick from active: newest or random",
    "    if cell has unvisited neighbours",
    "      n ← a random one",
    "      carve the wall between cell and n, and n; active.push(n)",
    "    else",
    "      remove cell from active",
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
    case "wilsons":
      return wilsons(rand);
    case "aldous-broder":
      return aldousBroder(rand);
    case "hunt-and-kill":
      return huntAndKill(rand);
    case "sidewinder":
      return sidewinder(rand);
    case "ellers":
      return ellers(rand);
    case "growing-tree":
      return growingTree(rand);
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

function wilsons(rand: () => number): MazeRun {
  const initial = allWalls();
  const rec = new Rec([...initial]);
  const inMaze = new Set([MAZE_START]);
  rec.flip(MAZE_START);
  rec.push(1, `Only the room at S is in the maze. Every other room will random-walk until it bumps into the maze, and the walk, minus any loops it made, becomes a new corridor.`, [MAZE_START]);
  const rooms: number[] = [];
  for (let rr = 0; rr < RR; rr++) for (let rc = 0; rc < RC; rc++) rooms.push(room(rr, rc));
  shuffle(rooms, rand);
  const trailOf = (walk: number[]) => walk.flatMap((c, k) => (k ? [between(walk[k - 1], c), c] : [c]));
  for (const startRoom of rooms) {
    if (inMaze.has(startRoom)) continue;
    const walk = [startRoom];
    const at = new Map([[startRoom, 0]]);
    rec.push(3, `${fmtRoom(startRoom)} isn't in the maze yet: start a random walk from it.`, [startRoom], trailOf(walk));
    while (!inMaze.has(walk[walk.length - 1])) {
      rec.ops++;
      const cur = walk[walk.length - 1];
      const next = pick(roomNeighbours(cur), rand);
      const seen = at.get(next);
      if (seen !== undefined) {
        for (const c of walk.splice(seen + 1)) at.delete(c);
        rec.push(5, `Stepped back onto ${fmtRoom(next)}, already on this walk: erase the loop. The walk stays a simple path.`, [next], trailOf(walk));
      } else {
        walk.push(next);
        at.set(next, walk.length - 1);
        rec.push(4, inMaze.has(next) ? `Step to ${fmtRoom(next)}: it's in the maze, so the walk is over.` : `Step at random to ${fmtRoom(next)}.`, [next], trailOf(walk));
      }
    }
    const carve: number[] = [];
    for (let k = 0; k < walk.length - 1; k++) {
      carve.push(walk[k], between(walk[k], walk[k + 1]));
      inMaze.add(walk[k]);
    }
    rec.flip(...carve);
    rec.push(6, `Carve the loop-free walk: ${walk.length - 1} new room${walk.length === 2 ? "" : "s"} join the maze.`, carve, []);
  }
  return finish(rec, initial, 2, summary("Wilson's algorithm", "Every possible maze was equally likely: no texture bias at all. Notice how slow the first walk was, and how quick the last ones were."));
}

function aldousBroder(rand: () => number): MazeRun {
  const initial = allWalls();
  const rec = new Rec([...initial]);
  const visited = new Set([MAZE_START]);
  let cur = MAZE_START;
  rec.flip(MAZE_START);
  rec.push(1, `Start at S and wander at random. The first time the walk enters a room, carve the wall it came through; rooms it has already seen are just walked through.`, [cur]);
  const total = RR * RC;
  while (visited.size < total) {
    rec.ops++;
    const next = pick(roomNeighbours(cur), rand);
    if (!visited.has(next)) {
      visited.add(next);
      const w = between(cur, next);
      rec.flip(w, next);
      rec.push(5, `Step to ${fmtRoom(next)}, a new room: carve the wall between. ${total - visited.size} room${total - visited.size === 1 ? "" : "s"} left.`, [w, next]);
    } else {
      rec.push(3, `Step to ${fmtRoom(next)}: already visited, so carve nothing. ${total - visited.size} room${total - visited.size === 1 ? "" : "s"} left.`, [next]);
    }
    cur = next;
  }
  return finish(rec, initial, 2, summary("Aldous-Broder", "Like Wilson's, every maze was equally likely, but look at the step count: the walk wastes most of its time in rooms it has already seen."));
}

function huntAndKill(rand: () => number): MazeRun {
  const initial = allWalls();
  const rec = new Rec([...initial]);
  const visited = new Set([MAZE_START]);
  let cur: number | null = MAZE_START;
  rec.flip(MAZE_START);
  rec.push(1, `Carve S and walk at random into unvisited rooms, like the backtracker, but without a stack.`, [cur]);
  while (cur !== null) {
    const open: number[] = roomNeighbours(cur).filter((n) => !visited.has(n));
    if (open.length) {
      rec.ops++;
      const n: number = pick(open, rand);
      const w = between(cur, n);
      visited.add(n);
      rec.flip(w, n);
      rec.push(4, `Walk from ${fmtRoom(cur)} to the unvisited ${fmtRoom(n)} and carve the wall.`, [w, n]);
      cur = n;
      continue;
    }
    // Hunt: scan row by row for an unvisited room next to the maze.
    let found: [number, number] | null = null;
    const scanned: number[] = [];
    for (let rr = 0; rr < RR && !found; rr++)
      for (let rc = 0; rc < RC && !found; rc++) {
        const c = room(rr, rc);
        if (visited.has(c)) continue;
        rec.ops++;
        scanned.push(c);
        const into = roomNeighbours(c).filter((x) => visited.has(x));
        if (into.length) found = [c, pick(into, rand)];
      }
    if (!found) {
      rec.push(6, `${fmtRoom(cur)} is a dead end, and the hunt finds no unvisited room left.`, [cur], scanned);
      break;
    }
    const [c, m] = found;
    const w = between(c, m);
    visited.add(c);
    rec.flip(w, c);
    rec.push(7, `${fmtRoom(cur)} is a dead end. Hunt: scan the rows from the top for an unvisited room next to the maze. ${fmtRoom(c)} is the first; join it to ${fmtRoom(m)} and walk on from there.`, [w, c], scanned);
    cur = c;
  }
  return finish(rec, initial, 2, summary("Hunt-and-kill", "Long winding corridors like the backtracker, with no stack: the price is the row scans."));
}

function sidewinder(rand: () => number): MazeRun {
  const initial = allWalls();
  const rec = new Rec([...initial]);
  rec.push(1, `Go row by row. In each row, build a run of rooms going east; whenever a run closes, carve north from one random room in it.`);
  for (let rr = 0; rr < RR; rr++) {
    let run: number[] = [];
    for (let rc = 0; rc < RC; rc++) {
      rec.ops++;
      const i = room(rr, rc);
      run.push(i);
      const atEnd = rc === RC - 1;
      const top = rr === 0;
      const close = !top && (atEnd || rand() < 0.5);
      if (!close) {
        if (atEnd) {
          rec.flip(i);
          rec.push(3, `${fmtRoom(i)} ends the top row: the whole row is one corridor, because nothing above it can be carved.`, [i], [...run]);
          continue;
        }
        rec.flip(i, i + 1);
        rec.push(4, `${fmtRoom(i)}: ${top ? "the top row can only go east" : "coin says keep going"}: carve east and grow the run.`, [i, i + 1], [...run]);
      } else {
        const c = pick(run, rand);
        rec.flip(i, c - COLS);
        rec.push(6, `${atEnd ? `${fmtRoom(i)} is at the east edge, so the run must close` : `${fmtRoom(i)}: coin says close the run`}. Pick ${fmtRoom(c)} from its ${run.length} room${run.length === 1 ? "" : "s"} and carve north.`, [i, c - COLS], [...run]);
        run = [];
      }
    }
  }
  return finish(rec, initial, 1, summary("Sidewinder", "The top row is one long corridor, and every run links up exactly once, so there's always a path straight up."));
}

function ellers(rand: () => number): MazeRun {
  const initial = allWalls();
  for (let rr = 0; rr < RR; rr++) for (let rc = 0; rc < RC; rc++) initial[room(rr, rc)] = 0;
  const rec = new Rec([...initial]);
  let set: number[] = Array.from({ length: RC }, (_, k) => k);
  let nextId = RC;
  const rowCells = (rr: number, ids: number[], id: number) => ids.flatMap((s, rc) => (s === id ? [room(rr, rc)] : []));
  rec.push(1, `Build the maze one row at a time, remembering only which rooms of the current row are already connected (their set). Each room starts in a set of its own.`);
  for (let rr = 0; rr < RR; rr++) {
    const last = rr === RR - 1;
    for (let rc = 0; rc < RC - 1; rc++) {
      rec.ops++;
      const a = room(rr, rc);
      if (set[rc] === set[rc + 1]) {
        rec.push(4, `${fmtRoom(a)} and its east neighbour are already in the same set: leave the wall, or it would make a loop.`, [a], rowCells(rr, set, set[rc]), a + 1);
        continue;
      }
      if (last || rand() < 0.5) {
        const from = set[rc + 1];
        const to = set[rc];
        set = set.map((s) => (s === from ? to : s));
        rec.flip(a + 1);
        rec.push(3, last ? `Last row: join every pair of neighbours in different sets, so nothing is left cut off.` : `Join ${fmtRoom(a)} east: the two sets merge.`, [a + 1], rowCells(rr, set, to));
      } else {
        rec.push(4, `Coin says leave the wall east of ${fmtRoom(a)}.`, [a]);
      }
    }
    if (last) break;
    const next: number[] = Array(RC).fill(-1);
    const groups = new Map<number, number[]>();
    set.forEach((s, rc) => groups.set(s, [...(groups.get(s) ?? []), rc]));
    for (const [s, cols] of groups) {
      rec.ops++;
      const down = shuffle([...cols], rand);
      const k = 1 + Math.floor(rand() * down.length);
      const chosen = down.slice(0, k);
      const carve = chosen.map((rc) => room(rr, rc) + COLS);
      for (const rc of chosen) next[rc] = s;
      rec.flip(...carve);
      rec.push(6, `The set of ${cols.length} room${cols.length === 1 ? "" : "s"} carves ${k} passage${k === 1 ? "" : "s"} down. Every set needs at least one, or it would be sealed off.`, carve, cols.map((rc) => room(rr, rc)));
    }
    set = next.map((s) => (s === -1 ? nextId++ : s));
    rec.push(7, `Next row: rooms below a passage inherit that set; the others start new sets.`);
  }
  return finish(rec, initial, 8, summary("Eller's algorithm", "It only ever kept one row in memory, so it could build an endless maze row after row."));
}

function growingTree(rand: () => number): MazeRun {
  const initial = allWalls();
  const rec = new Rec([...initial]);
  const visited = new Set([MAZE_START]);
  const active = [MAZE_START];
  rec.flip(MAZE_START);
  rec.push(1, `Keep a list of active rooms. Each step picks one: the newest half the time (like the backtracker), a random one otherwise (like Prim's).`, [MAZE_START], [...active]);
  while (active.length) {
    rec.ops++;
    const newest = rand() < 0.5;
    const k = newest ? active.length - 1 : Math.floor(rand() * active.length);
    const cur = active[k];
    const open = roomNeighbours(cur).filter((n) => !visited.has(n));
    if (!open.length) {
      active.splice(k, 1);
      rec.push(8, `${fmtRoom(cur)} has no unvisited neighbours: remove it from the list.`, [cur], [...active]);
      continue;
    }
    const n = pick(open, rand);
    const w = between(cur, n);
    visited.add(n);
    active.push(n);
    rec.flip(w, n);
    rec.push(6, `Pick ${newest ? "the newest" : "a random"} active room, ${fmtRoom(cur)}, and carve into ${fmtRoom(n)}.`, [w, n], [...active]);
  }
  return finish(rec, initial, 2, summary("Growing tree", "A mix of long corridors and bushy branches. Change the 50/50 rule and it turns into the backtracker or Prim's."));
}

/** Facts for the page and race lanes. */
export const mazeTraits: Record<MazeSlug, { builds: "passages" | "walls"; texture: string; bias: string }> = {
  "recursive-backtracker": { builds: "passages", texture: "Long, winding corridors", bias: "None, but few junctions" },
  prims: { builds: "passages", texture: "Many short dead ends", bias: "Radiates from the start" },
  kruskals: { builds: "passages", texture: "Even, lots of short dead ends", bias: "None to the eye" },
  "recursive-division": { builds: "walls", texture: "Long straight walls, boxy", bias: "Rectangular chambers" },
  "binary-tree": { builds: "passages", texture: "Short and simple", bias: "Strong diagonal (north-west)" },
  wilsons: { builds: "passages", texture: "Even mix of corridors and dead ends", bias: "None: every maze equally likely" },
  "aldous-broder": { builds: "passages", texture: "Even mix of corridors and dead ends", bias: "None: every maze equally likely" },
  "hunt-and-kill": { builds: "passages", texture: "Long, winding corridors", bias: "None, but few junctions" },
  sidewinder: { builds: "passages", texture: "Vertical runs, a straight top row", bias: "Strong upward (north)" },
  ellers: { builds: "passages", texture: "Even, with horizontal streaks", bias: "Slightly horizontal" },
  "growing-tree": { builds: "passages", texture: "Mix of corridors and branches", bias: "Depends on the pick rule" },
};
