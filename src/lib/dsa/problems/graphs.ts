/**
 * Node-and-edge graph problems: Course Schedule (topological sort), Network Delay Time
 * (Dijkstra vs Bellman-Ford), Minimum Weight Cycle (Dijkstra around each hidden edge),
 * Prim's and Kruskal's minimum spanning trees, Word Ladder (BFS vs bidirectional BFS)
 * and Number of Connected Components (union-find).
 * Client-safe.
 */

import { defineProblem, fmtList, Recorder, splitTwo, type AnyProblem, type GraphView, type Tone, type Var } from "./types";

type Edges = [number, number][];
type GraphInput = { n: number; edges: Edges };
type WeightedInput = { source: number; n: number; edges: [number, number, number][] };

/** Parses "0>1, 1>2" (or "0-1" with sep "-"); weighted edges add ":w". */
function parseEdgeList(text: string, sep: ">" | "-", weighted: boolean, maxNode: number, minWeight = 1) {
  const parts = text.split(",").map((x) => x.trim()).filter(Boolean);
  if (parts.length > 16) return "Use at most 16 edges.";
  const re = weighted ? new RegExp(`^(\\d+)\\s*${sep}\\s*(\\d+)\\s*:\\s*(\\d+)$`) : new RegExp(`^(\\d+)\\s*${sep}\\s*(\\d+)$`);
  const out: number[][] = [];
  for (const p of parts) {
    const m = re.exec(p);
    if (!m) return `Write each edge like ${weighted ? `0${sep}1:4` : `0${sep}1`}.`;
    const nums = m.slice(1).map(Number);
    if (nums[0] > maxNode || nums[1] > maxNode) return `Nodes are numbered 0 to ${maxNode}.`;
    if (nums[0] === nums[1]) return "An edge needs two different nodes.";
    if (weighted && (nums[2] < minWeight || nums[2] > 9)) return `Weights must be ${minWeight} to 9.`;
    out.push(nums);
  }
  return out;
}

function parseGraph(text: string, sep: ">" | "-", minN: number, maxN: number): GraphInput | string {
  const parts = splitTwo(text, `n ; edges, e.g. 4 ; 0${sep}1, 1${sep}2`);
  if (typeof parts === "string") return parts;
  const n = Number(parts[0]);
  if (!Number.isInteger(n) || n < minN || n > maxN) return `n must be a whole number from ${minN} to ${maxN}.`;
  const edges = parseEdgeList(parts[1], sep, false, n - 1);
  if (typeof edges === "string") return edges;
  return { n, edges: edges as Edges };
}

const fmtGraph = (sep: string) => ({ n, edges }: GraphInput) => `${n} ; ${edges.map(([a, b]) => `${a}${sep}${b}`).join(", ")}`;

const plural = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;

/* ---------- Course Schedule ---------- */

function courseView(
  { n, edges }: GraphInput,
  tone: (i: number) => Tone,
  badge: (i: number) => string | undefined,
  edgeTone: (k: number) => Tone,
  vars: Var[],
  list?: GraphView["list"],
  results?: GraphView["results"],
): GraphView {
  return {
    kind: "graph",
    nodes: Array.from({ length: n }, (_, i) => ({ label: String(i), tone: tone(i), badge: badge(i) })),
    edges: edges.map(([a, b], k) => ({ from: a, to: b, arrow: true, tone: edgeTone(k) })),
    vars,
    list,
    results,
  };
}

const courseSchedule = defineProblem<GraphInput>({
  slug: "course-schedule",
  name: "Course Schedule",
  code: [
    "procedure canFinish(n, prerequisites)",
    "  indegree[c] ← how many prerequisites c has",
    "  queue ← every course with indegree 0",
    "  taken ← []",
    "  while queue is not empty",
    "    c ← queue.popFront(); taken.add(c)",
    "    for each course d that needs c",
    "      indegree[d] ← indegree[d] − 1",
    "      if indegree[d] == 0: queue.push(d)",
    "  return taken has all n courses  // else a cycle",
  ],
  opsLabel: ["operation", "operations"],
  presets: [
    { label: "Six courses, no cycle", input: { n: 6, edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [2, 5]] } },
    { label: "A cycle (1 → 2 → 3 → 1)", input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]] } },
    { label: "A chain listed backwards", input: { n: 7, edges: [[6, 5], [5, 4], [4, 3], [3, 2], [2, 1], [1, 0]] } },
  ],
  inputHint: "n ; edges where a>b means a comes before b, e.g. 4 ; 0>1, 1>2, 2>3",
  parse: (text) => parseGraph(text, ">", 2, 8),
  format: fmtGraph(">"),
  solve(input) {
    const { n, edges } = input;
    const rec = new Recorder();
    const indeg = Array(n).fill(0);
    for (const [, b] of edges) indeg[b]++;
    const queue: number[] = [];
    for (let i = 0; i < n; i++) if (indeg[i] === 0) queue.push(i);
    let head = 0;
    const taken: number[] = [];
    const usedEdge = new Set<number>();
    const view = (cur: number | null, hotEdge: number | null, final = false) =>
      courseView(
        input,
        (i) => (i === cur ? "active" : taken.includes(i) ? "good" : queue.slice(head).includes(i) ? "write" : final ? "bad" : "idle"),
        (i) => (taken.includes(i) ? undefined : `in ${indeg[i]}`),
        (k) => (k === hotEdge ? "active" : usedEdge.has(k) ? "dim" : final ? "bad" : "idle"),
        [
          { label: "taken", value: `${taken.length} / ${n}`, tone: taken.length === n ? "good" : undefined },
        ],
        { label: "Queue", items: queue.slice(head).map(String) },
        { label: "Order", items: taken.map(String) },
      );
    rec.push(2, `Count each course's prerequisites (its indegree). ${plural(queue.length, "course")} need${queue.length === 1 ? "s" : ""} nothing: queue ${fmtList(queue)}.`, view(null, null));
    while (head < queue.length) {
      const c = queue[head++];
      rec.ops++;
      taken.push(c);
      rec.push(5, `Take course ${c}: all its prerequisites are done.`, view(c, null));
      edges.forEach(([a, b], k) => {
        if (a !== c) return;
        rec.ops++;
        indeg[b]--;
        usedEdge.add(k);
        if (indeg[b] === 0) queue.push(b);
        rec.push(indeg[b] === 0 ? 8 : 7, `Course ${b} needed ${c}: ${indeg[b] === 0 ? `that was its last prerequisite, so it joins the queue` : `it still needs ${plural(indeg[b], "more course")}`}.`, view(c, k));
      });
    }
    const ok = taken.length === n;
    rec.push(9, ok ? `All ${n} courses taken, in the order ${fmtList(taken)}: it's possible.` : `Stuck with ${plural(n - taken.length, "course")} left: each still waits on another, so there's a cycle (in red).`, view(null, null, !ok));
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "dfs",
      label: "DFS cycle check",
      code: [
        "procedure canFinishDfs(n, prerequisites)",
        "  for each course c",
        "    if dfs(c) finds a cycle: return false",
        "  return true",
        "",
        "procedure dfs(c)",
        "  if state[c] == visiting: cycle!  // a back edge",
        "  if state[c] == done: return",
        "  state[c] ← visiting",
        "  for each course d that needs c: dfs(d)",
        "  state[c] ← done",
      ],
      run(input) {
        const { n, edges } = input;
        const rec = new Recorder();
        const state: ("new" | "visiting" | "done")[] = Array(n).fill("new");
        const finished: number[] = [];
        let backEdge: number | null = null;
        const view = (cur: number | null, hotEdge: number | null) =>
          courseView(
            input,
            (i) => (i === cur ? "active" : state[i] === "visiting" ? "compare" : state[i] === "done" ? "good" : "idle"),
            (i) => (state[i] === "new" ? undefined : state[i]),
            (k) => (k === backEdge ? "bad" : k === hotEdge ? "active" : "idle"),
            [{ label: "finished", value: `${finished.length} / ${n}` }],
            undefined,
            { label: "Finished (reversed, this is a valid order)", items: finished.map(String) },
          );
        const dfs = (c: number, via: number | null): boolean => {
          rec.ops++;
          if (state[c] === "visiting") {
            backEdge = via;
            rec.push(6, `Course ${c} is still being explored and we reached it again: a cycle.`, view(c, via));
            return true;
          }
          if (state[c] === "done") {
            rec.push(7, `Course ${c} is already done.`, view(c, via));
            return false;
          }
          state[c] = "visiting";
          rec.push(8, `Visit course ${c}.`, view(c, via));
          for (let k = 0; k < edges.length; k++) if (edges[k][0] === c && dfs(edges[k][1], k)) return true;
          state[c] = "done";
          finished.push(c);
          rec.push(10, `Everything after course ${c} is explored: mark it done.`, view(c, null));
          return false;
        };
        for (let c = 0; c < n; c++) {
          if (state[c] !== "new") continue;
          if (dfs(c, null)) {
            rec.push(2, "Found a cycle: the courses can't all be finished.", view(null, null));
            return { steps: rec.steps };
          }
        }
        rec.push(3, `No cycle. Reversing the finish order gives a valid schedule: ${fmtList([...finished].reverse())}.`, view(null, null));
        return { steps: rec.steps };
      },
    },
    {
      id: "rescan",
      label: "Rescan for a ready course",
      code: [
        "procedure canFinishSlow(n, prerequisites)",
        "  repeat",
        "    for each course c not taken yet",
        "      if every prerequisite of c is taken",
        "        take c",
        "    if nothing was taken this pass: stop",
        "  return every course was taken",
      ],
      run(input) {
        const { n, edges } = input;
        const rec = new Recorder();
        const taken: number[] = [];
        const view = (cur: number | null, ready: boolean | null) =>
          courseView(
            input,
            (i) => (i === cur ? (ready ? "good" : "active") : taken.includes(i) ? "good" : "idle"),
            () => undefined,
            () => "idle",
            [{ label: "taken", value: `${taken.length} / ${n}` }],
            undefined,
            { label: "Order", items: taken.map(String) },
          );
        rec.push(1, "Keep scanning every course for one whose prerequisites are all taken.", view(null, null));
        for (let pass = 1; ; pass++) {
          let progress = false;
          for (let c = 0; c < n; c++) {
            if (taken.includes(c)) continue;
            rec.ops++;
            const needs = edges.filter(([, b]) => b === c);
            rec.ops += needs.length;
            const ready = needs.every(([a]) => taken.includes(a));
            if (ready) {
              taken.push(c);
              progress = true;
            }
            rec.push(ready ? 4 : 3, `Pass ${pass}: course ${c} ${ready ? "is ready: take it" : "still waits on a prerequisite"}.`, view(c, ready));
          }
          if (!progress) break;
        }
        const ok = taken.length === n;
        rec.push(6, ok ? `All courses taken, but it needed pass after pass over the whole list.` : "A full pass took nothing: the rest form a cycle.", view(null, null));
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Taken", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Ready, in the queue", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Being explored (DFS)", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Current course / edge", className: "border border-viz-current bg-viz-current/15" },
    { label: "Stuck in a cycle", className: "border border-red-500 bg-red-500/15" },
  ],
});

