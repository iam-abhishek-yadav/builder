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

/* ---------- Cheapest Flights Within K Stops ---------- */

type FlightInput = { source: number; target: number; k: number; n: number; edges: [number, number, number][] };

const FLIGHT_DFS_LIMIT = 3000;

function flightView(input: FlightInput, cost: number[], tone: (i: number) => Tone, edgeTone: (k: number) => Tone, vars: Var[], list?: GraphView["list"]): GraphView {
  return {
    kind: "graph",
    nodes: cost.map((c, i) => ({ label: i === input.source ? `${i} src` : i === input.target ? `${i} dst` : String(i), tone: tone(i), badge: c === Infinity ? "∞" : String(c) })),
    edges: input.edges.map(([u, v, w], k) => ({ from: u, to: v, arrow: true, label: String(w), tone: edgeTone(k) })),
    vars,
    list,
  };
}

function countFlightCalls({ source, target, k, n, edges }: FlightInput) {
  const out: [number, number][][] = Array.from({ length: n }, () => []);
  for (const [u, v, w] of edges) out[u].push([v, w]);
  let calls = 0;
  const dfs = (u: number, used: number) => {
    if (calls > FLIGHT_DFS_LIMIT) return;
    if (u === target || used === k + 1) return;
    for (const [v] of out[u]) {
      calls++;
      dfs(v, used + 1);
    }
  };
  dfs(source, 0);
  return calls;
}

