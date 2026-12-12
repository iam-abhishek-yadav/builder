/**
 * Grid-as-a-graph problems: every cell is a node joined to its four neighbours. Number of
 * Islands (DFS flood fill), Rotting Oranges and 01 Matrix (multi-source BFS) and Pacific
 * Atlantic Water Flow (BFS from the edges, uphill). Client-safe.
 */

import { defineProblem, Recorder, type AnyProblem, type GridView, type Tone, type Var } from "./types";

const DIRS = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
] as const;

const at = (r: number, c: number) => `(${r}, ${c})`;

function* around(R: number, C: number, r: number, c: number) {
  for (const [dr, dc] of DIRS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nc >= 0 && nr < R && nc < C) yield [nr, nc] as const;
  }
}

/** Parses "110, 011" style rows of single digits drawn from `digits`. */
function parseDigitRows(text: string, digits: string, { minR, maxR, minC, maxC }: { minR: number; maxR: number; minC: number; maxC: number }) {
  const rows = text
    .split(/[\s,/;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (rows.length < minR || rows.length > maxR) return `Use ${minR}–${maxR} rows.`;
  if (rows.some((x) => x.length !== rows[0].length)) return "Every row needs the same length.";
  if (rows[0].length < minC || rows[0].length > maxC) return `Rows need ${minC}–${maxC} cells.`;
  const re = new RegExp(`^[${digits}]+$`);
  if (rows.some((x) => !re.test(x))) return `Use only the digits ${digits === "0-9" ? "0 to 9" : [...digits].join(", ")}.`;
  return rows.map((x) => [...x].map(Number));
}

const fmtRows = (g: number[][]) => g.map((row) => row.join("")).join(", ");

type Cells = GridView["cells"];
const gridOf = (R: number, C: number, f: (r: number, c: number) => Cells[number][number]): Cells =>
  Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => f(r, c)));

/* ---------- Number of Islands ---------- */

const ISLAND = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function islandsRun(grid: number[][], mode: "dfs" | "bfs") {
  const R = grid.length;
  const C = grid[0].length;
  const rec = new Recorder();
  const label: (number | null)[][] = grid.map((row) => row.map(() => null));
  const pending = new Set<string>();
  let count = 0;
  const view = (cur?: [number, number], extra: Record<string, Tone> = {}): GridView => ({
    kind: "grid",
    cells: gridOf(R, C, (r, c) => {
      const k = `${r},${c}`;
      const id = label[r][c];
      const tone: Tone =
        extra[k] ??
        (cur && cur[0] === r && cur[1] === c ? "active" : pending.has(k) ? "write" : id !== null ? "good" : grid[r][c] ? "idle" : "dim");
      return { text: id !== null ? ISLAND[id % 26] : grid[r][c] ? "1" : "0", tone };
    }),
    vars: [
      { label: "islands", value: String(count), tone: "good" },
      { label: mode === "dfs" ? "stack" : "queue", value: String(pending.size) },
    ],
  });

  const flood = (sr: number, sc: number, id: number) => {
    const list: [number, number][] = [[sr, sc]];
    pending.add(`${sr},${sc}`);
    while (list.length) {
      const [r, c] = mode === "dfs" ? list.pop()! : list.shift()!;
      pending.delete(`${r},${c}`);
      rec.ops++;
      if (label[r][c] !== null) continue;
      label[r][c] = id;
      let added = 0;
      for (const [nr, nc] of around(R, C, r, c)) {
        rec.ops++;
        const k = `${nr},${nc}`;
        if (grid[nr][nc] && label[nr][nc] === null && !pending.has(k)) {
          list.push([nr, nc]);
          pending.add(k);
          added++;
        }
      }
      rec.push(
        mode === "dfs" ? 10 : 11,
        `${at(r, c)} joins island ${ISLAND[id % 26]}. ${added ? `${added} more land cell${added === 1 ? "" : "s"} next to it go on the ${mode === "dfs" ? "stack" : "queue"}.` : "No new land next to it."}`,
        view([r, c]),
      );
    }
  };

  rec.push(1, "Scan the grid. Each time we hit land that isn't part of a known island, it's a new island: flood all of it.", view());
  for (let r = 0; r < R; r++)
    for (let c = 0; c < C; c++) {
      rec.ops++;
      if (!grid[r][c] || label[r][c] !== null) continue;
      count++;
      rec.push(4, `${at(r, c)} is new land: island ${ISLAND[(count - 1) % 26]}. Flood it so we never count it again.`, view([r, c], { [`${r},${c}`]: "compare" }));
      flood(r, c, count - 1);
    }
  rec.push(6, `Done: ${count} island${count === 1 ? "" : "s"}, after ${rec.ops} cell checks.`, view());
  return { steps: rec.steps };
}