/* ---------- Network Delay Time ---------- */

function delayView(input: WeightedInput, dist: number[], tone: (i: number) => Tone, edgeTone: (k: number) => Tone, vars: Var[], list?: GraphView["list"]): GraphView {
  return {
    kind: "graph",
    nodes: dist.map((d, i) => ({ label: String(i), tone: tone(i), badge: d === Infinity ? "∞" : String(d) })),
    edges: input.edges.map(([u, v, w], k) => ({ from: u, to: v, arrow: true, label: String(w), tone: edgeTone(k) })),
    vars,
    list,
  };
}

function delayAnswer(dist: number[]) {
  const worst = Math.max(...dist);
  return worst === Infinity
    ? `Node ${dist.indexOf(Infinity)} can never get the signal: return −1.`
    : `Every node has the signal after ${worst}: the slowest one decides the answer.`;
}

const networkDelay = defineProblem<WeightedInput>({
  slug: "network-delay-time",
  name: "Network Delay Time",
  code: [
    "procedure networkDelayTime(times, n, k)",
    "  dist[k] ← 0; dist[others] ← ∞",
    "  pq ← {k: 0}",
    "  while pq is not empty",
    "    (d, u) ← pq.popMin()",
    "    if u is done: continue",
    "    mark u done",
    "    for each edge u → v taking w",
    "      if d + w < dist[v]",
    "        dist[v] ← d + w; pq.push(v, dist[v])",
    "  return max(dist), or −1 if a node is unreachable",
  ],
  opsLabel: ["edge check", "edge checks"],
  presets: [
    { label: "Six nodes from 0", input: { source: 0, n: 6, edges: [[0, 1, 7], [0, 2, 2], [2, 1, 3], [1, 3, 1], [2, 4, 8], [3, 4, 2], [4, 5, 1], [3, 5, 6]] } },
    { label: "Edges in the worst order", input: { source: 0, n: 6, edges: [[4, 5, 1], [3, 4, 1], [2, 3, 1], [1, 2, 1], [0, 1, 1], [0, 5, 9]] } },
    { label: "An unreachable node", input: { source: 0, n: 4, edges: [[0, 1, 1], [1, 2, 2], [3, 2, 1]] } },
  ],
  inputHint: "source ; edges u>v:time, e.g. 0 ; 0>1:4, 0>2:1, 2>1:2",
  parse(text) {
    const parts = splitTwo(text, "source ; edges, e.g. 0 ; 0>1:4, 0>2:1");
    if (typeof parts === "string") return parts;
    const edges = parseEdgeList(parts[1], ">", true, 7);
    if (typeof edges === "string") return edges;
    if (!edges.length) return "Add at least one edge.";
    const n = Math.max(...edges.flatMap(([u, v]) => [u, v])) + 1;
    const source = Number(parts[0]);
    if (!Number.isInteger(source) || source < 0 || source >= n) return `The source must be a node from 0 to ${n - 1}.`;
    return { source, n, edges: edges as [number, number, number][] };
  },
  format: ({ source, edges }) => `${source} ; ${edges.map(([u, v, w]) => `${u}>${v}:${w}`).join(", ")}`,
  solve(input) {
    const { source, n, edges } = input;
    const rec = new Recorder();
    const dist = Array(n).fill(Infinity);
    const done = Array(n).fill(false);
    const via: (number | null)[] = Array(n).fill(null);
    dist[source] = 0;
    const pq: [number, number][] = [[0, source]];
    const view = (cur: number | null, hot: number | null) =>
      delayView(
        input,
        dist,
        (i) => (i === cur ? "active" : done[i] ? "good" : dist[i] < Infinity ? "write" : "idle"),
        (k) => (k === hot ? "active" : via.includes(k) && done[edges[k][1]] ? "good" : "idle"),
        [{ label: "done", value: `${done.filter(Boolean).length} / ${n}` }],
        { label: "Priority queue (time, node)", items: [...pq].sort((a, b) => a[0] - b[0]).map(([d, u]) => `${d}:${u}`) },
      );
    rec.push(1, `The signal starts at node ${source} at time 0. Every other node starts at ∞.`, view(null, null));
    while (pq.length) {
      pq.sort((a, b) => a[0] - b[0]);
      const [d, u] = pq.shift()!;
      if (done[u]) {
        rec.push(5, `Node ${u} came out again with an older time ${d}: it's already done, skip it.`, view(u, null));
        continue;
      }
      done[u] = true;
      rec.push(6, `Node ${u} has the smallest time, ${d}, so that's final: nothing still queued can reach it sooner.`, view(u, null));
      edges.forEach(([a, v, w], k) => {
        if (a !== u) return;
        rec.ops++;
        const better = d + w < dist[v];
        if (better) {
          dist[v] = d + w;
          via[v] = k;
          pq.push([dist[v], v]);
        }
        rec.push(better ? 9 : 8, better ? `Through ${u}, node ${v} gets the signal at ${d} + ${w} = ${dist[v]}: better.` : `Through ${u}, node ${v} would get it at ${d + w}, no better than ${dist[v]}.`, view(u, k));
      });
    }
    rec.push(10, `${delayAnswer(dist)} Each edge was checked once.`, view(null, null));
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "bellman-ford",
      label: "Bellman-Ford",
      code: [
        "procedure networkDelayBellmanFord(times, n, k)",
        "  dist[k] ← 0; dist[others] ← ∞",
        "  repeat up to n − 1 rounds",
        "    for each edge u → v taking w",
        "      if dist[u] + w < dist[v]",
        "        dist[v] ← dist[u] + w",
        "    if nothing changed this round: stop",
        "  return max(dist), or −1 if a node is unreachable",
      ],
      run(input) {
        const { source, n, edges } = input;
        const rec = new Recorder();
        const dist = Array(n).fill(Infinity);
        dist[source] = 0;
        let round = 0;
        const view = (hot: number | null, improved: boolean) =>
          delayView(
            input,
            dist,
            (i) => (hot !== null && edges[hot][1] === i && improved ? "active" : dist[i] < Infinity ? "write" : "idle"),
            (k) => (k === hot ? (improved ? "good" : "active") : "idle"),
            [{ label: "round", value: String(round) }],
          );
        rec.push(1, `Start at node ${source}. Bellman-Ford relaxes every edge, round after round, until nothing improves.`, view(null, false));
        for (round = 1; round < n; round++) {
          let changed = false;
          edges.forEach(([u, v, w], k) => {
            rec.ops++;
            const better = dist[u] + w < dist[v];
            if (better) {
              dist[v] = dist[u] + w;
              changed = true;
            }
            rec.push(better ? 5 : 4, `Round ${round}: edge ${u} → ${v} ${better ? `improves node ${v} to ${dist[v]}` : dist[u] === Infinity ? `starts at a node with no time yet` : `doesn't help`}.`, view(k, better));
          });
          if (!changed) {
            rec.push(6, `Nothing changed in round ${round}: stop early.`, view(null, false));
            break;
          }
        }
        rec.push(7, `${delayAnswer(dist)} That took ${rec.ops} edge checks.`, view(null, false));
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Done (time is final)", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Has a time, in the queue", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Current node / edge", className: "border border-viz-current bg-viz-current/15" },
    { label: "Number under a node = arrival time", className: "border border-border bg-card" },
  ],
});

/* ---------- Word Ladder ---------- */

type LadderInput = { begin: string; end: string; words: string[] };

const MAX_LADDER_STEPS = 3000;

const oneApart = (a: string, b: string) => {
  let diff = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++diff > 1) return false;
  return diff === 1;
};

function ladderNodes({ begin, words }: LadderInput) {
  return [begin, ...words.filter((w) => w !== begin)];
}

function ladderView(input: LadderInput, tone: (i: number) => Tone, badge: (i: number) => string | undefined, edgeTone: (a: number, b: number) => Tone, vars: Var[], list?: GraphView["list"]): GraphView {
  const nodes = ladderNodes(input);
  const edges: GraphView["edges"] = [];
  for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) if (oneApart(nodes[a], nodes[b])) edges.push({ from: a, to: b, tone: edgeTone(a, b) });
  return { kind: "graph", nodes: nodes.map((w, i) => ({ label: w, tone: tone(i), badge: badge(i) })), edges, vars, list };
}