const cheapestFlights = defineProblem<FlightInput>({
  slug: "cheapest-flights-within-k-stops",
  name: "Cheapest Flights Within K Stops",
  code: [
    "procedure findCheapestPrice(n, flights, src, dst, k)",
    "  cost[src] ← 0; cost[others] ← ∞",
    "  repeat k + 1 times  // round r allows r flights",
    "    prev ← copy of cost",
    "    for each flight u → v costing w",
    "      if prev[u] + w < cost[v]",
    "        cost[v] ← prev[u] + w",
    "    if nothing changed: stop early",
    "  return cost[dst], or −1 if it's ∞",
  ],
  opsLabel: ["flight check", "flight checks"],
  presets: [
    { label: "LeetCode example, k = 1", input: { source: 0, target: 3, k: 1, n: 4, edges: [[0, 1, 1], [1, 2, 1], [2, 0, 1], [1, 3, 6], [2, 3, 2]] } },
    { label: "The cheap route has too many stops", input: { source: 0, target: 4, k: 2, n: 5, edges: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [0, 4, 9], [1, 4, 7]] } },
    {
      label: "Many routes, k = 5 (trying them all is slow)",
      input: { source: 0, target: 5, k: 5, n: 6, edges: [[0, 1, 2], [0, 2, 4], [1, 2, 1], [2, 1, 1], [1, 3, 5], [2, 3, 2], [3, 1, 1], [2, 4, 6], [3, 4, 1], [4, 2, 2], [3, 5, 7], [4, 5, 2]] },
    },
    { label: "No route within k stops", input: { source: 0, target: 3, k: 1, n: 4, edges: [[0, 1, 1], [1, 2, 1], [2, 3, 1]] } },
  ],
  inputHint: "src dst k ; flights u>v:price, e.g. 0 3 1 ; 0>1:1, 1>2:1, 1>3:6, 2>3:2",
  parse(text) {
    const parts = splitTwo(text, "src dst k ; flights, e.g. 0 3 1 ; 0>1:1, 1>3:6");
    if (typeof parts === "string") return parts;
    const head = parts[0].split(/[\s,]+/).filter(Boolean).map(Number);
    if (head.length !== 3 || head.some((x) => !Number.isInteger(x) || x < 0)) return "Start with three whole numbers: src dst k.";
    const edges = parseEdgeList(parts[1], ">", true, 7);
    if (typeof edges === "string") return edges;
    if (!edges.length) return "Add at least one flight.";
    const [source, target, k] = head;
    const n = Math.max(source, target, ...edges.flatMap(([u, v]) => [u, v])) + 1;
    if (n > 8) return "Cities are numbered 0 to 7.";
    if (source === target) return "src and dst must be different cities.";
    if (k > 6) return "k must be from 0 to 6.";
    return { source, target, k, n, edges: edges as [number, number, number][] };
  },
  format: ({ source, target, k, edges }) => `${source} ${target} ${k} ; ${edges.map(([u, v, w]) => `${u}>${v}:${w}`).join(", ")}`,
  solve(input) {
    const { source, target, k, n, edges } = input;
    const rec = new Recorder();
    let cost = Array(n).fill(Infinity);
    cost[source] = 0;
    let prev = [...cost];
    let round = 0;
    const view = (hot: number | null, improved: boolean, final = false) =>
      flightView(
        input,
        cost,
        (i) => (hot !== null && edges[hot][1] === i && improved ? "active" : final && i === target ? (cost[i] < Infinity ? "good" : "bad") : cost[i] < Infinity ? "write" : "idle"),
        (e) => (e === hot ? (improved ? "good" : "active") : "idle"),
        [
          { label: "round", value: `${round} / ${k + 1}` },
          { label: `cost[${target}]`, value: cost[target] === Infinity ? "∞" : String(cost[target]), tone: cost[target] < Infinity ? "good" : undefined },
        ],
        { label: "prev (costs at the start of this round)", items: prev.map((c, i) => `${i}:${c === Infinity ? "∞" : c}`) },
      );
    rec.push(1, `Start at city ${source} for free. With at most ${plural(k, "stop")} we can take at most ${plural(k + 1, "flight")}, so run ${plural(k + 1, "round")}.`, view(null, false));
    for (round = 1; round <= k + 1; round++) {
      prev = [...cost];
      rec.push(3, `Round ${round}: freeze the costs from before the round. Reading only prev means each round adds at most one more flight.`, view(null, false));
      let changed = false;
      edges.forEach(([u, v, w], e) => {
        rec.ops++;
        const better = prev[u] + w < cost[v];
        if (better) {
          cost = [...cost];
          cost[v] = prev[u] + w;
          changed = true;
        }
        rec.push(
          better ? 6 : 5,
          prev[u] === Infinity
            ? `Flight ${u} → ${v}: city ${u} wasn't reachable before this round, so skip.`
            : better
              ? `Flight ${u} → ${v}: ${prev[u]} + ${w} = ${cost[v]} beats the old cost. City ${v} is now reachable for ${cost[v]}.`
              : `Flight ${u} → ${v}: ${prev[u]} + ${w} = ${prev[u] + w}, no cheaper than ${cost[v]}.`,
          view(e, better),
        );
      });
      if (!changed) {
        rec.push(7, `Nothing got cheaper in round ${round}, and more rounds can't help: stop.`, view(null, false));
        break;
      }
    }
    round = Math.min(round, k + 1);
    const ans = cost[target];
    rec.push(
      8,
      ans === Infinity ? `City ${target} can't be reached with at most ${plural(k, "stop")}: return −1.` : `The cheapest trip to city ${target} with at most ${plural(k, "stop")} costs ${ans}. Each round checked every flight once: O(k · E).`,
      view(null, false, true),
    );
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "dfs",
      label: "Try every route",
      code: [
        "procedure cheapestAll(u, flightsTaken, spent)",
        "  if u == dst: best ← min(best, spent); return",
        "  if flightsTaken == k + 1: return  // out of stops",
        "  for each flight u → v costing w",
        "    cheapestAll(v, flightsTaken + 1, spent + w)",
      ],
      unavailable: (input) =>
        countFlightCalls(input) > FLIGHT_DFS_LIMIT ? `Trying every route takes more than ${FLIGHT_DFS_LIMIT.toLocaleString("en-US")} flight checks here, too many to animate.` : null,
      run(input) {
        const { source, target, k, n, edges } = input;
        const rec = new Recorder();
        const seen = Array(n).fill(Infinity);
        seen[source] = 0;
        let best = Infinity;
        const route: number[] = [];
        const view = (cur: number | null) =>
          flightView(
            input,
            seen,
            (i) => (i === cur ? "active" : i === target && best < Infinity ? "good" : seen[i] < Infinity ? "write" : "idle"),
            (e) => (route.includes(e) ? "compare" : "idle"),
            [{ label: "best", value: best === Infinity ? "∞" : String(best), tone: best < Infinity ? "good" : undefined }],
            { label: "Route so far", items: [String(source), ...route.map((e) => String(edges[e][1]))] },
          );
        rec.push(0, `Walk every route from city ${source} that uses at most ${plural(k + 1, "flight")}, and keep the cheapest that ends at ${target}.`, view(source));
        const dfs = (u: number, used: number, spent: number) => {
          if (u === target) {
            const better = spent < best;
            if (better) best = spent;
            rec.push(1, `Reached city ${target} for ${spent}${better ? ": the cheapest so far" : `, no better than ${best}`}.`, view(u));
            return;
          }
          if (used === k + 1) {
            rec.push(2, `Out of flights at city ${u}: back up.`, view(u));
            return;
          }
          edges.forEach(([a, v, w], e) => {
            if (a !== u) return;
            rec.ops++;
            route.push(e);
            seen[v] = Math.min(seen[v], spent + w);
            dfs(v, used + 1, spent + w);
            route.pop();
          });
        };
        dfs(source, 0, 0);
        rec.push(
          1,
          best === Infinity ? `No route reaches city ${target}: −1, after ${plural(rec.ops, "flight check")}.` : `Cheapest is ${best}, but it walked every route: ${plural(rec.ops, "flight check")}, and the count grows exponentially with k.`,
          view(null),
        );
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Reachable (number = cheapest so far)", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Flight that just made a city cheaper", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Current flight", className: "border border-viz-current bg-viz-current/15" },
    { label: "Route being tried", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

/* ---------- Floyd-Warshall (all-pairs shortest paths) ---------- */

type ApspInput = { n: number; edges: [number, number, number][] };

const cellText = (d: number) => (d === Infinity ? "∞" : String(d));

function apspTable(n: number, dist: number[][], current?: [number, number], deps?: [number, number][], path?: [number, number][], vars: Var[] = []) {
  return {
    kind: "table" as const,
    rowLabels: Array.from({ length: n }, (_, i) => `from ${i}`),
    colLabels: Array.from({ length: n }, (_, j) => `to ${j}`),
    values: dist.map((row) => row.map(cellText)),
    current,
    deps,
    path,
    vars,
  };
}

function apspInit({ n, edges }: ApspInput) {
  const dist = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)));
  for (const [u, v, w] of edges) dist[u][v] = Math.min(dist[u][v], w);
  return dist;
}

function parseApsp(text: string): ApspInput | string {
  const edges = parseEdgeList(text, ">", true, 5);
  if (typeof edges === "string") return edges;
  if (!edges.length) return "Add at least one edge.";
  const n = Math.max(...edges.flatMap(([u, v]) => [u, v])) + 1;
  return { n, edges: edges as [number, number, number][] };
}

const floydWarshall = defineProblem<ApspInput>({
  slug: "floyd-warshall",
  name: "Floyd-Warshall (All-Pairs Shortest Paths)",
  code: [
    "procedure floydWarshall(n, edges)",
    "  dist[i][j] ← edge weight, 0 when i == j, else ∞",
    "  for k ← 0 to n − 1  // now allow k as a stop",
    "    for i ← 0 to n − 1",
    "      if dist[i][k] == ∞: continue",
    "      for j ← 0 to n − 1",
    "        if dist[i][k] + dist[k][j] < dist[i][j]",
    "          dist[i][j] ← dist[i][k] + dist[k][j]",
    "  return dist",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "Four nodes", input: { n: 4, edges: [[0, 1, 3], [1, 2, 1], [2, 3, 2], [0, 3, 9], [3, 0, 2], [1, 3, 5]] } },
    { label: "A chain listed backwards", input: { n: 6, edges: [[4, 5, 1], [3, 4, 1], [2, 3, 1], [1, 2, 1], [0, 1, 1]] } },
    {
      label: "Dense: lots of edges",
      input: { n: 5, edges: [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3], [4, 0, 2], [1, 4, 7], [4, 2, 1], [3, 0, 6], [2, 4, 8], [4, 1, 3]] },
    },
  ],
  inputHint: "directed edges u>v:weight on nodes 0–5, e.g. 0>1:3, 1>2:1, 2>0:4",
  parse: parseApsp,
  format: ({ edges }) => edges.map(([u, v, w]) => `${u}>${v}:${w}`).join(", "),
  solve(input) {
    const { n } = input;
    const rec = new Recorder();
    const dist = apspInit(input);
    let kk = -1;
    const vars = (): Var[] => [{ label: "via k", value: kk < 0 ? "none yet" : String(kk) }];
    const snap = (current?: [number, number], deps?: [number, number][], path?: [number, number][]) => apspTable(n, dist.map((r) => [...r]), current, deps, path, vars());
    rec.push(1, "Start with the direct edges only. dist[i][j] is ∞ where there's no edge.", snap());
    for (let k = 0; k < n; k++) {
      kk = k;
      rec.push(2, `Now paths may also pass through node ${k}. Row ${k} and column ${k} are the ingredients.`, snap(undefined, undefined, [...Array.from({ length: n }, (_, j) => [k, j] as [number, number]), ...Array.from({ length: n }, (_, i) => [i, k] as [number, number])]));
      for (let i = 0; i < n; i++) {
        if (i === k) continue;
        if (dist[i][k] === Infinity) {
          rec.ops++;
          rec.push(4, `Node ${i} can't reach ${k} yet, so going through ${k} can't help row ${i}: skip it.`, snap([i, k]));
          continue;
        }
        for (let j = 0; j < n; j++) {
          if (j === k || j === i) continue;
          rec.ops++;
          const via = dist[i][k] + dist[k][j];
          const better = via < dist[i][j];
          const old = dist[i][j];
          if (better) dist[i][j] = via;
          if (dist[k][j] === Infinity) continue;
          rec.push(
            better ? 7 : 6,
            better
              ? `${i} → ${k} → ${j} costs ${dist[i][k]} + ${dist[k][j]} = ${via}, better than ${cellText(old)}.`
              : `${i} → ${k} → ${j} would cost ${via}, no better than ${cellText(old)}.`,
            snap([i, j], [[i, k], [k, j]]),
          );
        }
      }
    }
    kk = n - 1;
    rec.push(8, `Done: every pair's shortest distance, after ${plural(rec.ops, "check")}. Always O(n³), however many edges there are.`, snap());
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "bellman-ford-each",
      label: "Bellman-Ford from every node",
      code: [
        "procedure allPairsBellmanFord(n, edges)",
        "  for each source s",
        "    dist[s][s] ← 0; dist[s][others] ← ∞",
        "    repeat up to n − 1 rounds",
        "      for each edge u → v taking w",
        "        if dist[s][u] + w < dist[s][v]",
        "          dist[s][v] ← dist[s][u] + w",
        "      if nothing changed this round: stop",
        "  return dist",
      ],
      run(input) {
        const { n, edges } = input;
        const rec = new Recorder();
        const dist = Array.from({ length: n }, () => Array(n).fill(Infinity) as number[]);
        let src = -1;
        const snap = (current?: [number, number], deps?: [number, number][]) =>
          apspTable(n, dist.map((r) => [...r]), current, deps, undefined, [{ label: "source", value: src < 0 ? "none yet" : String(src) }]);
        rec.push(0, "Fill the table one row at a time: a full single-source Bellman-Ford for each starting node.", snap());
        for (src = 0; src < n; src++) {
          dist[src][src] = 0;
          rec.push(2, `Row ${src}: start from node ${src}.`, snap([src, src]));
          for (let round = 1; round < n; round++) {
            let changed = false;
            for (const [u, v, w] of edges) {
              rec.ops++;
              if (dist[src][u] + w < dist[src][v]) {
                dist[src][v] = dist[src][u] + w;
                changed = true;
                rec.push(6, `From ${src}, edge ${u} → ${v} improves node ${v} to ${dist[src][v]}.`, snap([src, v], [[src, u]]));
              }
            }
            if (!changed) {
              rec.push(7, `Round ${round} changed nothing in row ${src}: next source.`, snap());
              break;
            }
          }
        }
        rec.push(8, `Done, after ${plural(rec.ops, "edge check")}: n runs of O(n · E), which on a dense graph is O(n⁴).`, snap());
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Cell being updated", className: "border border-viz-current bg-viz-current/15" },
    { label: "The two cells it adds up", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Row and column of the new stop k", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Clone Graph ---------- */

function cloneLayout(n: number): [number, number][] {
  const pos: [number, number][] = [];
  for (let side = 0; side < 2; side++)
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      pos.push([(side ? 0.8 : 0.2) + 0.17 * Math.cos(a), 0.5 + 0.46 * Math.sin(a)]);
    }
  return pos;
}

function cloneView(
  { n, edges }: GraphInput,
  copied: boolean[],
  cloneEdges: Set<number>,
  cur: number | null,
  hot: number | null,
  vars: Var[],
  list: GraphView["list"],
): GraphView {
  return {
    kind: "graph",
    nodes: [
      ...Array.from({ length: n }, (_, i) => ({ label: String(i), tone: (i === cur ? "active" : copied[i] ? "good" : "idle") as Tone })),
      ...Array.from({ length: n }, (_, i) => ({ label: `${i}′`, tone: (copied[i] ? "write" : "dim") as Tone })),
    ],
    edges: [
      ...edges.map(([a, b], k) => ({ from: a, to: b, tone: (k === hot ? "active" : "idle") as Tone })),
      ...edges.flatMap(([a, b], k) => (cloneEdges.has(k) ? [{ from: n + a, to: n + b, tone: (k === hot ? "good" : "write") as Tone }] : [])),
    ],
    pos: cloneLayout(n),
    vars,
    list,
  };
}

function cloneRun(input: GraphInput, dfsMode: boolean) {
  const { n, edges } = input;
  const rec = new Recorder();
  const adj: [number, number][][] = Array.from({ length: n }, () => []);
  edges.forEach(([a, b], k) => {
    adj[a].push([b, k]);
    adj[b].push([a, k]);
  });
  const copied = Array(n).fill(false);
  const cloneEdges = new Set<number>();
  const queue: number[] = [];
  let head = 0;
  const vars = (): Var[] => [{ label: "copies", value: `${copied.filter(Boolean).length} / ${n}` }];
  const list = (): GraphView["list"] =>
    dfsMode ? { label: "Copies made (old → new)", items: copied.flatMap((c, i) => (c ? [`${i}→${i}′`] : [])) } : { label: "Queue", items: queue.slice(head).map(String) };
  const view = (cur: number | null, hot: number | null) => cloneView(input, copied, cloneEdges, cur, hot, vars(), list());
  if (!dfsMode) {
    copied[0] = true;
    queue.push(0);
    rec.push(1, "Copy node 0 and remember it in the map (old → new). Then BFS: every node we take off the queue gets its neighbour list copied.", view(0, null));
    while (head < queue.length) {
      const u = queue[head++];
      rec.push(4, `Take node ${u}: copy each of its ${plural(adj[u].length, "edge")}.`, view(u, null));
      for (const [v, k] of adj[u]) {
        rec.ops++;
        const fresh = !copied[v];
        if (fresh) {
          copied[v] = true;
          queue.push(v);
        }
        cloneEdges.add(k);
        rec.push(
          fresh ? 7 : 8,
          fresh ? `Neighbour ${v} has no copy yet: make ${v}′, queue ${v}, and link ${u}′ to ${v}′.` : `Neighbour ${v} already has a copy: just link ${u}′ to the existing ${v}′. The map stops us copying it twice.`,
          view(u, k),
        );
      }
    }
    rec.push(9, `Done: ${plural(copied.filter(Boolean).length, "node")} copied, each edge looked at from both ends: O(V + E).`, view(null, null));
    return { steps: rec.steps };
  }
  const dfs = (u: number): void => {
    copied[u] = true;
    rec.push(2, `Make ${u}′ and put it in the map before visiting neighbours, so a cycle back to ${u} finds it.`, view(u, null));
    for (const [v, k] of adj[u]) {
      rec.ops++;
      cloneEdges.add(k);
      if (copied[v]) {
        rec.push(4, `${v} already has a copy: link ${u}′ to ${v}′.`, view(u, k));
        continue;
      }
      rec.push(4, `${v} has no copy yet: go deeper.`, view(u, k));
      dfs(v);
    }
  };
  rec.push(0, "Clone with recursion: copy a node, then clone each neighbour.", view(null, null));
  dfs(0);
  rec.push(5, `Done: ${plural(copied.filter(Boolean).length, "node")} copied. Same O(V + E), but the recursion can get as deep as the graph is long.`, view(null, null));
  return { steps: rec.steps };
}

const cloneGraph = defineProblem<GraphInput>({
  slug: "clone-graph",
  name: "Clone Graph",
  code: [
    "procedure cloneGraph(node)",
    "  copies ← {node: new Node(node.val)}",
    "  queue ← [node]",
    "  while queue is not empty",
    "    u ← queue.popFront()",
    "    for each neighbour v of u",
    "      if v not in copies",
    "        copies[v] ← new Node(v.val); queue.push(v)",
    "      copies[u].neighbours.add(copies[v])",
    "  return copies[node]",
  ],
  opsLabel: ["neighbour visit", "neighbour visits"],
  presets: [
    { label: "LeetCode example (a square)", input: { n: 4, edges: [[0, 1], [1, 2], [2, 3], [3, 0]] } },
    { label: "A triangle with a tail", input: { n: 5, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4]] } },
    { label: "Every node linked to every other", input: { n: 5, edges: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] } },
  ],
  inputHint: "n ; undirected edges on nodes 0–5, e.g. 4 ; 0-1, 1-2, 2-3, 3-0",
  parse: (text) => parseGraph(text, "-", 1, 6),
  format: fmtGraph("-"),
  solve: (input) => cloneRun(input, false),
  rivals: [
    {
      id: "dfs",
      label: "Recursive DFS",
      code: [
        "procedure cloneDfs(u)",
        "  if u in copies: return copies[u]",
        "  copies[u] ← new Node(u.val)",
        "  for each neighbour v of u",
        "    copies[u].neighbours.add(cloneDfs(v))",
        "  return copies[u]",
      ],
      run: (input) => cloneRun(input, true),
    },
  ],
  legend: [
    { label: "Original, copied", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "The copy (right side)", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Current node / edge", className: "border border-viz-current bg-viz-current/15" },
  ],
});

/* ---------- Critical Connections (bridges, Tarjan) ---------- */

function bridgeView(
  { n, edges }: GraphInput,
  tone: (i: number) => Tone,
  badge: (i: number) => string | undefined,
  edgeTone: (k: number) => Tone,
  vars: Var[],
  results?: GraphView["results"],
): GraphView {
  return {
    kind: "graph",
    nodes: Array.from({ length: n }, (_, i) => ({ label: String(i), tone: tone(i), badge: badge(i) })),
    edges: edges.map(([a, b], k) => ({ from: a, to: b, tone: edgeTone(k) })),
    vars,
    results,
  };
}

const bridgeList = (edges: Edges, ks: number[]) => [...ks].sort((a, b) => a - b).map((k) => `${edges[k][0]}-${edges[k][1]}`);

const criticalConnections = defineProblem<GraphInput>({
  slug: "critical-connections-in-a-network",
  name: "Critical Connections in a Network",
  code: [
    "procedure criticalConnections(n, connections)",
    "  time ← 0; every node unvisited",
    "  for each unvisited node u: dfs(u, none)",
    "  return bridges",
    "",
    "procedure dfs(u, parentEdge)",
    "  disc[u] ← low[u] ← time; time ← time + 1",
    "  for each edge e = (u, v), except parentEdge",
    "    if v is visited: low[u] ← min(low[u], disc[v])  // back edge",
    "    else",
    "      dfs(v, e); low[u] ← min(low[u], low[v])",
    "      if low[v] > disc[u]: e is a bridge",
  ],
  opsLabel: ["edge look", "edge looks"],
  presets: [
    { label: "LeetCode example", input: { n: 4, edges: [[0, 1], [1, 2], [2, 0], [1, 3]] } },
    { label: "Two rings joined by one link", input: { n: 6, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3]] } },
    { label: "A chain of rings", input: { n: 9, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [6, 7], [7, 8], [8, 6]] } },
    { label: "A tree: every link is critical", input: { n: 6, edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5]] } },
  ],
  inputHint: "n ; undirected links, e.g. 4 ; 0-1, 1-2, 2-0, 1-3",
  parse: (text) => parseGraph(text, "-", 2, 10),
  format: fmtGraph("-"),
  solve(input) {
    const { n, edges } = input;
    const rec = new Recorder();
    const adj: [number, number][][] = Array.from({ length: n }, () => []);
    edges.forEach(([a, b], k) => {
      adj[a].push([b, k]);
      adj[b].push([a, k]);
    });
    const disc: number[] = Array(n).fill(-1);
    const low: number[] = Array(n).fill(-1);
    const bridges: number[] = [];
    const treeEdge = new Set<number>();
    const onStack = new Set<number>();
    let time = 0;
    const view = (cur: number | null, hot: number | null) =>
      bridgeView(
        input,
        (i) => (i === cur ? "active" : onStack.has(i) ? "compare" : disc[i] >= 0 ? "good" : "idle"),
        (i) => (disc[i] < 0 ? undefined : `${disc[i]} / ${low[i]}`),
        (k) => (bridges.includes(k) ? "bad" : k === hot ? "active" : treeEdge.has(k) ? "write" : "idle"),
        [
          { label: "time", value: String(time) },
          { label: "bridges", value: String(bridges.length), tone: bridges.length ? "bad" : undefined },
        ],
        { label: "Critical connections", items: bridgeList(edges, bridges) },
      );
    rec.push(1, "Badges read disc / low: when DFS first reached the node, and the earliest disc it can climb back to without using its parent edge.", view(null, null));
    const dfs = (u: number, parentEdge: number) => {
      disc[u] = low[u] = time++;
      onStack.add(u);
      rec.push(6, `Reach node ${u} at time ${disc[u]}.`, view(u, null));
      for (const [v, k] of adj[u]) {
        if (k === parentEdge) continue;
        rec.ops++;
        if (disc[v] >= 0) {
          const before = low[u];
          low[u] = Math.min(low[u], disc[v]);
          rec.push(8, `Edge ${u}-${v} leads back to visited node ${v} (disc ${disc[v]}): a back edge, so a cycle. low[${u}] ${low[u] < before ? `drops to ${low[u]}` : `stays ${low[u]}`}.`, view(u, k));
          continue;
        }
        treeEdge.add(k);
        rec.push(10, `Edge ${u}-${v}: ${v} is new, go deeper.`, view(u, k));
        dfs(v, k);
        low[u] = Math.min(low[u], low[v]);
        const bridge = low[v] > disc[u];
        if (bridge) bridges.push(k);
        rec.push(
          bridge ? 11 : 10,
          bridge
            ? `Back at ${u}: low[${v}] = ${low[v]} > disc[${u}] = ${disc[u]}. Nothing under ${v} can climb back to ${u} or above, so ${u}-${v} is critical.`
            : `Back at ${u}: low[${v}] = ${low[v]} ≤ disc[${u}] = ${disc[u]}, so ${v}'s side has another way back. low[${u}] = ${low[u]}.`,
          view(u, k),
        );
      }
      onStack.delete(u);
    };
    for (let u = 0; u < n; u++) {
      if (disc[u] >= 0) continue;
      rec.push(2, `Node ${u} is unvisited: start a DFS there.`, view(u, null));
      dfs(u, -1);
    }
    rec.push(
      3,
      bridges.length ? `${plural(bridges.length, "critical connection")}: ${bridgeList(edges, bridges).join(", ")}. One DFS, each edge looked at from both ends: O(V + E).` : "No critical connections: every link sits on a cycle.",
      view(null, null),
    );
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "remove-each",
      label: "Remove each link and re-check",
      code: [
        "procedure criticalSlow(n, connections)",
        "  for each link (a, b)",
        "    remove it",
        "    if BFS from a can't reach b: it's critical",
        "    put it back",
        "  return critical links",
      ],
      run(input) {
        const { edges } = input;
        const rec = new Recorder();
        const bridges: number[] = [];
        let seen = new Set<number>();
        const view = (removed: number | null) =>
          bridgeView(
            input,
            (i) => (seen.has(i) ? "good" : "idle"),
            () => undefined,
            (k) => (bridges.includes(k) ? "bad" : k === removed ? "dim" : "idle"),
            [{ label: "bridges", value: String(bridges.length), tone: bridges.length ? "bad" : undefined }],
            { label: "Critical connections", items: bridgeList(edges, bridges) },
          );
        rec.push(0, "Take out each link in turn and see if the network falls apart.", view(null));
        edges.forEach(([a, b], skip) => {
          seen = new Set([a]);
          const queue = [a];
          while (queue.length) {
            const u = queue.shift()!;
            edges.forEach(([x, y], k) => {
              if (k === skip || (x !== u && y !== u)) return;
              rec.ops++;
              const v = x === u ? y : x;
              if (!seen.has(v)) {
                seen.add(v);
                queue.push(v);
              }
            });
          }
          const critical = !seen.has(b);
          if (critical) bridges.push(skip);
          rec.push(critical ? 3 : 4, `Without ${a}-${b}, BFS from ${a} ${critical ? `can't reach ${b}: critical` : `still reaches ${b}: not critical`}.`, view(skip));
        });
        seen = new Set();
        rec.push(5, `${plural(bridges.length, "critical connection")}, after a whole BFS per link: O(E · (V + E)).`, view(null));
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Visited (badge = disc / low)", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "On the DFS path", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Current node / edge", className: "border border-viz-current bg-viz-current/15" },
    { label: "DFS tree edge", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Critical connection", className: "border border-red-500 bg-red-500/15" },
  ],
});