const islands = defineProblem<number[][]>({
  slug: "number-of-islands",
  name: "Number of Islands",
  code: [
    "procedure numIslands(grid)",
    "  count ← 0",
    "  for each cell (r, c)",
    "    if it is land and not in an island yet",
    "      count ← count + 1",
    "      flood(r, c)  // claim the whole island",
    "  return count",
    "",
    "procedure flood(r, c)  // DFS with a stack",
    "  stack ← [(r, c)]",
    "  while stack is not empty: cell ← stack.pop()",
    "    add cell to the island",
    "    push its unclaimed land neighbours",
  ],
  opsLabel: ["cell check", "cell checks"],
  raceHint: "Each tick is one cell check. DFS and BFS do the same amount of work: watch the different order they flood in.",
  presets: [
    { label: "LeetCode example (3 islands)", input: [[1, 1, 0, 0, 0], [1, 1, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 1, 1]] },
    { label: "One winding island", input: [[1, 1, 1, 1, 0], [0, 0, 0, 1, 0], [1, 1, 0, 1, 0], [1, 0, 0, 1, 1], [1, 1, 1, 1, 0]] },
    { label: "Checkerboard (many islands)", input: [[1, 0, 1, 0, 1], [0, 1, 0, 1, 0], [1, 0, 1, 0, 1], [0, 1, 0, 1, 0]] },
  ],
  inputHint: "rows of 0 (water) and 1 (land), e.g. 11000, 11000, 00100, 00011",
  parse: (text) => parseDigitRows(text, "01", { minR: 1, maxR: 7, minC: 1, maxC: 8 }),
  format: fmtRows,
  solve: (g) => islandsRun(g, "dfs"),
  rivals: [
    {
      id: "bfs",
      label: "BFS flood",
      code: [
        "procedure numIslands(grid)",
        "  count ← 0",
        "  for each cell (r, c)",
        "    if it is land and not in an island yet",
        "      count ← count + 1",
        "      flood(r, c)",
        "  return count",
        "",
        "procedure flood(r, c)  // BFS with a queue",
        "  queue ← [(r, c)]",
        "  while queue is not empty:",
        "    cell ← queue.popFront(); add it to the island",
        "    enqueue its unclaimed land neighbours",
      ],
      run: (g) => islandsRun(g, "bfs"),
    },
  ],
  legend: [
    { label: "Land not claimed yet", className: "border border-border bg-card" },
    { label: "Waiting on the stack / queue", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Claimed (letter = island)", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Current cell", className: "border border-viz-current bg-viz-current/15" },
  ],
});

/* ---------- Rotting Oranges ---------- */

const orangeText = (v: number, minute: number | null) => (v === 0 ? "" : minute !== null ? String(minute) : "●");

function orangeView(grid: number[][], minute: (number | null)[][], vars: Var[], tones: Record<string, Tone> = {}): GridView {
  return {
    kind: "grid",
    cells: gridOf(grid.length, grid[0].length, (r, c) => ({
      text: orangeText(grid[r][c], minute[r][c]),
      tone: tones[`${r},${c}`] ?? (grid[r][c] === 0 ? "dim" : minute[r][c] !== null ? "bad" : "good"),
    })),
    vars,
  };
}