const wordLadder = defineProblem<LadderInput>({
  slug: "word-ladder",
  name: "Word Ladder",
  code: [
    "procedure ladderLength(begin, end, words)",
    "  queue ← [begin]; seen ← {begin}; length ← 1",
    "  while queue is not empty",
    "    for each word w in this level",
    "      if w == end: return length",
    "      for each unseen word x in words",
    "        if x is one letter away from w",
    "          seen.add(x); queue.push(x)",
    "    length ← length + 1",
    "  return 0  // end can't be reached",
  ],
  opsLabel: ["word comparison", "word comparisons"],
  presets: [
    { label: "hit → cog (LeetCode)", input: { begin: "hit", end: "cog", words: ["hot", "dot", "dog", "lot", "log", "cog"] } },
    { label: "cold → warm", input: { begin: "cold", end: "warm", words: ["cord", "card", "ward", "warm", "word", "worm", "corm", "wold"] } },
    { label: "No ladder (0)", input: { begin: "hit", end: "cog", words: ["hot", "dot", "lot", "cog"] } },
  ],
  inputHint: "begin > end ; words, e.g. hit > cog ; hot, dot, dog, lot, log, cog",
  parse(text) {
    const parts = splitTwo(text, "begin > end ; words");
    if (typeof parts === "string") return parts;
    const ends = parts[0].split(">").map((x) => x.trim().toLowerCase());
    if (ends.length !== 2) return "Start with begin > end, e.g. hit > cog.";
    const [begin, end] = ends;
    const words = [...new Set(parts[1].split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
    if (!/^[a-z]{2,5}$/.test(begin) || [end, ...words].some((w) => w.length !== begin.length || !/^[a-z]+$/.test(w))) return "Use words of 2–5 letters, all the same length.";
    if (begin === end) return "begin and end must differ.";
    if (words.length < 1 || words.filter((w) => w !== begin).length > 9) return "Use 1 to 9 words in the list.";
    return { begin, end, words };
  },
  format: ({ begin, end, words }) => `${begin} > ${end} ; ${words.join(", ")}`,
  solve(input) {
    const { end } = input;
    const nodes = ladderNodes(input);
    const rec = new Recorder();
    const level: (number | null)[] = nodes.map((_, i) => (i === 0 ? 1 : null));
    const parent: (number | null)[] = nodes.map(() => null);
    let queue = [0];
    const expanded = new Set<number>();
    const path = new Set<number>();
    const view = (cur: number | null, hot: number | null) =>
      ladderView(
        input,
        (i) => (path.has(i) ? "good" : i === cur ? "active" : i === hot ? "compare" : expanded.has(i) ? "dim" : level[i] !== null ? "write" : "idle"),
        (i) => (level[i] === null ? undefined : `step ${level[i]}`),
        (a, b) => (path.has(a) && path.has(b) && (parent[a] === b || parent[b] === a) ? "good" : (a === cur && b === hot) || (b === cur && a === hot) ? "active" : "idle"),
        [{ label: "ladder length", value: String(level[cur ?? 0] ?? "–") }],
        { label: "Queue", items: queue.map((i) => nodes[i]) },
      );
    rec.push(1, `Words one letter apart are joined. BFS from "${nodes[0]}" finds the shortest ladder, level by level.`, view(null, null));
    if (!input.words.includes(end)) {
      rec.push(9, `"${end}" isn't in the word list, so no ladder can end there: 0.`, view(null, null));
      return { steps: rec.steps };
    }
    while (queue.length) {
      const next: number[] = [];
      for (const w of queue) {
        expanded.add(w);
        if (nodes[w] === end) {
          for (let i: number | null = w; i !== null; i = parent[i]) path.add(i);
          rec.push(4, `Reached "${end}": the ladder has ${level[w]} words.`, view(w, null));
          return { steps: rec.steps };
        }
        let added = 0;
        for (let x = 0; x < nodes.length; x++) {
          if (level[x] !== null) continue;
          rec.ops++;
          if (!oneApart(nodes[w], nodes[x])) continue;
          level[x] = level[w]! + 1;
          parent[x] = w;
          next.push(x);
          added++;
          rec.push(7, `"${nodes[x]}" is one letter away from "${nodes[w]}": queue it at step ${level[x]}.`, view(w, x));
        }
        if (!added) rec.push(5, `"${nodes[w]}" leads to no new words.`, view(w, null));
      }
      queue = next;
    }
    rec.push(9, `The queue ran out before reaching "${end}": 0.`, view(null, null));
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "bidirectional",
      label: "Bidirectional BFS",
      code: [
        "procedure ladderBidirectional(begin, end, words)",
        "  front ← {begin}; back ← {end}; length ← 1",
        "  while front and back are not empty",
        "    if front is bigger than back: swap them",
        "    next ← {}",
        "    for each word w in front",
        "      for each unseen word x one letter away from w",
        "        if x is in back: return length + 1",
        "        seen.add(x); next.add(x)",
        "    front ← next; length ← length + 1",
        "  return 0",
      ],
      run(input) {
        const { end } = input;
        const nodes = ladderNodes(input);
        const rec = new Recorder();
        const e = nodes.indexOf(end);
        const side: (0 | 1 | null)[] = nodes.map(() => null);
        let met: [number, number] | null = null;
        const view = (cur: number | null, hot: number | null) =>
          ladderView(
            input,
            (i) => (met && met.includes(i) ? "good" : i === cur ? "active" : side[i] === 0 ? "write" : side[i] === 1 ? "compare" : "idle"),
            (i) => (side[i] === 0 ? "from begin" : side[i] === 1 ? "from end" : undefined),
            (a, b) => ((a === cur && b === hot) || (b === cur && a === hot) ? (met ? "good" : "active") : "idle"),
            [],
          );
        if (e < 0) {
          rec.push(10, `"${end}" isn't in the word list: 0.`, view(null, null));
          return { steps: rec.steps };
        }
        let front = [0];
        let back = [e];
        side[0] = 0;
        side[e] = 1;
        let length = 1;
        rec.push(1, "Search from both ends at once and stop when the two searches touch.", view(null, null));
        while (front.length && back.length) {
          if (front.length > back.length) [front, back] = [back, front];
          const s = side[front[0]]!;
          const next: number[] = [];
          for (const w of front) {
            for (let x = 0; x < nodes.length; x++) {
              if (side[x] === s) continue;
              rec.ops++;
              if (!oneApart(nodes[w], nodes[x])) continue;
              if (side[x] !== null) {
                met = [w, x];
                rec.push(7, `"${nodes[x]}" next to "${nodes[w]}" was already reached from the other end: the searches meet. Length ${length + 1}.`, view(w, x));
                return { steps: rec.steps };
              }
              side[x] = s;
              next.push(x);
              rec.push(8, `"${nodes[x]}" is one letter from "${nodes[w]}".`, view(w, x));
            }
          }
          front = next;
          length++;
          rec.push(9, `Next level from the ${s === 0 ? "begin" : "end"} side: ${next.map((i) => nodes[i]).join(", ") || "nothing"}.`, view(null, null));
        }
        rec.push(10, "One side ran out of words: no ladder, 0.", view(null, null));
        return { steps: rec.steps };
      },
    },
    {
      id: "dfs",
      label: "DFS trying every chain",
      code: [
        "procedure ladderDfs(begin, end, words)",
        "  best ← ∞",
        "  explore(begin, 1)",
        "  return best == ∞ ? 0 : best",
        "",
        "procedure explore(w, length)",
        "  if w == end: best ← min(best, length); return",
        "  for each word x not on the current chain",
        "    if x is one letter away from w",
        "      explore(x, length + 1)  // then undo",
      ],
      run(input) {
        const { end } = input;
        const nodes = ladderNodes(input);
        const rec = new Recorder();
        const chain: number[] = [];
        let best = Infinity;
        let stopped = false;
        const view = (cur: number | null, hot: number | null) =>
          ladderView(
            input,
            (i) => (i === cur ? "active" : chain.includes(i) ? "compare" : "idle"),
            () => undefined,
            (a, b) => ((a === cur && b === hot) || (b === cur && a === hot) ? "active" : chain.includes(a) && chain.includes(b) && Math.abs(chain.indexOf(a) - chain.indexOf(b)) === 1 ? "compare" : "idle"),
            [{ label: "best so far", value: best === Infinity ? "–" : String(best), tone: best < Infinity ? "good" : undefined }],
            { label: "Chain", items: chain.map((i) => nodes[i]) },
          );
        const explore = (w: number) => {
          if (stopped) return;
          chain.push(w);
          if (nodes[w] === end) {
            best = Math.min(best, chain.length);
            rec.push(6, `Reached "${end}" with a chain of ${chain.length} words. Keep looking: a shorter one might exist.`, view(w, null));
            chain.pop();
            return;
          }
          for (let x = 0; x < nodes.length && !stopped; x++) {
            if (chain.includes(x)) continue;
            rec.ops++;
            if (rec.steps.length > MAX_LADDER_STEPS) {
              stopped = true;
              return;
            }
            if (!oneApart(nodes[w], nodes[x])) continue;
            rec.push(9, `Extend the chain from "${nodes[w]}" to "${nodes[x]}".`, view(w, x));
            explore(x);
          }
          chain.pop();
        };
        rec.push(2, "Try every chain of one-letter changes and keep the shortest that reaches the end.", view(null, null));
        explore(0);
        rec.push(
          3,
          stopped
            ? `Stopped after ${rec.ops} comparisons: the number of chains explodes.`
            : best === Infinity
              ? "Tried every chain: none reaches the end, so the answer is 0."
              : `Tried every chain: the shortest has ${best} words. BFS found it without finishing chains that were already too long.`,
          view(null, null),
        );
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Queued (from begin)", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Reached from end (bidirectional)", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Expanding now", className: "border border-viz-current bg-viz-current/15" },
    { label: "On the current chain (DFS)", className: "border border-amber-500 bg-amber-400/25" },
    { label: "The ladder", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Number of Connected Components (union-find) ---------- */

function forestView(
  { n, edges }: GraphInput,
  parent: number[],
  size: number[] | null,
  edge: number | null,
  path: number[],
  vars: Var[],
  results?: GraphView["results"],
): GraphView {
  const onPath = new Set(path);
  const viewEdges: GraphView["edges"] = [];
  for (let i = 0; i < n; i++) if (parent[i] !== i) viewEdges.push({ from: i, to: parent[i], arrow: true, tone: onPath.has(i) ? "compare" : "idle" });
  if (edge !== null) viewEdges.push({ from: edges[edge][0], to: edges[edge][1], dashed: true, tone: "active" });
  return {
    kind: "graph",
    nodes: Array.from({ length: n }, (_, i) => ({
      label: String(i),
      tone: onPath.has(i) ? "compare" : parent[i] === i ? "good" : "idle",
      badge: parent[i] === i ? (size ? `root · ${size[i]}` : "root") : undefined,
    })),
    edges: viewEdges,
    vars,
    results,
  };
}

function components(n: number, find: (x: number) => number) {
  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) groups.set(find(i), [...(groups.get(find(i)) ?? []), i]);
  return [...groups.values()].map((g) => `{${g.join(", ")}}`);
}

function unionFindRun(input: GraphInput, smart: boolean) {
  const { n, edges } = input;
  const rec = new Recorder();
  const parent = Array.from({ length: n }, (_, i) => i);
  const size = Array(n).fill(1);
  let count = n;
  const vars = (): Var[] => [{ label: "components", value: String(count), tone: "good" }];
  const find = (x: number) => {
    const path: number[] = [];
    let r = x;
    for (;;) {
      rec.ops++;
      path.push(r);
      if (parent[r] === r) break;
      r = parent[r];
    }
    if (smart) for (const p of path) parent[p] = r;
    return { root: r, path };
  };
  // Same line numbers in both versions of the pseudocode.
  const L = { find: 10, skip: 4, union: 5, done: 7 };
  rec.push(1, `Every node starts as its own component (its own root): ${n} components.`, forestView(input, parent, smart ? size : null, null, [], vars()));
  edges.forEach(([a, b], k) => {
    const fa = find(a);
    rec.push(L.find, `find(${a}) walks ${fa.path.join(" → ")}: its root is ${fa.root}.${smart && fa.path.length > 2 ? " Every node on the way now points straight at the root." : ""}`, forestView(input, parent, smart ? size : null, k, fa.path, vars()));
    const fb = find(b);
    rec.push(L.find, `find(${b}) walks ${fb.path.join(" → ")}: its root is ${fb.root}.${smart && fb.path.length > 2 ? " Path compressed." : ""}`, forestView(input, parent, smart ? size : null, k, fb.path, vars()));
    if (fa.root === fb.root) {
      rec.push(L.skip, `${a} and ${b} already share root ${fa.root}: this edge adds nothing.`, forestView(input, parent, smart ? size : null, k, [], vars()));
      return;
    }
    let child = fa.root;
    let root = fb.root;
    if (smart && size[fa.root] >= size[fb.root]) [child, root] = [fb.root, fa.root];
    parent[child] = root;
    size[root] += size[child];
    count--;
    rec.push(
      L.union,
      smart ? `Hang the smaller tree (root ${child}) under the bigger one (root ${root}). ${count} components.` : `Point root ${child} at root ${root}, without checking which tree is taller. ${count} components.`,
      forestView(input, parent, smart ? size : null, k, [child], vars()),
    );
  });
  const comps = components(n, (x) => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    return r;
  });
  rec.push(L.done, `${plural(count, "component")}, after ${rec.ops} pointer steps in find.`, forestView(input, parent, smart ? size : null, null, [], vars(), { label: "Components", items: comps }));
  return { steps: rec.steps };
}

const connectedComponents = defineProblem<GraphInput>({
  slug: "number-of-connected-components",
  name: "Number of Connected Components",
  code: [
    "procedure countComponents(n, edges)",
    "  parent[i] ← i; size[i] ← 1; count ← n",
    "  for each edge (a, b)",
    "    ra ← find(a); rb ← find(b)",
    "    if ra == rb: continue  // already connected",
    "    hang the smaller tree under the larger",
    "    count ← count − 1",
    "  return count",
    "",
    "procedure find(x)  // with path compression",
    "  if parent[x] ≠ x: parent[x] ← find(parent[x])",
    "  return parent[x]",
  ],
  opsLabel: ["pointer step", "pointer steps"],
  presets: [
    { label: "LeetCode example (2 components)", input: { n: 5, edges: [[0, 1], [1, 2], [3, 4]] } },
    { label: "Star around node 0", input: { n: 8, edges: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7]] } },
    { label: "Two loops and a loner", input: { n: 7, edges: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]] } },
  ],
  inputHint: "n ; undirected edges, e.g. 5 ; 0-1, 1-2, 3-4",
  parse: (text) => parseGraph(text, "-", 1, 10),
  format: fmtGraph("-"),
  solve: (input) => unionFindRun(input, true),
  rivals: [
    {
      id: "naive",
      label: "Union-find without the tricks",
      code: [
        "procedure countComponentsNaive(n, edges)",
        "  parent[i] ← i; count ← n",
        "  for each edge (a, b)",
        "    ra ← find(a); rb ← find(b)",
        "    if ra == rb: continue",
        "    parent[ra] ← rb  // no size check",
        "    count ← count − 1",
        "  return count",
        "",
        "procedure find(x)  // no compression",
        "  while parent[x] ≠ x: x ← parent[x]",
        "  return x",
      ],
      run: (input) => unionFindRun(input, false),
    },
  ],
  legend: [
    { label: "Root of a component", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Walked by find", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Edge being processed (dashed)", className: "border border-viz-current bg-viz-current/15" },
    { label: "Arrow = points to its parent", className: "border border-border bg-card" },
  ],
});

/* ---------- Prim's minimum spanning tree ---------- */

type MstInput = { n: number; edges: [number, number, number][] };

function mstAdj(input: { n: number; edges: [number, number, number][] }): [number, number, number][][] {
  const adj: [number, number, number][][] = Array.from({ length: input.n }, () => []);
  input.edges.forEach(([u, v, w], k) => {
    adj[u].push([v, w, k]);
    adj[v].push([u, w, k]);
  });
  return adj;
}

function mstView(
  input: MstInput,
  tone: (i: number) => Tone,
  edgeTone: (k: number) => Tone,
  vars: Var[],
  list?: GraphView["list"],
  results?: GraphView["results"],
): GraphView {
  return {
    kind: "graph",
    nodes: Array.from({ length: input.n }, (_, i) => ({ label: String(i), tone: tone(i) })),
    edges: input.edges.map(([a, b, w], k) => ({ from: a, to: b, label: String(w), tone: edgeTone(k) })),
    vars,
    list,
    results,
  };
}

const edgeLabel = (input: MstInput, k: number) => {
  const [a, b, w] = input.edges[k];
  return `${a}-${b} (${w})`;
};

/** Nodes 0..n-1, every node reachable from 0. */
function connectedFromZero(n: number, edges: [number, number, number][]) {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const u = stack.pop()!;
    for (const v of adj[u]) {
      if (seen.has(v)) continue;
      seen.add(v);
      stack.push(v);
    }
  }
  return seen.size === n;
}