/* ---------- Redundant Connection (union-find) ---------- */

type RedundantInput = { n: number; edges: Edges };

function redundantView(
  { n, edges }: RedundantInput,
  edgeTone: (k: number) => Tone,
  nodeTone: (i: number) => Tone,
  badge: (i: number) => string | undefined,
  vars: Var[],
  results?: GraphView["results"],
): GraphView {
  return {
    kind: "graph",
    nodes: Array.from({ length: n }, (_, i) => ({ label: String(i + 1), tone: nodeTone(i), badge: badge(i) })),
    edges: edges.map(([a, b], k) => ({ from: a, to: b, tone: edgeTone(k), dashed: edgeTone(k) === "dim" })),
    vars,
    results,
  };
}

const redundantConnection = defineProblem<RedundantInput>({
  slug: "redundant-connection",
  name: "Redundant Connection",
  code: [
    "procedure findRedundantConnection(edges)",
    "  parent[i] ← i for every node",
    "  for each edge (a, b)",
    "    ra ← find(a); rb ← find(b)",
    "    if ra == rb: return (a, b)  // already connected",
    "    hang the smaller tree under the larger",
    "",
    "procedure find(x)  // with path compression",
    "  if parent[x] ≠ x: parent[x] ← find(parent[x])",
    "  return parent[x]",
  ],
  opsLabel: ["step", "steps"],
  presets: [
    { label: "LeetCode example", input: { n: 3, edges: [[0, 1], [0, 2], [1, 2]] } },
    { label: "Cycle closes late", input: { n: 5, edges: [[0, 1], [1, 2], [2, 3], [0, 3], [0, 4]] } },
    { label: "Long chain, then a shortcut", input: { n: 8, edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]] } },
  ],
  inputHint: "edges on nodes 1–10 (a tree plus one extra), e.g. 1-2, 1-3, 2-3",
  parse(text) {
    const edges = parseEdgeList(text, "-", false, 10);
    if (typeof edges === "string") return edges;
    if (edges.length < 2) return "Add at least two edges.";
    if (edges.some(([a, b]) => a < 1 || b < 1)) return "Nodes are numbered from 1, like on LeetCode.";
    const n = Math.max(...edges.flat());
    return { n, edges: edges.map(([a, b]) => [a - 1, b - 1] as [number, number]) };
  },
  format: ({ edges }) => edges.map(([a, b]) => `${a + 1}-${b + 1}`).join(", "),
  solve(input) {
    const { n, edges } = input;
    const rec = new Recorder();
    const parent = Array.from({ length: n }, (_, i) => i);
    const size = Array(n).fill(1);
    let done = -1;
    let answer = -1;
    let walked: number[] = [];
    const used = new Set<number>();
    const view = (hot: number | null) =>
      redundantView(
        input,
        (k) => (k === answer ? "bad" : k === hot ? "active" : used.has(k) ? "good" : k > done ? "dim" : "idle"),
        (i) => (walked.includes(i) ? "compare" : parent[i] === i ? "good" : "idle"),
        (i) => (parent[i] === i ? `root · ${size[i]}` : `→ ${parent[i] + 1}`),
        [{ label: "edges added", value: `${used.size} / ${edges.length}` }],
        answer >= 0 ? { label: "Redundant", items: [`${edges[answer][0] + 1}-${edges[answer][1] + 1}`] } : undefined,
      );
    const find = (x: number) => {
      const path: number[] = [];
      let r = x;
      for (;;) {
        rec.ops++;
        path.push(r);
        if (parent[r] === r) break;
        r = parent[r];
      }
      for (const p of path) parent[p] = r;
      return { root: r, path };
    };
    rec.push(1, "Every node starts as its own tree. Badges show where each node points (→ parent) or its tree's size.", view(null));
    for (let k = 0; k < edges.length; k++) {
      const [a, b] = edges[k];
      const fa = find(a);
      const fb = find(b);
      walked = [...fa.path, ...fb.path];
      if (fa.root === fb.root) {
        answer = k;
        done = k;
        rec.push(4, `Edge ${a + 1}-${b + 1}: both ends already have root ${fa.root + 1}, so they're already connected. This edge closes a cycle: it's the redundant one.`, view(k));
        walked = [];
        rec.push(4, `Return [${a + 1}, ${b + 1}], after ${plural(rec.ops, "step")} of find. Nearly O(1) each: O(E · α(n)) overall.`, view(null));
        return { steps: rec.steps };
      }
      rec.push(3, `Edge ${a + 1}-${b + 1}: find(${a + 1}) is ${fa.root + 1}, find(${b + 1}) is ${fb.root + 1}. Different trees.`, view(k));
      let child = fa.root;
      let root = fb.root;
      if (size[fa.root] >= size[fb.root]) [child, root] = [fb.root, fa.root];
      parent[child] = root;
      size[root] += size[child];
      used.add(k);
      done = k;
      walked = [];
      rec.push(5, `Join them: hang root ${child + 1} under root ${root + 1}.`, view(k));
    }
    rec.push(4, "Every edge joined two different trees: there's no cycle, so nothing is redundant.", view(null));
    return { steps: rec.steps };
  },
  rivals: [
    {
      id: "dfs-each",
      label: "DFS before each edge",
      code: [
        "procedure findRedundantDfs(edges)",
        "  graph ← empty",
        "  for each edge (a, b)",
        "    if DFS in graph from a reaches b: return (a, b)",
        "    graph.add(a, b)",
      ],
      run(input) {
        const { edges } = input;
        const rec = new Recorder();
        const used = new Set<number>();
        let answer = -1;
        let seen = new Set<number>();
        let current = -1;
        const view = (hot: number | null) =>
          redundantView(
            input,
            (k) => (k === answer ? "bad" : k === hot ? "active" : used.has(k) ? "good" : k > current ? "dim" : "idle"),
            (i) => (seen.has(i) ? "compare" : "idle"),
            () => undefined,
            [{ label: "edges added", value: `${used.size} / ${edges.length}` }],
            answer >= 0 ? { label: "Redundant", items: [`${edges[answer][0] + 1}-${edges[answer][1] + 1}`] } : undefined,
          );
        rec.push(1, "Build the graph one edge at a time, and search it before every edge.", view(null));
        for (let k = 0; k < edges.length; k++) {
          current = k;
          const [a, b] = edges[k];
          seen = new Set([a]);
          const stack = [a];
          while (stack.length) {
            const u = stack.pop()!;
            for (const e of used) {
              const [x, y] = edges[e];
              if (x !== u && y !== u) continue;
              rec.ops++;
              const v = x === u ? y : x;
              if (!seen.has(v)) {
                seen.add(v);
                stack.push(v);
              }
            }
          }
          if (seen.has(b) && a !== b) {
            answer = k;
            rec.push(3, `Edge ${a + 1}-${b + 1}: DFS from ${a + 1} already reaches ${b + 1}. Redundant, after ${plural(rec.ops, "step")}: O(E · (V + E)).`, view(k));
            return { steps: rec.steps };
          }
          rec.push(4, `Edge ${a + 1}-${b + 1}: DFS from ${a + 1} visited ${plural(seen.size, "node")} and never found ${b + 1}. Add it.`, view(k));
          used.add(k);
        }
        seen = new Set();
        rec.push(4, "No edge closed a cycle.", view(null));
        return { steps: rec.steps };
      },
    },
  ],
  legend: [
    { label: "Root of a tree / edge kept", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Walked by find (or DFS)", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Current edge", className: "border border-viz-current bg-viz-current/15" },
    { label: "Not processed yet (dashed)", className: "border border-dashed border-border bg-card" },
    { label: "Redundant edge", className: "border border-red-500 bg-red-500/15" },
  ],
});

export const graphProblems: Record<string, AnyProblem> = Object.fromEntries(
  [courseSchedule, networkDelay, cheapestFlights, floydWarshall, minimumWeightCycle, wordLadder, cloneGraph, connectedComponents, redundantConnection, criticalConnections, prims, kruskals].map((p) => [p.slug, p]),
);