const oranges = defineProblem<number[][]>({
  slug: "rotting-oranges",
  name: "Rotting Oranges",
  code: [
    "procedure orangesRotting(grid)",
    "  queue ← every rotten orange; fresh ← number of fresh ones",
    "  minutes ← 0",
    "  while queue is not empty and fresh > 0",
    "    for each orange in the queue now  // one minute",
    "      for each fresh neighbour n",
    "        n rots; fresh ← fresh − 1",
    "        queue.push(n)",
    "    minutes ← minutes + 1",
    "  return fresh == 0 ? minutes : −1",
  ],
  opsLabel: ["cell check", "cell checks"],
  presets: [
    { label: "LeetCode example (4 minutes)", input: [[2, 1, 1], [1, 1, 0], [0, 1, 1]] },
    { label: "An orange nobody reaches (−1)", input: [[2, 1, 1], [0, 1, 1], [1, 0, 1]] },
    { label: "Long snake", input: [[2, 1, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 1, 1, 1, 1, 1], [1, 0, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1]] },
    { label: "Two sources", input: [[2, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 2]] },
  ],
  inputHint: "rows of 0 (empty), 1 (fresh), 2 (rotten), e.g. 211, 110, 011",
  parse: (text) => parseDigitRows(text, "012", { minR: 1, maxR: 6, minC: 1, maxC: 7 }),
  format: fmtRows,
  solve(grid) {
    const R = grid.length;
    const C = grid[0].length;
    const rec = new Recorder();
    const minute: (number | null)[][] = grid.map((row) => row.map((v) => (v === 2 ? 0 : null)));
    let queue: [number, number][] = [];
    let fresh = 0;
    grid.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v === 2) queue.push([r, c]);
        else if (v === 1) fresh++;
      }),
    );
    let minutes = 0;
    const vars = (): Var[] => [
      { label: "minute", value: String(minutes) },
      { label: "fresh left", value: String(fresh), tone: fresh ? undefined : "good" },
      { label: "queue", value: String(queue.length) },
    ];
    rec.push(1, `Start a BFS from all ${queue.length} rotten orange${queue.length === 1 ? "" : "s"} at once. Each BFS layer is one minute.`, orangeView(grid, minute, vars()));
    while (queue.length && fresh > 0) {
      const next: [number, number][] = [];
      for (const [r, c] of queue) {
        const tones: Record<string, Tone> = { [`${r},${c}`]: "active" };
        let rotted = 0;
        for (const [nr, nc] of around(R, C, r, c)) {
          rec.ops++;
          if (grid[nr][nc] === 1 && minute[nr][nc] === null) {
            minute[nr][nc] = minutes + 1;
            fresh--;
            next.push([nr, nc]);
            tones[`${nr},${nc}`] = "write";
            rotted++;
          }
        }
        rec.push(rotted ? 6 : 5, `The orange at ${at(r, c)} ${rotted ? `rots ${rotted} fresh neighbour${rotted === 1 ? "" : "s"} at minute ${minutes + 1}` : "has no fresh neighbours left"}.`, orangeView(grid, minute, vars(), tones));
      }
      queue = next;
      minutes++;
      rec.push(8, `Minute ${minutes} is over. ${fresh} fresh orange${fresh === 1 ? "" : "s"} left.`, orangeView(grid, minute, vars()));
    }
    rec.push(9, fresh ? `No rotten orange can reach the last ${fresh} fresh one${fresh === 1 ? "" : "s"}: return −1.` : `Every orange is rotten after ${minutes} minute${minutes === 1 ? "" : "s"}.`, orangeView(grid, minute, vars()));
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "rescan",
      label: "Rescan the grid every minute",
      code: [
        "procedure orangesRottingSlow(grid)",
        "  minutes ← 0",
        "  repeat",
        "    for each cell (r, c)  // look at everything",
        "      if fresh and next to an orange rotten before now",
        "        mark it to rot",
        "    if nothing was marked: stop",
        "    rot the marked oranges; minutes ← minutes + 1",
        "  return no fresh left ? minutes : −1",
      ],
      run(grid) {
        const R = grid.length;
        const C = grid[0].length;
        const rec = new Recorder();
        const minute: (number | null)[][] = grid.map((row) => row.map((v) => (v === 2 ? 0 : null)));
        let minutes = 0;
        const fresh = () => grid.flat().filter((v, i) => v === 1 && minute[Math.floor(i / C)][i % C] === null).length;
        const vars = (): Var[] => [
          { label: "minute", value: String(minutes) },
          { label: "fresh left", value: String(fresh()) },
        ];
        rec.push(2, "Each minute, look at every cell to find fresh oranges next to rotten ones.", orangeView(grid, minute, vars()));
        for (;;) {
          const marked: [number, number][] = [];
          for (let r = 0; r < R; r++)
            for (let c = 0; c < C; c++) {
              rec.ops++;
              if (grid[r][c] !== 1 || minute[r][c] !== null) continue;
              let hit = false;
              for (const [nr, nc] of around(R, C, r, c)) {
                rec.ops++;
                if (minute[nr][nc] !== null && minute[nr][nc]! <= minutes) hit = true;
              }
              if (hit) marked.push([r, c]);
              rec.push(hit ? 5 : 4, `${at(r, c)} is fresh${hit ? " and touches a rotten orange: it will rot" : " with no rotten neighbour yet"}.`, orangeView(grid, minute, vars(), { [`${r},${c}`]: hit ? "write" : "active" }));
            }
          if (!marked.length) break;
          for (const [r, c] of marked) minute[r][c] = minutes + 1;
          minutes++;
          rec.push(7, `Minute ${minutes}: ${marked.length} orange${marked.length === 1 ? "" : "s"} rot. Scan everything again.`, orangeView(grid, minute, vars()));
        }
        const left = fresh();
        rec.push(8, left ? `Nothing changed and ${left} fresh orange${left === 1 ? " is" : "s are"} left: −1.` : `Done after ${minutes} minutes, but every minute re-scanned the whole grid.`, orangeView(grid, minute, vars()));
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Fresh orange", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Rotten (number = minute it rotted)", className: "border border-red-500 bg-red-500/15" },
    { label: "Rotting this minute", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Spreading from here", className: "border border-viz-current bg-viz-current/15" },
  ],
});