function parseMst(text: string): MstInput | string {
  const parts = splitTwo(text, "n ; undirected edges, e.g. 3 ; 0-1:5, 0-2:1, 1-2:3");
  if (typeof parts === "string") return parts;
  const n = Number(parts[0]);
  if (!Number.isInteger(n) || n < 2 || n > 8) return "n must be a whole number from 2 to 8.";
  const raw = parseEdgeList(parts[1], "-", true, n - 1);
  if (typeof raw === "string") return raw;
  const weightOf = new Map<string, number>();
  const edges: [number, number, number][] = [];
  for (const [a, b, w] of raw) {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    const prev = weightOf.get(key);
    if (prev !== undefined && prev !== w) return `Edge ${key} is listed with two different weights.`;
    if (prev !== undefined) continue;
    weightOf.set(key, w);
    edges.push([Math.min(a, b), Math.max(a, b), w]);
  }
  if (edges.length < n - 1) return `A connected graph on ${n} nodes needs at least ${n - 1} edges.`;
  if (!connectedFromZero(n, edges)) return "These nodes aren't all connected, so there is no spanning tree.";
  return { n, edges };
}

const fmtMst = ({ n, edges }: MstInput) => `${n} ; ${edges.map(([a, b, w]) => `${a}-${b}:${w}`).join(", ")}`;

const mstPresets: { label: string; input: MstInput }[] = [
  { label: "Three nodes, total 4", input: { n: 3, edges: [[0, 1, 5], [0, 2, 1], [1, 2, 3]] } },
  { label: "One edge, total 5", input: { n: 2, edges: [[0, 1, 5]] } },
  {
    label: "Five nodes, two ways to grow",
    input: {
      n: 5,
      edges: [
        [0, 1, 6],
        [0, 2, 1],
        [1, 2, 2],
        [1, 3, 4],
        [2, 3, 5],
        [2, 4, 7],
        [3, 4, 3],
      ],
    },
  },
];

const primCode = [
  "procedure primMST(adj)",
  "  visited[all] ← false",
  "  pq ← [(0, 0)]; mstWeight ← 0   // (weight, node); the start is free",
  "  while pq is not empty",
  "    (weight, node) ← pq.popMin()",
  "    if visited[node]: continue   // a cheaper edge already took it",
  "    visited[node] ← true",
  "    mstWeight ← mstWeight + weight",
  "    for each edge from node to neighbour of weight w",
  "      if neighbour is not visited: pq.push((w, neighbour))",
  "  return mstWeight",
];

const kruskalCode = [
  "procedure kruskalMST(n, edges)",
  "  sort edges by weight",
  "  parent[i] ← i; mstWeight ← 0",
  "  for each edge (u, v) of weight w, cheapest first",
  "    if find(u) == find(v): continue  // already connected",
  "    parent[find(u)] ← find(v)",
  "    mstWeight ← mstWeight + w",
  "  return mstWeight",
];