/* ---------- 01 Matrix ---------- */

function matrixView(mat: number[][], dist: (number | null)[][], vars: Var[], tones: Record<string, Tone> = {}): GridView {
  return {
    kind: "grid",
    cells: gridOf(mat.length, mat[0].length, (r, c) => ({
      text: dist[r][c] === null ? "?" : String(dist[r][c]),
      tone: tones[`${r},${c}`] ?? (mat[r][c] === 0 ? "good" : dist[r][c] === null ? "dim" : "idle"),
    })),
    vars,
  };
}

const matrix = defineProblem<number[][]>({
  slug: "01-matrix",
  name: "01 Matrix",
  code: [
    "procedure updateMatrix(mat)",
    "  queue ← every 0 cell; dist ← 0 there",
    "  while queue is not empty",
    "    cell ← queue.popFront()",
    "    for each neighbour n with no distance yet",
    "      dist[n] ← dist[cell] + 1",
    "      queue.push(n)",
    "  return dist",
  ],
  opsLabel: ["cell check", "cell checks"],
  presets: [
    { label: "LeetCode example", input: [[0, 0, 0], [0, 1, 0], [1, 1, 1]] },
    { label: "One zero in a corner", input: [[0, 1, 1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]] },
    { label: "Zeros on two sides", input: [[0, 1, 1, 1, 1, 0], [0, 1, 1, 1, 1, 0], [0, 1, 1, 1, 1, 0], [0, 1, 1, 1, 1, 0]] },
  ],
  inputHint: "rows of 0 and 1 with at least one 0, e.g. 000, 010, 111",
  parse(text) {
    const g = parseDigitRows(text, "01", { minR: 1, maxR: 6, minC: 1, maxC: 7 });
    if (typeof g === "string") return g;
    return g.flat().includes(0) ? g : "Include at least one 0.";
  },
  format: fmtRows,
  solve(mat) {
    const R = mat.length;
    const C = mat[0].length;
    const rec = new Recorder();
    const dist: (number | null)[][] = mat.map((row) => row.map((v) => (v === 0 ? 0 : null)));
    const queue: [number, number][] = [];
    mat.forEach((row, r) =>
      row.forEach((v, c) => {
        if (v === 0) queue.push([r, c]);
      }),
    );
    let head = 0;
    const vars = (): Var[] => [{ label: "queue", value: String(queue.length - head) }];
    rec.push(1, `Every 0 is distance 0 from a zero. Put all ${queue.length} of them in the queue at once: one BFS from many sources.`, matrixView(mat, dist, vars()));
    while (head < queue.length) {
      const [r, c] = queue[head++];
      const tones: Record<string, Tone> = { [`${r},${c}`]: "active" };
      let set = 0;
      for (const [nr, nc] of around(R, C, r, c)) {
        rec.ops++;
        if (dist[nr][nc] !== null) continue;
        dist[nr][nc] = dist[r][c]! + 1;
        queue.push([nr, nc]);
        tones[`${nr},${nc}`] = "write";
        set++;
      }
      rec.push(set ? 5 : 4, set ? `${at(r, c)} is ${dist[r][c]} away from a zero, so its ${set} unset neighbour${set === 1 ? " is" : "s are"} ${dist[r][c]! + 1} away.` : `${at(r, c)}: every neighbour already has its distance.`, matrixView(mat, dist, vars(), tones));
    }
    rec.push(7, `Done. Every cell was queued once, so that's O(rows × cols).`, matrixView(mat, dist, vars()));
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "per-cell",
      label: "A separate BFS from every 1",
      code: [
        "procedure updateMatrixSlow(mat)",
        "  for each cell (r, c) holding 1",
        "    BFS outwards from (r, c)",
        "    stop at the first 0 found",
        "    dist[r][c] ← how far that 0 was",
        "  return dist",
      ],
      unavailable: (mat) => (mat.length * mat[0].length > 36 ? "Too many cells to animate one BFS per cell: use at most 36 cells." : null),
      run(mat) {
        const R = mat.length;
        const C = mat[0].length;
        const rec = new Recorder();
        const dist: (number | null)[][] = mat.map((row) => row.map((v) => (v === 0 ? 0 : null)));
        rec.push(1, "For every 1, run its own BFS until it bumps into a 0. Nothing is shared between the searches.", matrixView(mat, dist, []));
        for (let r = 0; r < R; r++)
          for (let c = 0; c < C; c++) {
            if (mat[r][c] === 0) continue;
            const seen = new Set([`${r},${c}`]);
            const q: [number, number, number][] = [[r, c, 0]];
            let found: number | null = null;
            for (let h = 0; h < q.length && found === null; h++) {
              const [qr, qc, d] = q[h];
              for (const [nr, nc] of around(R, C, qr, qc)) {
                rec.ops++;
                const k = `${nr},${nc}`;
                if (seen.has(k)) continue;
                seen.add(k);
                if (mat[nr][nc] === 0) {
                  found = d + 1;
                  break;
                }
                q.push([nr, nc, d + 1]);
              }
              const tones: Record<string, Tone> = { [`${r},${c}`]: "active" };
              for (const k of seen) if (k !== `${r},${c}`) tones[k] = "compare";
              rec.push(2, `BFS from ${at(r, c)}: ${seen.size - 1} cell${seen.size === 2 ? "" : "s"} looked at so far.`, matrixView(mat, dist, [], tones));
            }
            dist[r][c] = found;
            rec.push(4, `The nearest 0 to ${at(r, c)} is ${found} away. Throw the search away and start the next one from scratch.`, matrixView(mat, dist, [], { [`${r},${c}`]: "write" }));
          }
        rec.push(5, "Done, but cells near the middle were searched again and again.", matrixView(mat, dist, []));
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "A zero (a source)", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Distance just set", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Spreading from here", className: "border border-viz-current bg-viz-current/15" },
    { label: "Seen by the per-cell search", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

/* ---------- Pacific Atlantic Water Flow ---------- */

type Ocean = { p: boolean; a: boolean };

function oceanView(h: number[][], reach: Ocean[][], vars: Var[], cur?: [number, number], extra: Record<string, Tone> = {}): GridView {
  return {
    kind: "grid",
    cells: gridOf(h.length, h[0].length, (r, c) => {
      const o = reach[r][c];
      const tone: Tone =
        extra[`${r},${c}`] ?? (cur && cur[0] === r && cur[1] === c ? "active" : o.p && o.a ? "good" : o.p ? "write" : o.a ? "compare" : "idle");
      return { text: String(h[r][c]), tone };
    }),
    vars,
  };
}

const both = (reach: Ocean[][]) => reach.flatMap((row, r) => row.flatMap((o, c) => (o.p && o.a ? [`[${r},${c}]`] : [])));

const pacificAtlantic = defineProblem<number[][]>({
  slug: "pacific-atlantic-water-flow",
  name: "Pacific Atlantic Water Flow",
  code: [
    "procedure pacificAtlantic(heights)",
    "  P ← climb(every cell on the top and left edges)",
    "  A ← climb(every cell on the bottom and right edges)",
    "  return cells in both P and A",
    "",
    "procedure climb(starts)  // BFS, reversed flow",
    "  queue ← starts; mark them reached",
    "  while queue is not empty",
    "    cell ← queue.popFront()",
    "    for each neighbour n not reached yet",
    "      if height[n] ≥ height[cell]  // water could flow n → cell",
    "        mark n reached; queue.push(n)",
  ],
  opsLabel: ["cell check", "cell checks"],
  presets: [
    { label: "LeetCode example", input: [[1, 2, 2, 3, 5], [3, 2, 3, 4, 4], [2, 4, 5, 3, 1], [6, 7, 1, 4, 5], [5, 1, 1, 2, 4]] },
    { label: "A ridge down the middle", input: [[1, 2, 9, 2, 1], [1, 2, 9, 2, 1], [1, 2, 9, 2, 1], [1, 2, 9, 2, 1]] },
    { label: "A bowl", input: [[5, 5, 5, 5], [5, 1, 1, 5], [5, 1, 1, 5], [5, 5, 5, 5]] },
  ],
  inputHint: "rows of heights 0–9, e.g. 12235, 32344, 24531, 67145, 51124",
  parse: (text) => parseDigitRows(text, "0-9", { minR: 1, maxR: 6, minC: 1, maxC: 7 }),
  format: fmtRows,
  solve(h) {
    const R = h.length;
    const C = h[0].length;
    const rec = new Recorder();
    const reach: Ocean[][] = h.map((row) => row.map(() => ({ p: false, a: false })));
    const vars = (phase: string, q: number): Var[] => [
      { label: "climbing from", value: phase },
      { label: "queue", value: String(q) },
      { label: "both oceans", value: String(both(reach).length), tone: "good" },
    ];
    const climb = (side: "p" | "a") => {
      const name = side === "p" ? "Pacific" : "Atlantic";
      const queue: [number, number][] = [];
      for (let r = 0; r < R; r++)
        for (let c = 0; c < C; c++) {
          const edge = side === "p" ? r === 0 || c === 0 : r === R - 1 || c === C - 1;
          if (edge) {
            reach[r][c][side] = true;
            queue.push([r, c]);
          }
        }
      rec.push(side === "p" ? 1 : 2, `Every ${side === "p" ? "top and left" : "bottom and right"} edge cell drains into the ${name}. Climb uphill from all of them at once.`, oceanView(h, reach, vars(name, queue.length)));
      let head = 0;
      while (head < queue.length) {
        const [r, c] = queue[head++];
        const extra: Record<string, Tone> = {};
        let added = 0;
        for (const [nr, nc] of around(R, C, r, c)) {
          rec.ops++;
          if (reach[nr][nc][side] || h[nr][nc] < h[r][c]) continue;
          reach[nr][nc][side] = true;
          queue.push([nr, nc]);
          extra[`${nr},${nc}`] = side === "p" ? "write" : "compare";
          added++;
        }
        rec.push(added ? 11 : 9, added ? `From ${at(r, c)} (height ${h[r][c]}), ${added} neighbour${added === 1 ? " is" : "s are"} at least as high, so water there can flow down to here and on to the ${name}.` : `${at(r, c)} (height ${h[r][c]}): no new neighbour is high enough.`, oceanView(h, reach, vars(name, queue.length - head), [r, c], extra));
      }
    };
    climb("p");
    climb("a");
    const found = both(reach);
    return {
      steps: [
        ...rec.steps,
        {
          line: 3,
          note: `${found.length} cell${found.length === 1 ? "" : "s"} can reach both oceans. Two BFS passes, so O(rows × cols).`,
          ops: rec.ops,
          view: { ...oceanView(h, reach, vars("done", 0)), results: { label: "Both oceans", items: found } },
        },
      ],
    };
  },
  rivals: [
    {
      id: "per-cell",
      label: "Pour water on every cell",
      code: [
        "procedure pacificAtlanticSlow(heights)",
        "  for each cell (r, c)",
        "    flood downhill from (r, c)  // next height ≤ current",
        "    if the flood touches both oceans: keep (r, c)",
        "  return the kept cells",
      ],
      unavailable: (h) => (h.length * h[0].length > 30 ? "Too many cells to animate a flood from each one: use at most 30 cells." : null),
      run(h) {
        const R = h.length;
        const C = h[0].length;
        const rec = new Recorder();
        const reach: Ocean[][] = h.map((row) => row.map(() => ({ p: false, a: false })));
        rec.push(1, "Pour water on each cell in turn and follow it downhill, to see which oceans it reaches.", oceanView(h, reach, []));
        for (let r = 0; r < R; r++)
          for (let c = 0; c < C; c++) {
            const seen = new Set([`${r},${c}`]);
            const stack: [number, number][] = [[r, c]];
            let p = false;
            let a = false;
            while (stack.length && !(p && a)) {
              const [qr, qc] = stack.pop()!;
              if (qr === 0 || qc === 0) p = true;
              if (qr === R - 1 || qc === C - 1) a = true;
              for (const [nr, nc] of around(R, C, qr, qc)) {
                rec.ops++;
                const k = `${nr},${nc}`;
                if (seen.has(k) || h[nr][nc] > h[qr][qc]) continue;
                seen.add(k);
                stack.push([nr, nc]);
              }
            }
            reach[r][c] = { p, a };
            const extra: Record<string, Tone> = {};
            for (const k of seen) if (k !== `${r},${c}`) extra[k] = "dim";
            rec.push(3, `Water poured on ${at(r, c)} reaches ${p && a ? "both oceans" : p ? "only the Pacific" : a ? "only the Atlantic" : "neither ocean"} (${seen.size} cell${seen.size === 1 ? "" : "s"} flooded).`, oceanView(h, reach, [], [r, c], extra));
          }
        const found = both(reach);
        rec.push(4, `${found.length} cell${found.length === 1 ? "" : "s"} reach both oceans, but each cell needed its own flood.`, { ...oceanView(h, reach, []), results: { label: "Both oceans", items: found } });
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Reaches the Pacific (top / left)", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Reaches the Atlantic (bottom / right)", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Reaches both", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Current cell", className: "border border-viz-current bg-viz-current/15" },
  ],
});

export const gridGraphProblems: Record<string, AnyProblem> = Object.fromEntries(
  [islands, oranges, matrix, pacificAtlantic].map((p) => [p.slug, p]),
);