const mstLegend = [
  { label: "In the tree", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Waiting in the queue (Prim's)", className: "border border-sky-500 bg-sky-500/20" },
  { label: "Taken this step", className: "border border-viz-current bg-viz-current/15" },
  { label: "Skipped: already in, or a cycle", className: "border border-amber-500 bg-amber-400/25" },
];

function primRun(input: MstInput) {
  const { n } = input;
  const rec = new Recorder();
  const adj = mstAdj(input);
  const visited = Array(n).fill(false);
  const pq: [number, number, number][] = [[0, 0, -1]];
  let mstWeight = 0;
  const inTree: number[] = [];
  const queueItems = () => [...pq].sort((a, b) => a[0] - b[0]).map(([w, node]) => `${w}:${node}`);
  const view = (cur: number | null, hot: number | null, hotTone: Tone, skipped = false) =>
    mstView(
      input,
      (i) => (i === cur ? (skipped ? "compare" : "active") : visited[i] ? "good" : pq.some(([, node]) => node === i) ? "write" : "idle"),
      (k) => (k === hot ? hotTone : inTree.includes(k) ? "good" : "idle"),
      [
        { label: "total", value: String(mstWeight), tone: inTree.length === n - 1 ? "good" : undefined },
        { label: "in tree", value: `${visited.filter(Boolean).length} / ${n}` },
      ],
      { label: "Priority queue (weight, node)", items: queueItems() },
      inTree.length ? { label: "MST edges", items: inTree.map((k) => edgeLabel(input, k)) } : undefined,
    );

  rec.push(2, "Start at node 0. The queue holds 0:0, because reaching the start costs nothing, and the total is 0.", view(null, null, "idle"));
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [weight, node, parent] = pq.shift()!;
    if (visited[node]) {
      rec.push(5, `Node ${node} comes out again at weight ${weight}, but it's already in the tree. A cheaper edge reached it first, so this entry is thrown away.`, view(node, null, "idle", true));
      continue;
    }
    visited[node] = true;
    mstWeight += weight;
    const via = parent === -1 ? -1 : adj[parent].find(([to]) => to === node)?.[2] ?? -1;
    if (via !== -1) inTree.push(via);
    rec.push(
      7,
      parent === -1
        ? "Take node 0 into the tree. Nothing leads into the start, so the total stays 0."
        : `Take node ${node} along ${parent}-${node} of weight ${weight}. The total is now ${mstWeight}.`,
      view(node, via === -1 ? null : via, "active"),
    );
    for (const [neighbor, w, k] of adj[node]) {
      rec.ops++;
      if (!visited[neighbor]) {
        pq.push([w, neighbor, node]);
        rec.push(9, `Node ${neighbor} is still outside the tree. ${node}-${neighbor} of weight ${w} joins the queue.`, view(node, k, "active"));
      } else {
        rec.push(9, `Node ${neighbor} is already in the tree, so ${node}-${neighbor} of weight ${w} would close a cycle. Leave it out.`, view(node, k, "compare"));
      }
    }
  }
  rec.push(10, `All ${n} nodes are connected, with no cycle. The total weight is ${mstWeight}.`, view(null, null, "idle"));
  return { steps: rec.steps };
}

function kruskalRun(input: MstInput) {
  const { n, edges } = input;
  const rec = new Recorder();
  const order = edges.map((_, i) => i).sort((i, j) => edges[i][2] - edges[j][2] || i - j);
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number) => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    return r;
  };
  let mstWeight = 0;
  const inTree: number[] = [];
  const groups = () => {
    const byRoot = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      const r = find(i);
      byRoot.set(r, [...(byRoot.get(r) ?? []), i]);
    }
    return [...byRoot.values()];
  };
  const view = (hot: number | null, hotTone: Tone, ends: number[]) => {
    const parts = groups();
    const size = new Map(parts.map((g) => [find(g[0]), g.length]));
    return mstView(
      input,
      (i) => (ends.includes(i) ? (hotTone === "compare" ? "compare" : "active") : (size.get(find(i)) ?? 1) > 1 ? "good" : "idle"),
      (k) => (k === hot ? hotTone : inTree.includes(k) ? "good" : "idle"),
      [{ label: "total", value: String(mstWeight), tone: inTree.length === n - 1 ? "good" : undefined }],
      { label: "Components", items: parts.map((g) => `{${g.join(", ")}}`) },
      inTree.length ? { label: "MST edges", items: inTree.map((k) => edgeLabel(input, k)) } : undefined,
    );
  };

  rec.push(1, `Sort the edges cheapest first: ${order.map((k) => edgeLabel(input, k)).join(", ")}. Each node starts as its own component.`, view(null, "idle", []));
  for (const k of order) {
    rec.ops++;
    const [u, v, w] = edges[k];
    const ru = find(u);
    const rv = find(v);
    if (ru === rv) {
      rec.push(4, `${u} and ${v} are already in the same component, so ${u}-${v} of weight ${w} would close a cycle. Leave it out. The total stays ${mstWeight}.`, view(k, "compare", [u, v]));
      continue;
    }
    parent[ru] = rv;
    mstWeight += w;
    inTree.push(k);
    rec.push(6, `${u}-${v} of weight ${w} joins two separate pieces. The total is now ${mstWeight}.`, view(k, "active", [u, v]));
  }
  rec.push(7, `One component covers every node, and nothing was added that could have been skipped for something cheaper. The total weight is ${mstWeight}.`, view(null, "idle", []));
  return { steps: rec.steps };
}

const mstShared = {
  opsLabel: ["edge check", "edge checks"] as [string, string],
  raceHint: "Each tick is one edge check for both. Prim's can queue the same node twice; Kruskal's looks at each edge once, after sorting.",
  presets: mstPresets,
  inputHint: "n ; undirected edges, e.g. 3 ; 0-1:5, 0-2:1, 1-2:3",
  parse: parseMst,
  format: fmtMst,
  legend: mstLegend,
};

const prims = defineProblem<MstInput>({
  ...mstShared,
  slug: "prims",
  name: "Prim's Algorithm",
  code: primCode,
  solve: primRun,
  rivals: [{ id: "kruskals", label: "Kruskal's algorithm", code: kruskalCode, run: kruskalRun }],
});

const kruskals = defineProblem<MstInput>({
  ...mstShared,
  slug: "kruskals",
  name: "Kruskal's Algorithm",
  code: kruskalCode,
  solve: kruskalRun,
  rivals: [{ id: "prims", label: "Prim's algorithm", code: primCode, run: primRun }],
});

/* ---------- Minimum weight cycle ---------- */

const CYCLE_BRUTE_LIMIT = 4000;

type CycleInput = MstInput;

function cycleView(
  input: CycleInput,
  tone: (i: number) => Tone,
  edgeTone: (k: number) => Tone,
  extra: { badge?: (i: number) => string | undefined; dashed?: number | null; vars: Var[]; list?: GraphView["list"] },
): GraphView {
  return {
    kind: "graph",
    nodes: Array.from({ length: input.n }, (_, i) => ({ label: String(i), tone: tone(i), badge: extra.badge?.(i) })),
    edges: input.edges.map(([a, b, w], k) => ({
      from: a,
      to: b,
      label: String(w),
      tone: edgeTone(k),
      dashed: extra.dashed === k,
    })),
    vars: extra.vars,
    list: extra.list,
  };
}

function hasCycle(n: number, edges: [number, number, number][]) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : find(parent[x]));
  for (const [a, b] of edges) {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return true;
    parent[ra] = rb;
  }
  return false;
}

function parseCycle(text: string): CycleInput | string {
  const parts = splitTwo(text, "n ; undirected edges, e.g. 5 ; 0-1:2, 0-4:3, 1-4:1");
  if (typeof parts === "string") return parts;
  const n = Number(parts[0]);
  if (!Number.isInteger(n) || n < 3 || n > 8) return "n must be a whole number from 3 to 8.";
  const raw = parseEdgeList(parts[1], "-", true, n - 1, 0);
  if (typeof raw === "string") return raw;
  const seen = new Set<string>();
  const edges: [number, number, number][] = [];
  for (const [a, b, w] of raw) {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (seen.has(key)) return `Edge ${key} is listed twice.`;
    seen.add(key);
    edges.push([Math.min(a, b), Math.max(a, b), w]);
  }
  if (edges.length < 3) return "A cycle needs at least 3 edges.";
  if (!hasCycle(n, edges)) return "These edges don't close a cycle, so there is no weight to find.";
  return { n, edges };
}

/** Nodes and weights of the simple cycle formed by `path` (u … v) plus the hidden edge. */
function cycleFromPath(edges: [number, number, number][], adj: [number, number, number][][], path: number[], closeEdge: number) {
  const edgeIds: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const found = adj[path[i]].find(([to]) => to === path[i + 1]);
    if (!found) return null;
    edgeIds.push(found[2]);
  }
  edgeIds.push(closeEdge);
  const weights = edgeIds.map((k) => edges[k][2]);
  const sum = weights.reduce((s, w) => s + w, 0);
  const route = `${[...path, path[0]].join(" → ")}`;
  return { edgeIds, sum, route, text: `${route} weighs ${weights.join(" + ")} = ${sum}` };
}

function cycleFromParents(edges: [number, number, number][], parent: number[], parentEdge: number[], u: number, v: number, closeEdge: number, adj: [number, number, number][][]) {
  const back: number[] = [];
  let x = v;
  const guard = new Set<number>();
  while (x !== u) {
    if (parent[x] < 0 || guard.has(x)) return null;
    guard.add(x);
    back.push(x);
    x = parent[x];
  }
  back.reverse();
  return cycleFromPath(edges, adj, [u, ...back], closeEdge);
}

const cycleCode = [
  "procedure minWeightCycle(n, edges)",
  "  best ← ∞",
  "  for each edge (u, v) of weight w",
  "    hide (u, v)",
  "    dist[u] ← 0; dist[others] ← ∞; pq ← {u: 0}",
  "    while pq is not empty and v is not done",
  "      (d, x) ← pq.popMin()",
  "      if x is done: continue",
  "      mark x done",
  "      if x == v: stop   // dist[v] is final",
  "      for each edge x — y of weight wy, except the hidden one",
  "        if d + wy < dist[y]",
  "          dist[y] ← d + wy; pq.push(y, dist[y])",
  "    if v was reached: best ← min(best, dist[v] + w)",
  "  return best",
];

const pathCode = [
  "procedure everySimplePath(n, edges)",
  "  best ← ∞",
  "  for each edge (u, v) of weight w",
  "    hide (u, v)",
  "    search(u, 0)",
  "  return best",
  "",
  "procedure search(x, soFar)",
  "  if x == v",
  "    best ← min(best, soFar + w)",
  "    return",
  "  for each edge x — y of weight wy",
  "    if y is on the path, or the edge is hidden: skip",
  "    search(y, soFar + wy)",
];

const cycleLegend = [
  { label: "Settled, or on the lightest cycle", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Reached, still in the queue", className: "border border-sky-500 bg-sky-500/20" },
  { label: "Current node or edge", className: "border border-viz-current bg-viz-current/15" },
  { label: "Hidden edge (dashed), or a cycle that doesn't win", className: "border border-amber-500 bg-amber-400/25" },
];

const cyclePresets: { label: string; input: CycleInput }[] = [
  {
    label: "0 → 1 → 4 → 0 weighs 6",
    input: {
      n: 5,
      edges: [
        [0, 1, 2],
        [0, 4, 3],
        [1, 2, 2],
        [1, 3, 1],
        [1, 4, 1],
        [2, 3, 4],
      ],
    },
  },
  {
    label: "1 → 3 → 4 → 1 weighs 5",
    input: {
      n: 5,
      edges: [
        [0, 1, 3],
        [0, 4, 1],
        [1, 2, 2],
        [1, 3, 1],
        [1, 4, 2],
        [2, 3, 3],
        [3, 4, 2],
      ],
    },
  },
  {
    label: "Triangle of 3, plus a bridge",
    input: { n: 4, edges: [[0, 1, 1], [1, 2, 1], [0, 2, 1], [2, 3, 5]] },
  },
  {
    label: "Every pair linked, cycle weighs 3",
    input: {
      n: 5,
      edges: [
        [0, 1, 1],
        [0, 2, 1],
        [0, 3, 1],
        [0, 4, 1],
        [1, 2, 1],
        [1, 3, 1],
        [1, 4, 1],
        [2, 3, 1],
        [2, 4, 1],
        [3, 4, 1],
      ],
    },
  },
];

/** Neighbour inspections of the every-simple-path search, capped so a dense graph can't hang the page. */
function countPathChecks(input: CycleInput) {
  const adj = mstAdj(input);
  let checks = 0;
  for (let k = 0; k < input.edges.length; k++) {
    const [u, v] = input.edges[k];
    const path = new Set([u]);
    const dfs = (x: number) => {
      if (x === v || checks > CYCLE_BRUTE_LIMIT) return;
      for (const [y, , ek] of adj[x]) {
        checks++;
        if (checks > CYCLE_BRUTE_LIMIT) return;
        if (ek === k || path.has(y)) continue;
        path.add(y);
        dfs(y);
        path.delete(y);
      }
    };
    dfs(u);
    if (checks > CYCLE_BRUTE_LIMIT) break;
  }
  return checks;
}

function cycleRun(input: CycleInput) {
  const { n, edges } = input;
  const rec = new Recorder();
  const adj = mstAdj(input);
  let best = Infinity;
  let bestEdges: number[] = [];
  let bestRoute = "–";
  let hidden: number | null = null;
  let current: number | null = null;
  let hot: number | null = null;
  let scoring: number[] | null = null;
  let scoringWon = false;
  const dist = Array(n).fill(Infinity);
  const done = Array(n).fill(false);
  const parent = Array(n).fill(-1);
  const parentEdge = Array(n).fill(-1);
  let pq: [number, number][] = [];
  let showDist = false;

  const vars = (edge: string): Var[] => [
    { label: "best", value: best === Infinity ? "–" : String(best), tone: best < Infinity ? "good" : undefined },
    { label: "edge", value: edge },
    { label: "cycle", value: bestRoute },
  ];
  const onCycle = (ids: number[], i: number) => ids.some((k) => edges[k][0] === i || edges[k][1] === i);
  const view = (edge: string) =>
    cycleView(
      input,
      (i) => {
        if (i === current) return "active";
        if (scoring) return onCycle(scoring, i) ? (scoringWon ? "good" : "compare") : bestEdges.length && onCycle(bestEdges, i) ? "good" : "idle";
        if (done[i]) return "good";
        if (showDist && dist[i] < Infinity) return "write";
        if (bestEdges.length && onCycle(bestEdges, i)) return "good";
        return "idle";
      },
      (k) => {
        if (k === hot) return "active";
        if (scoring?.includes(k)) return scoringWon ? "good" : "compare";
        if (k === hidden && !scoring) return "compare";
        if (bestEdges.includes(k)) return "good";
        return "idle";
      },
      {
        badge: (i) => (showDist && dist[i] < Infinity ? String(dist[i]) : undefined),
        dashed: scoring ? null : hidden,
        vars: vars(edge),
        list: showDist ? { label: "Priority queue (distance, node)", items: [...pq].sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([d, node]) => `${d}:${node}`) } : undefined,
      },
    );

  const resetSearch = () => {
    dist.fill(Infinity);
    done.fill(false);
    parent.fill(-1);
    parentEdge.fill(-1);
    pq = [];
    current = null;
    hot = null;
    scoring = null;
    showDist = false;
  };

  rec.push(1, `A cycle is one edge plus another path between its ends. Hide each of the ${plural(edges.length, "edge")} in turn, and add its weight to the cheapest path that avoids it.`, view("–"));

  for (let k = 0; k < edges.length; k++) {
    const [u, v, w] = edges[k];
    const edge = `${u}-${v} (${w})`;
    resetSearch();
    hidden = k;
    showDist = true;
    dist[u] = 0;
    pq = [[0, u]];
    rec.push(3, `Hide ${u}-${v}, weight ${w}. Search for another route from ${u} to ${v}. Node ${u} starts at distance 0.`, view(edge));

    let reached = false;
    while (pq.length) {
      pq.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const [d, x] = pq.shift()!;
      if (done[x]) {
        current = x;
        hot = null;
        rec.push(7, `Node ${x} comes out again at distance ${d}. A cheaper entry already settled it, so skip this one.`, view(edge));
        continue;
      }
      done[x] = true;
      current = x;
      hot = null;
      if (x === v) {
        reached = true;
        rec.push(9, `Node ${v} comes out at distance ${d}. That is the cheapest route from ${u} that avoids ${u}-${v}.`, view(edge));
        break;
      }
      rec.push(8, x === u ? `Settle the start, node ${u}. Check the edges that leave it.` : `Settle node ${x} at distance ${d}. Check the edges that leave it.`, view(edge));
      for (const [y, wy, ek] of adj[x]) {
        rec.ops++;
        hot = ek;
        if (ek === k) {
          rec.push(10, `${x}-${y} is the hidden edge. Leave it out of this search.`, view(edge));
          continue;
        }
        if (done[y]) {
          rec.push(10, `Node ${y} is already settled, so ${x}-${y} of weight ${wy} can't improve it.`, view(edge));
          continue;
        }
        if (d + wy < dist[y]) {
          dist[y] = d + wy;
          parent[y] = x;
          parentEdge[y] = ek;
          pq.push([dist[y], y]);
          rec.push(12, `${x}-${y} of weight ${wy} reaches ${y} at ${d} + ${wy} = ${dist[y]}.`, view(edge));
        } else {
          rec.push(11, `${x}-${y} of weight ${wy} would reach ${y} at ${d + wy}, no better than ${dist[y]}.`, view(edge));
        }
      }
    }

    showDist = false;
    current = null;
    hot = null;
    if (!reached) {
      rec.push(13, `No path from ${u} to ${v} survives hiding ${u}-${v}, so that edge sits on no cycle. The best stays ${best === Infinity ? "unset" : best}.`, view("–"));
      hidden = null;
      continue;
    }
    const found = cycleFromParents(edges, parent, parentEdge, u, v, k, adj);
    hidden = null;
    if (!found) {
      rec.push(13, `Node ${v} was reached, but the path back to ${u} could not be read off. The best stays ${best === Infinity ? "unset" : best}.`, view("–"));
      continue;
    }
    scoring = found.edgeIds;
    scoringWon = found.sum < best;
    if (scoringWon) {
      best = found.sum;
      bestEdges = found.edgeIds;
      bestRoute = found.route;
      rec.push(13, `${found.text}. That's the lightest cycle so far.`, view("–"));
    } else {
      rec.push(13, `${found.text}. The lightest so far is still ${best}, ${bestRoute}.`, view("–"));
    }
  }

  hidden = null;
  scoring = null;
  current = null;
  hot = null;
  rec.push(14, `Every edge has been tried. The lightest cycle weighs ${best}: ${bestRoute}.`, view("done"));
  return { steps: rec.steps };
}

function pathRun(input: CycleInput) {
  const { edges } = input;
  const rec = new Recorder();
  const adj = mstAdj(input);
  let best = Infinity;
  let bestEdges: number[] = [];
  let bestRoute = "–";
  let hidden: number | null = null;
  let hot: number | null = null;
  let scoring: number[] | null = null;
  let scoringWon = false;
  let path: number[] = [];
  let stopped = false;

  const onCycle = (ids: number[], i: number) => ids.some((k) => edges[k][0] === i || edges[k][1] === i);
  const view = (edge: string) =>
    cycleView(
      input,
      (i) => {
        if (path.at(-1) === i) return "active";
        if (scoring) return onCycle(scoring, i) ? (scoringWon ? "good" : "compare") : bestEdges.length && onCycle(bestEdges, i) ? "good" : "idle";
        if (path.includes(i)) return "write";
        if (bestEdges.length && onCycle(bestEdges, i)) return "good";
        return "idle";
      },
      (k) => {
        if (k === hot) return "active";
        if (scoring?.includes(k)) return scoringWon ? "good" : "compare";
        if (k === hidden && !scoring) return "compare";
        if (bestEdges.includes(k)) return "good";
        const at = path.indexOf(edges[k][0]);
        const bt = path.indexOf(edges[k][1]);
        if (at >= 0 && bt >= 0 && Math.abs(at - bt) === 1) return "write";
        return "idle";
      },
      {
        dashed: scoring ? null : hidden,
        vars: [
          { label: "best", value: best === Infinity ? "–" : String(best), tone: best < Infinity ? "good" : undefined },
          { label: "edge", value: edge },
          { label: "cycle", value: bestRoute },
        ],
        list: { label: "Path", items: path.map(String) },
      },
    );

  rec.push(1, "Same question for each edge: hide it, then walk every simple path between its ends and keep the lightest one that gets there.", view("–"));

  for (let k = 0; k < edges.length && !stopped; k++) {
    const [u, v, w] = edges[k];
    const edge = `${u}-${v} (${w})`;
    hidden = k;
    scoring = null;
    hot = null;
    path = [u];
    rec.push(3, `Hide ${u}-${v}, weight ${w}. Walk every simple path from ${u} to ${v}.`, view(edge));

    const search = (x: number, soFar: number) => {
      if (stopped) return;
      if (x === v) {
        const found = cycleFromPath(edges, adj, path, k);
        if (!found) return;
        scoring = found.edgeIds;
        scoringWon = found.sum < best;
        hot = null;
        if (scoringWon) {
          best = found.sum;
          bestEdges = found.edgeIds;
          bestRoute = found.route;
          rec.push(9, `${found.text}. That's the lightest cycle so far.`, view(edge));
        } else {
          rec.push(9, `${found.text}. The lightest so far is still ${best}, ${bestRoute}.`, view(edge));
        }
        scoring = null;
        return;
      }
      for (const [y, wy, ek] of adj[x]) {
        if (stopped) return;
        rec.ops++;
        hot = ek;
        if (rec.ops > CYCLE_BRUTE_LIMIT) {
          stopped = true;
          rec.push(11, "Too many paths to keep drawing. The lightest cycle found before stopping is kept.", view(edge));
          return;
        }
        if (ek === k || path.includes(y)) {
          rec.push(12, ek === k ? `${x}-${y} is the hidden edge. Skip it.` : `${y} is already on this path. Skip it.`, view(edge));
          continue;
        }
        path.push(y);
        rec.push(13, `Walk ${x}-${y} of weight ${wy}. The path from ${u} now weighs ${soFar + wy}.`, view(edge));
        search(y, soFar + wy);
        path.pop();
      }
    };
    search(u, 0);
  }

  hidden = null;
  scoring = null;
  hot = null;
  path = [];
  rec.push(5, stopped ? `Stopped early. The lightest cycle found weighs ${best === Infinity ? "nothing yet" : best}${bestRoute === "–" ? "" : `: ${bestRoute}`}.` : `Every simple path has been walked. The lightest cycle weighs ${best}: ${bestRoute}.`, view("done"));
  return { steps: rec.steps };
}

const minimumWeightCycle = defineProblem<CycleInput>({
  slug: "minimum-weight-cycle",
  name: "Minimum Weight Cycle",
  code: cycleCode,
  opsLabel: ["neighbour check", "neighbour checks"],
  raceHint: "Each tick is one neighbour check. Dijkstra stops at the far end of the hidden edge. The other search follows every simple path.",
  presets: cyclePresets,
  inputHint: "n ; undirected edges, e.g. 5 ; 0-1:2, 0-4:3, 1-4:1",
  parse: parseCycle,
  format: fmtMst,
  solve: cycleRun,
  rivals: [
    {
      id: "paths",
      label: "Every simple path",
      code: pathCode,
      unavailable: (input) => {
        const checks = countPathChecks(input);
        return checks > CYCLE_BRUTE_LIMIT
          ? `Trying every simple path checks more than ${CYCLE_BRUTE_LIMIT.toLocaleString("en-US")} neighbours, which is too many to animate. Dijkstra still runs.`
          : null;
      },
      run: pathRun,
    },
  ],
  legend: cycleLegend,
});

export const graphProblems: Record<string, AnyProblem> = Object.fromEntries(
  [courseSchedule, networkDelay, minimumWeightCycle, wordLadder, connectedComponents, prims, kruskals].map((p) => [p.slug, p]),
);
