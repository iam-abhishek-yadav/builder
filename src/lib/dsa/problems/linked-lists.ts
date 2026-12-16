/**
 * Linked list problems. Lists are drawn as a graph view: nodes at fixed spots, arrows for
 * `next` pointers, and the pointer variables (prev, curr, slow, fast…) as badges under the
 * nodes they point at. One op = one node visited (or one cache operation, for the LRU cache).
 * Client-safe.
 */
import { defineProblem, fmtList, parseInt1, parseInts, Recorder, splitTwo, type AnyProblem, type GraphView, type Tone, type Var } from "./types";

const MAX_NODES = 10;

type Ptrs = Record<string, number | null>;

type ListDraw = {
  labels: string[];
  pos: [number, number][];
  /** next[i] = id of the node after i, or -1. */
  next: number[];
  tones?: Record<number, Tone>;
  /** Tone of the arrow out of each node. */
  edgeTones?: Record<number, Tone>;
  ptrs?: Ptrs;
  vars: Var[];
  list?: GraphView["list"];
  results?: GraphView["results"];
};

function listView(d: ListDraw): GraphView {
  const badges: Record<number, string[]> = {};
  for (const [label, id] of Object.entries(d.ptrs ?? {})) if (id !== null && id >= 0) (badges[id] ??= []).push(label);
  return {
    kind: "graph",
    nodes: d.labels.map((label, i) => ({ label, tone: d.tones?.[i] ?? "idle", badge: badges[i]?.join(", ") })),
    edges: d.next.flatMap((to, from) => (to >= 0 ? [{ from, to, arrow: true, tone: d.edgeTones?.[from] }] : [])),
    pos: d.pos,
    vars: d.vars,
    list: d.list,
    results: d.results,
  };
}

/** Nodes left to right on one row. */
const rowPos = (n: number, y = 0.45): [number, number][] => Array.from({ length: n }, (_, i): [number, number] => [n === 1 ? 0.5 : i / (n - 1), y]);

const chain = (n: number) => Array.from({ length: n }, (_, i) => (i + 1 < n ? i + 1 : -1));

const nullVar = (label: string, id: number | null, vals: (number | string)[]): Var => ({ label, value: id === null || id < 0 ? "null" : String(vals[id]) });

function parseList(text: string, min = 1) {
  return parseInts(text.replace(/[[\]]/g, ""), { min: -99, max: 99, minLen: min, maxLen: MAX_NODES });
}

/** Walks the list from `head`, for the "list now reads" line. */
function readList(next: number[], head: number, vals: (number | string)[], limit = 20) {
  const out: (number | string)[] = [];
  for (let i = head, k = 0; i >= 0 && k < limit; i = next[i], k++) out.push(vals[i]);
  return fmtList(out);
}

const listLegend = [
  { label: "Current node", className: "bg-viz-current" },
  { label: "Pointer just changed", className: "border border-sky-500 bg-sky-500/20" },
  { label: "Done", className: "border border-emerald-500 bg-emerald-500/20" },
];

/* ---------- Reverse Linked List ---------- */

const reverseList = defineProblem<number[]>({
  slug: "reverse-linked-list",
  name: "Reverse Linked List",
  code: [
    "procedure reverseList(head)",
    "  prev ← null; curr ← head",
    "  while curr is not null",
    "    next ← curr.next  // remember the rest of the list",
    "    curr.next ← prev  // flip the arrow",
    "    prev ← curr; curr ← next",
    "  return prev  // the new head",
  ],
  opsLabel: ["node", "nodes"],
  raceHint: "Each tick is one node visited. Both are O(n): the race is about memory, not speed.",
  presets: [
    { label: "[1, 2, 3, 4, 5]", input: [1, 2, 3, 4, 5] },
    { label: "Two nodes", input: [1, 2] },
    { label: "Ten nodes", input: [3, 8, 1, 9, 4, 7, 2, 6, 5, 10] },
  ],
  inputHint: "list values, e.g. 1, 2, 3, 4, 5",
  parse: (text) => parseList(text),
  format: (xs) => xs.join(", "),
  solve(vals) {
    const r = new Recorder();
    const n = vals.length;
    const next = chain(n);
    const pos = rowPos(n);
    const done = new Set<number>();
    let prev: number | null = null;
    let curr: number | null = 0;
    let nxt: number | null = null;
    const view = (tones: Record<number, Tone> = {}, edgeTones: Record<number, Tone> = {}) =>
      listView({
        labels: vals.map(String),
        pos,
        next,
        tones: { ...Object.fromEntries([...done].map((i) => [i, "good" as Tone])), ...tones },
        edgeTones,
        ptrs: { prev, curr, next: nxt },
        vars: [nullVar("prev", prev, vals), nullVar("curr", curr, vals), nullVar("next", nxt, vals)],
      });
    r.push(1, "prev starts at null (the new list is empty), curr at the head.", view());
    while (curr !== null) {
      const c: number = curr;
      r.ops++;
      nxt = next[c] >= 0 ? next[c] : null;
      r.push(3, `Save curr.next (${nxt === null ? "null" : vals[nxt]}) before touching anything, or the rest of the list is lost.`, view({ [c]: "active" }));
      next[c] = prev ?? -1;
      r.push(4, `Flip ${vals[c]}'s arrow to point back at ${prev === null ? "null" : vals[prev]}.`, view({ [c]: "active" }, { [c]: "write" }));
      done.add(c);
      prev = c;
      curr = nxt;
      r.push(5, `Move both pointers one step: prev = ${vals[c]}, curr = ${curr === null ? "null" : vals[curr]}.`, view());
      nxt = null;
    }
    r.push(6, `curr is null: every arrow is flipped. Return prev, the old tail. The list now reads ${readList(next, prev ?? -1, vals)}, using O(1) extra memory.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "recursive",
      label: "Recursive",
      code: [
        "procedure reverse(node)",
        "  if node is null or node.next is null: return node",
        "  newHead ← reverse(node.next)  // reverse the rest first",
        "  node.next.next ← node  // the node after me points back at me",
        "  node.next ← null",
        "  return newHead",
      ],
      run(vals) {
        const r = new Recorder();
        const n = vals.length;
        const next = chain(n);
        const pos = rowPos(n);
        const stack: number[] = [];
        const view = (tones: Record<number, Tone> = {}, edgeTones: Record<number, Tone> = {}) =>
          listView({
            labels: vals.map(String),
            pos,
            next,
            tones: { ...Object.fromEntries(stack.map((i) => [i, "compare" as Tone])), ...tones },
            edgeTones,
            vars: [{ label: "stack depth", value: String(stack.length) }],
            list: { label: "call stack", items: stack.map((i) => `reverse(${vals[i]})`) },
          });
        const go = (i: number): number => {
          r.ops++;
          stack.push(i);
          if (next[i] < 0) {
            r.push(1, `${vals[i]} is the last node: it's the new head. Now the calls return, one per node.`, view({ [i]: "good" }));
            stack.pop();
            return i;
          }
          r.push(2, `reverse(${vals[i]}) first reverses everything after it. The call stack grows by one.`, view({ [i]: "active" }));
          const head = go(next[i]);
          const after = next[i];
          next[after] = i;
          next[i] = -1;
          r.push(3, `Back in reverse(${vals[i]}): make ${vals[after]} point back at ${vals[i]}, and cut ${vals[i]}'s old arrow.`, view({ [i]: "active" }, { [after]: "write" }));
          stack.pop();
          return head;
        };
        r.push(0, "Recursion reaches the tail first, then flips arrows on the way back out.", view());
        const head = go(0);
        r.push(5, `Done: ${readList(next, head, vals)}. Same O(n) time, but the call stack held all ${n} calls at once: O(n) memory.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [...listLegend, { label: "Waiting on the call stack (rival)", className: "border border-amber-500 bg-amber-400/25" }],
});

/* ---------- Merge Two Sorted Lists ---------- */

type TwoLists = { a: number[]; b: number[] };

function parseTwoLists(text: string): TwoLists | string {
  const parts = splitTwo(text, "list 1 ; list 2");
  if (typeof parts === "string") return parts;
  const lists = parts.map((p) => (p.trim() ? parseInts(p.replace(/[[\]]/g, ""), { min: -99, max: 99, minLen: 0, maxLen: 6 }) : []));
  for (const l of lists) if (typeof l === "string") return l;
  const [a, b] = (lists as number[][]).map((l) => [...l].sort((x, y) => x - y));
  if (!a.length && !b.length) return "Give at least one value.";
  return { a, b };
}

const mergeTwo = defineProblem<TwoLists>({
  slug: "merge-two-sorted-lists",
  name: "Merge Two Sorted Lists",
  code: [
    "procedure mergeTwoLists(l1, l2)",
    "  dummy ← new node; tail ← dummy",
    "  while l1 and l2 are not null",
    "    if l1.val <= l2.val",
    "      tail.next ← l1; l1 ← l1.next",
    "    else",
    "      tail.next ← l2; l2 ← l2.next",
    "    tail ← tail.next",
    "  tail.next ← whichever list is left",
    "  return dummy.next",
  ],
  opsLabel: ["comparison", "comparisons"],
  presets: [
    { label: "[1, 2, 4] and [1, 3, 4]", input: { a: [1, 2, 4], b: [1, 3, 4] } },
    { label: "Interleaved", input: { a: [1, 3, 5, 7, 9], b: [2, 4, 6, 8] } },
    { label: "One runs out early", input: { a: [1, 2, 3], b: [10, 11, 12, 13] } },
  ],
  inputHint: "list 1 ; list 2, e.g. 1, 2, 4 ; 1, 3, 4",
  parse: parseTwoLists,
  format: ({ a, b }) => `${a.join(", ")} ; ${b.join(", ")}`,
  solve({ a, b }) {
    const r = new Recorder();
    const A = a.length;
    const total = A + b.length;
    const vals: (number | string)[] = [...a, ...b, "D"];
    const dummy = total;
    const next = [...a.map((_, i) => (i + 1 < A ? i + 1 : -1)), ...b.map((_, j) => (j + 1 < b.length ? A + j + 1 : -1)), -1];
    // x from each node's place in the merged order, so the finished list reads left to right.
    const order = [...vals.keys()].slice(0, total).sort((x, y) => (vals[x] as number) - (vals[y] as number) || x - y);
    const rank = new Map(order.map((id, k) => [id, k]));
    const pos = vals.map((_, i): [number, number] => (i === dummy ? [0, 0.5] : [(rank.get(i)! + 1) / Math.max(1, total), i < A ? 0.15 : 0.85]));
    let l1: number | null = A ? 0 : null;
    let l2: number | null = b.length ? A : null;
    let tail = dummy;
    const merged = new Set<number>([dummy]);
    const view = (tones: Record<number, Tone> = {}, edgeTones: Record<number, Tone> = {}) =>
      listView({
        labels: vals.map(String),
        pos,
        next,
        tones: { ...Object.fromEntries([...merged].map((i) => [i, "good" as Tone])), [dummy]: "dim", ...tones },
        edgeTones,
        ptrs: { l1, l2, tail },
        vars: [nullVar("l1", l1, vals), nullVar("l2", l2, vals), { label: "merged", value: readList(next, next[dummy], vals) }],
      });
    r.push(1, "A dummy node D sits in front of the answer, so the first node needs no special case. tail is the last node of the merged list.", view());
    while (l1 !== null && l2 !== null) {
      r.ops++;
      const takeA = (vals[l1] as number) <= (vals[l2] as number);
      r.push(3, `Compare ${vals[l1]} (l1) with ${vals[l2]} (l2): ${takeA ? `${vals[l1]} is smaller${vals[l1] === vals[l2] ? " or equal" : ""}` : `${vals[l2]} is smaller`}.`, view({ [l1]: "compare", [l2]: "compare" }));
      const pick: number = takeA ? l1 : l2;
      next[tail] = pick;
      if (takeA) l1 = next[l1] >= 0 ? next[l1] : null;
      else l2 = next[l2] >= 0 ? next[l2] : null;
      merged.add(pick);
      r.push(takeA ? 4 : 6, `Link tail to ${vals[pick]} and move ${takeA ? "l1" : "l2"} on.`, view({ [pick]: "active" }, { [tail]: "write" }));
      tail = pick;
      r.push(7, `tail moves to ${vals[pick]}.`, view());
    }
    const rest = l1 ?? l2;
    if (rest !== null) {
      next[tail] = rest;
      for (let i = rest; i >= 0; i = next[i]) merged.add(i);
      r.push(8, `${l1 === null ? "l1" : "l2"} is used up. The rest of the other list is already sorted: link it on in one step.`, view({}, { [tail]: "write" }));
    }
    r.push(9, `Return dummy.next: ${readList(next, next[dummy], vals)}. No new nodes were made; only arrows changed.`, view());
    return { steps: r.steps };
  },
  legend: [
    { label: "Comparing", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Just linked", className: "bg-viz-current" },
    { label: "In the merged list", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Linked List Cycle ---------- */

type CycleInput = { vals: number[]; pos: number };

function cyclePos(n: number, loopAt: number): [number, number][] {
  if (loopAt < 0) return rowPos(n);
  const tailLen = loopAt;
  const ring = n - loopAt;
  const out: [number, number][] = [];
  const lineEnd = tailLen ? 0.42 : 0;
  for (let i = 0; i < tailLen; i++) out.push([tailLen === 1 ? 0 : (i / (tailLen - 1)) * (lineEnd - 0.05), 0.5]);
  const cx = tailLen ? 0.72 : 0.5;
  for (let k = 0; k < ring; k++) {
    const ang = Math.PI + (2 * Math.PI * k) / ring;
    out.push([cx + 0.27 * Math.cos(ang), 0.5 + 0.45 * Math.sin(ang)]);
  }
  return out;
}

const listCycle = defineProblem<CycleInput>({
  slug: "linked-list-cycle",
  name: "Linked List Cycle (Floyd's Tortoise and Hare)",
  code: [
    "procedure detectCycle(head)",
    "  slow ← head; fast ← head",
    "  while fast and fast.next are not null",
    "    slow ← slow.next; fast ← fast.next.next",
    "    if slow == fast: break  // they met inside the loop",
    "  if they never met: return null  // fast fell off the end",
    "  slow ← head",
    "  while slow ≠ fast",
    "    slow ← slow.next; fast ← fast.next  // same speed now",
    "  return slow  // where the cycle starts",
  ],
  opsLabel: ["pointer move", "pointer moves"],
  raceHint: "Each tick is one pointer move. The hash set needs fewer moves but remembers every node; Floyd's needs O(1) memory.",
  presets: [
    { label: "[3, 2, 0, -4], tail → index 1", input: { vals: [3, 2, 0, -4], pos: 1 } },
    { label: "Long tail, small loop", input: { vals: [1, 2, 3, 4, 5, 6, 7, 8], pos: 5 } },
    { label: "No cycle", input: { vals: [1, 2, 3, 4, 5, 6], pos: -1 } },
  ],
  inputHint: "values ; index the tail links to (-1 for none), e.g. 3, 2, 0, -4 ; 1",
  parse(text) {
    const parts = splitTwo(text, "values ; index the tail links to");
    if (typeof parts === "string") return parts;
    const vals = parseList(parts[0], 2);
    if (typeof vals === "string") return vals;
    const pos = parseInt1(parts[1], "The index", -1, vals.length - 1);
    if (typeof pos === "string") return pos;
    return { vals, pos };
  },
  format: ({ vals, pos }) => `${vals.join(", ")} ; ${pos}`,
  solve({ vals, pos: loopAt }) {
    const r = new Recorder();
    const n = vals.length;
    const next = chain(n);
    if (loopAt >= 0) next[n - 1] = loopAt;
    const pos = cyclePos(n, loopAt);
    let slow: number | null = 0;
    let fast: number | null = 0;
    const view = (tones: Record<number, Tone> = {}, phase = 1) =>
      listView({
        labels: vals.map(String),
        pos,
        next,
        tones,
        edgeTones: loopAt >= 0 ? { [n - 1]: "bad" } : {},
        ptrs: { slow, fast },
        vars: [nullVar("slow", slow, vals), nullVar("fast", fast, vals), { label: "phase", value: phase === 1 ? "1: find a meeting" : "2: find the entry" }],
      });
    r.push(1, "Both pointers start at the head. slow moves one node at a time, fast moves two.", view());
    let met = false;
    while (fast !== null && next[fast] >= 0) {
      slow = next[slow!];
      fast = next[next[fast]];
      r.ops += 3;
      fast = fast >= 0 ? fast : null;
      met = slow === fast;
      r.push(met ? 4 : 3, met ? `They meet at ${vals[slow]}. Fast could only catch slow by going round a loop: there is a cycle.` : `slow → ${vals[slow]}, fast → ${fast === null ? "null" : vals[fast]}.${fast !== null ? " Inside a loop, fast gains one node per move." : ""}`, view({ [slow]: met ? "good" : "active", ...(fast !== null && !met ? { [fast]: "compare" } : {}) }));
      if (met) break;
    }
    if (!met) {
      r.push(5, `fast reached the end of the list, so there's no loop. Return null after ${r.ops} pointer moves and O(1) memory.`, view());
      return { steps: r.steps };
    }
    slow = 0;
    r.push(6, "Phase 2: put slow back at the head and move both one step at a time. The math: the distance from the head to the loop's entry equals the distance from the meeting point to the entry (going round).", view({ [fast!]: "compare" }, 2));
    while (slow !== fast) {
      slow = next[slow!];
      fast = next[fast!];
      r.ops += 2;
      r.push(8, slow === fast ? `They meet again at ${vals[slow]}.` : `slow → ${vals[slow]}, fast → ${vals[fast]}.`, view({ [slow]: slow === fast ? "good" : "active", [fast]: slow === fast ? "good" : "compare" }, 2));
    }
    r.push(9, `The cycle starts at ${vals[slow!]} (index ${slow}). Found with two pointers and no extra memory.`, view({ [slow!]: "good" }, 2));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "hash-set",
      label: "Hash set of visited nodes",
      code: ["procedure detectCycle(head)", "  seen ← empty set; node ← head", "  while node is not null", "    if node in seen: return node  // first repeat = entry", "    seen.add(node); node ← node.next", "  return null"],
      run({ vals, pos: loopAt }) {
        const r = new Recorder();
        const n = vals.length;
        const next = chain(n);
        if (loopAt >= 0) next[n - 1] = loopAt;
        const pos = cyclePos(n, loopAt);
        const seen: number[] = [];
        let node: number | null = 0;
        const view = (tones: Record<number, Tone> = {}) =>
          listView({
            labels: vals.map(String),
            pos,
            next,
            tones: { ...Object.fromEntries(seen.map((i) => [i, "write" as Tone])), ...tones },
            ptrs: { node },
            vars: [{ label: "set size", value: String(seen.length) }],
            list: { label: "seen", items: seen.map((i) => String(vals[i])) },
          });
        r.push(1, "Remember every node in a set; the first node you see twice is where the loop starts.", view());
        while (node !== null) {
          r.ops++;
          if (seen.includes(node)) {
            r.push(3, `${vals[node]} is already in the set: the cycle starts here. But the set grew to ${seen.length} nodes: O(n) memory.`, view({ [node]: "good" }));
            return { steps: r.steps };
          }
          seen.push(node);
          r.push(4, `${vals[node]} is new: add it to the set and move on.`, view({ [node]: "active" }));
          node = next[node] >= 0 ? next[node] : null;
        }
        r.push(5, "Reached null: no cycle.", view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "slow (tortoise)", className: "bg-viz-current" },
    { label: "fast (hare)", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Meeting point / entry", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "In the set (rival)", className: "border border-sky-500 bg-sky-500/20" },
  ],
});

/* ---------- Remove Nth Node From End ---------- */

type NthInput = { vals: number[]; k: number };

const removeNth = defineProblem<NthInput>({
  slug: "remove-nth-node-from-end-of-list",
  name: "Remove Nth Node From End of List",
  code: [
    "procedure removeNthFromEnd(head, n)",
    "  dummy.next ← head; fast ← dummy; slow ← dummy",
    "  repeat n + 1 times: fast ← fast.next  // open a gap of n nodes",
    "  while fast is not null",
    "    fast ← fast.next; slow ← slow.next  // keep the gap",
    "  slow.next ← slow.next.next  // skip the target",
    "  return dummy.next",
  ],
  opsLabel: ["node visit", "node visits"],
  raceHint: "Each tick is one node visit. Both are O(n): the point is doing it in one pass.",
  presets: [
    { label: "[1, 2, 3, 4, 5], n = 2", input: { vals: [1, 2, 3, 4, 5], k: 2 } },
    { label: "Remove the head", input: { vals: [1, 2, 3, 4], k: 4 } },
    { label: "Remove the tail", input: { vals: [7, 3, 9, 1, 8, 2], k: 1 } },
  ],
  inputHint: "values ; n, e.g. 1, 2, 3, 4, 5 ; 2",
  parse(text) {
    const parts = splitTwo(text, "values ; n");
    if (typeof parts === "string") return parts;
    const vals = parseList(parts[0]);
    if (typeof vals === "string") return vals;
    const k = parseInt1(parts[1], "n", 1, vals.length);
    if (typeof k === "string") return k;
    return { vals, k };
  },
  format: ({ vals, k }) => `${vals.join(", ")} ; ${k}`,
  solve({ vals, k }) {
    const r = new Recorder();
    const n = vals.length;
    const labels: (number | string)[] = ["D", ...vals];
    const next = chain(n + 1);
    const pos = rowPos(n + 1);
    let fast: number | null = 0;
    let slow: number | null = 0;
    const view = (tones: Record<number, Tone> = {}, edgeTones: Record<number, Tone> = {}) =>
      listView({
        labels: labels.map(String),
        pos,
        next,
        tones: { 0: "dim", ...tones },
        edgeTones,
        ptrs: { slow, fast },
        vars: [nullVar("slow", slow, labels), nullVar("fast", fast, labels), { label: "gap", value: String(k) }],
      });
    r.push(1, "A dummy D before the head means removing the head is no special case. Both pointers start on D.", view());
    for (let s = 0; s <= k; s++) {
      fast = next[fast!] >= 0 ? next[fast!] : null;
      r.ops++;
      r.push(2, `Move fast ahead (${s + 1} of ${k + 1}) to ${fast === null ? "null" : labels[fast]}.`, view(fast === null ? {} : { [fast]: "compare" }));
    }
    while (fast !== null) {
      fast = next[fast] >= 0 ? next[fast] : null;
      slow = next[slow!];
      r.ops += 2;
      r.push(4, `Move both: fast → ${fast === null ? "null" : labels[fast]}, slow → ${labels[slow]}. The gap stays ${k}.`, view({ [slow]: "active" }));
    }
    const target = next[slow!];
    next[slow!] = next[target];
    r.push(5, `fast fell off the end, so slow is just before the ${k === 1 ? "last node" : `${k}th node from the end`} (${labels[target]}). Skip it.`, view({ [target]: "bad", [slow!]: "active" }, { [slow!]: "write" }));
    r.push(6, `Done in one pass: ${readList(next, next[0], labels)}.`, view({ [target]: "dim" }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "two-pass",
      label: "Two passes (count, then walk)",
      code: ["procedure removeNthFromEnd(head, n)", "  length ← count the nodes", "  walk to node length − n − 1 (the dummy if it's -1)", "  skip the node after it"],
      run({ vals, k }) {
        const r = new Recorder();
        const n = vals.length;
        const labels: (number | string)[] = ["D", ...vals];
        const next = chain(n + 1);
        const pos = rowPos(n + 1);
        const view = (tones: Record<number, Tone>, ptr: number | null, len?: number) =>
          listView({ labels: labels.map(String), pos, next, tones: { 0: "dim", ...tones }, ptrs: { node: ptr }, vars: [{ label: "length", value: len === undefined ? "?" : String(len) }] });
        for (let i = 1; i <= n; i++) {
          r.ops++;
          r.push(1, `Pass 1: count ${labels[i]} (${i}).`, view({ [i]: "compare" }, i, i));
        }
        let node = 0;
        for (let s = 0; s < n - k; s++) {
          node = next[node];
          r.ops++;
          r.push(2, `Pass 2: walk to ${labels[node]}.`, view({ [node]: "active" }, node, n));
        }
        const target = next[node];
        next[node] = next[target];
        r.push(3, `Skip ${labels[target]}: ${readList(next, next[0], labels)}. Correct, but it read the list twice.`, view({ [target]: "bad" }, node, n));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "slow", className: "bg-viz-current" },
    { label: "fast", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Removed", className: "border border-red-500 bg-red-500/15" },
  ],
});

/* ---------- Reorder List ---------- */

const reorderList = defineProblem<number[]>({
  slug: "reorder-list",
  name: "Reorder List",
  code: [
    "procedure reorderList(head)",
    "  slow, fast ← head  // 1. find the middle",
    "  while fast.next and fast.next.next: slow ← slow.next; fast ← fast.next.next",
    "  second ← reverse(slow.next); slow.next ← null  // 2. reverse the back half",
    "  first ← head  // 3. weave the halves together",
    "  while second is not null",
    "    t1 ← first.next; t2 ← second.next",
    "    first.next ← second; second.next ← t1",
    "    first ← t1; second ← t2",
  ],
  opsLabel: ["node visit", "node visits"],
  presets: [
    { label: "[1, 2, 3, 4]", input: [1, 2, 3, 4] },
    { label: "[1, 2, 3, 4, 5]", input: [1, 2, 3, 4, 5] },
    { label: "Eight nodes", input: [1, 2, 3, 4, 5, 6, 7, 8] },
  ],
  inputHint: "list values, e.g. 1, 2, 3, 4, 5",
  parse: (text) => parseList(text, 2),
  format: (xs) => xs.join(", "),
  solve(vals) {
    const r = new Recorder();
    const n = vals.length;
    const next = chain(n);
    const mid = Math.floor((n - 1) / 2);
    // First half along the top, back half along the bottom, placed where it ends up in the answer.
    const pos = vals.map((_, k): [number, number] => (k <= mid ? [(2 * k) / (n - 1), 0.2] : [(2 * (n - 1 - k) + 1) / (n - 1), 0.8]));
    let slow: number | null = 0;
    let fast: number | null = 0;
    const view = (ptrs: Ptrs, tones: Record<number, Tone> = {}, edgeTones: Record<number, Tone> = {}, note?: string) =>
      listView({ labels: vals.map(String), pos, next, tones, edgeTones, ptrs, vars: note ? [{ label: "phase", value: note }] : [] });
    r.push(1, "Goal: L0 → Ln → L1 → Ln-1 → … in place. Three classic moves: find the middle, reverse the back half, then weave.", view({ slow, fast }, {}, {}, "1: find the middle"));
    while (next[fast!] >= 0 && next[next[fast!]] >= 0) {
      slow = next[slow!];
      fast = next[next[fast!]];
      r.ops += 3;
      r.push(2, `slow → ${vals[slow]}, fast → ${vals[fast]}.`, view({ slow, fast }, { [slow]: "active" }, {}, "1: find the middle"));
    }
    r.push(2, `fast can't take two more steps, so slow (${vals[slow!]}) ends the front half.`, view({ slow }, { [slow!]: "good" }, {}, "1: find the middle"));
    let prev = -1;
    let curr = next[slow!];
    next[slow!] = -1;
    while (curr >= 0) {
      const t = next[curr];
      next[curr] = prev;
      r.ops++;
      r.push(3, `Reverse the back half: ${vals[curr]} now points to ${prev < 0 ? "null" : vals[prev]}.`, view({ curr }, { [curr]: "active" }, { [curr]: "write" }, "2: reverse the back half"));
      prev = curr;
      curr = t;
    }
    let first: number = 0;
    let second: number = prev;
    r.push(4, `The back half now runs ${readList(next, second, vals)}. Weave it into the front half.`, view({ first, second }, {}, {}, "3: weave"));
    while (second >= 0) {
      const t1 = next[first];
      const t2 = next[second];
      next[first] = second;
      next[second] = t1;
      r.ops++;
      r.push(7, `${vals[first]} → ${vals[second]} → ${t1 < 0 ? "null" : vals[t1]}.`, view({ first, second }, { [first]: "good", [second]: "good" }, { [first]: "write", [second]: "write" }, "3: weave"));
      first = t1;
      second = t2;
      if (first < 0) break;
    }
    r.push(8, `Done: ${readList(next, 0, vals)}. O(n) time and O(1) extra memory, because only arrows moved.`, view({}, Object.fromEntries(vals.map((_, i) => [i, "good" as Tone]))));
    return { steps: r.steps };
  },
  legend: listLegend,
});

/* ---------- LRU Cache ---------- */

type LruOp = { kind: "get"; key: number } | { kind: "put"; key: number; value: number };
type LruInput = { capacity: number; ops: LruOp[] };

function parseLru(text: string): LruInput | string {
  const parts = splitTwo(text, "capacity ; put 1 1, get 1, …");
  if (typeof parts === "string") return parts;
  const capacity = parseInt1(parts[0], "Capacity", 1, 6);
  if (typeof capacity === "string") return capacity;
  const ops: LruOp[] = [];
  for (const raw of parts[1].split(",").map((x) => x.trim()).filter(Boolean)) {
    const m = /^(get|put)\s+(-?\d+)(?:\s+(-?\d+))?$/i.exec(raw);
    if (!m || (m[1].toLowerCase() === "put" && m[3] === undefined) || (m[1].toLowerCase() === "get" && m[3] !== undefined)) return `Write each operation as "put key value" or "get key".`;
    const key = Number(m[2]);
    if (key < 0 || key > 99) return "Keys must be 0–99.";
    ops.push(m[1].toLowerCase() === "get" ? { kind: "get", key } : { kind: "put", key, value: Number(m[3]) });
  }
  if (!ops.length || ops.length > 14) return "Give 1 to 14 operations.";
  return { capacity, ops };
}

const fmtOp = (o: LruOp) => (o.kind === "get" ? `get ${o.key}` : `put ${o.key} ${o.value}`);

/** Draws the cache as a list, most recently used on the left. */
function lruView(order: { key: number; value: number }[], cap: number, tones: Record<number, Tone>, vars: Var[], outputs: string[], mapLabel = "map keys"): GraphView {
  const slots = Math.max(cap, order.length);
  return {
    kind: "graph",
    nodes: order.map((e, i) => ({ label: `${e.key}:${e.value}`, tone: tones[e.key] ?? "idle", badge: i === 0 ? "most recent" : i === order.length - 1 ? "LRU" : undefined })),
    edges: order.slice(1).map((_, i) => ({ from: i, to: i + 1, arrow: true })),
    pos: order.map((_, i): [number, number] => [slots === 1 ? 0.5 : i / (slots - 1), 0.4]),
    list: { label: mapLabel, items: [...order].sort((a, b) => a.key - b.key).map((e) => String(e.key)) },
    vars,
    results: { label: "get results", items: [...outputs] },
  };
}

const lruCache = defineProblem<LruInput>({
  slug: "lru-cache",
  name: "LRU Cache",
  code: [
    "class LRUCache(capacity)",
    "  map: key → node; list: most recently used at the front",
    "procedure get(key)",
    "  if key is not in map: return -1",
    "  move map[key] to the front; return its value",
    "procedure put(key, value)",
    "  if key is in map: update it and move it to the front",
    "  else",
    "    add a new node at the front; map[key] ← node",
    "    if size > capacity: drop the last node and its key  // least recently used",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one step: one O(1) hash map + list operation, or one key checked while scanning the array.",
  presets: [
    { label: "LeetCode example", input: { capacity: 2, ops: [{ kind: "put", key: 1, value: 1 }, { kind: "put", key: 2, value: 2 }, { kind: "get", key: 1 }, { kind: "put", key: 3, value: 3 }, { kind: "get", key: 2 }, { kind: "put", key: 4, value: 4 }, { kind: "get", key: 1 }, { kind: "get", key: 3 }, { kind: "get", key: 4 }] } },
    { label: "Capacity 4, hot key", input: { capacity: 4, ops: [{ kind: "put", key: 1, value: 10 }, { kind: "put", key: 2, value: 20 }, { kind: "put", key: 3, value: 30 }, { kind: "put", key: 4, value: 40 }, { kind: "get", key: 1 }, { kind: "put", key: 5, value: 50 }, { kind: "get", key: 2 }, { kind: "get", key: 1 }, { kind: "put", key: 6, value: 60 }, { kind: "get", key: 3 }, { kind: "get", key: 1 }] } },
  ],
  inputHint: "capacity ; operations, e.g. 2 ; put 1 1, put 2 2, get 1, put 3 3, get 2",
  parse: parseLru,
  format: ({ capacity, ops }) => `${capacity} ; ${ops.map(fmtOp).join(", ")}`,
  solve({ capacity, ops }) {
    const r = new Recorder();
    let order: { key: number; value: number }[] = [];
    const outputs: string[] = [];
    const vars = (op?: LruOp): Var[] => [{ label: "operation", value: op ? fmtOp(op) : "—" }, { label: "size", value: `${order.length} / ${capacity}` }];
    r.push(1, "A hash map finds any node in O(1); a doubly linked list keeps them in order of use and can move or drop a node in O(1). Together, every operation is O(1).", lruView(order, capacity, {}, vars(), outputs));
    for (const op of ops) {
      r.ops++;
      const at = order.findIndex((e) => e.key === op.key);
      if (op.kind === "get") {
        if (at < 0) {
          outputs.push("-1");
          r.push(3, `get ${op.key}: not in the map. Return -1.`, lruView(order, capacity, {}, vars(op), outputs));
          continue;
        }
        const [e] = order.splice(at, 1);
        order = [e, ...order];
        outputs.push(String(e.value));
        r.push(4, `get ${op.key}: the map points straight at its node. Unlink it and put it at the front (just used). Return ${e.value}.`, lruView(order, capacity, { [op.key]: "active" }, vars(op), outputs));
        continue;
      }
      if (at >= 0) {
        order.splice(at, 1);
        order = [{ key: op.key, value: op.value }, ...order];
        r.push(6, `put ${op.key}: already cached. Update the value to ${op.value} and move it to the front.`, lruView(order, capacity, { [op.key]: "write" }, vars(op), outputs));
        continue;
      }
      order = [{ key: op.key, value: op.value }, ...order];
      if (order.length > capacity) {
        const gone = order[order.length - 1];
        r.push(8, `put ${op.key}: new key, add a node at the front. Now there are ${order.length} entries, one too many.`, lruView(order, capacity, { [op.key]: "write", [gone.key]: "bad" }, vars(op), outputs));
        order.pop();
        r.push(9, `Evict ${gone.key}, the least recently used: the node at the back, and its map entry.`, lruView(order, capacity, { [op.key]: "write" }, vars(op), outputs));
      } else {
        r.push(8, `put ${op.key}: new key, add a node at the front and to the map.`, lruView(order, capacity, { [op.key]: "write" }, vars(op), outputs));
      }
    }
    r.push(0, `Done: ${ops.length} operations in ${r.ops} steps, one each. get results: ${fmtList(outputs)}.`, lruView(order, capacity, {}, vars(), outputs));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "array",
      label: "Array scan",
      code: ["class LRUCache(capacity)", "  entries: array, most recent first", "procedure get(key)", "  scan entries for key  // O(n)", "  if found: move it to the front", "procedure put(key, value)", "  scan entries for key; update or insert at the front", "  if too many: drop the last one"],
      run({ capacity, ops }) {
        const r = new Recorder();
        let order: { key: number; value: number }[] = [];
        const outputs: string[] = [];
        const vars = (op?: LruOp): Var[] => [{ label: "operation", value: op ? fmtOp(op) : "—" }];
        r.push(1, "No hash map: every get and put scans the array to find the key.", lruView(order, capacity, {}, vars(), outputs, "array"));
        for (const op of ops) {
          let at = -1;
          for (let i = 0; i < order.length; i++) {
            r.ops++;
            const hit = order[i].key === op.key;
            r.push(3, `${fmtOp(op)}: check ${order[i].key}${hit ? ": found." : "."}`, lruView(order, capacity, { [order[i].key]: hit ? "good" : "compare" }, vars(op), outputs, "array"));
            if (hit) {
              at = i;
              break;
            }
          }
          if (!order.length) r.ops++;
          if (op.kind === "get") {
            if (at < 0) outputs.push("-1");
            else {
              const [e] = order.splice(at, 1);
              order = [e, ...order];
              outputs.push(String(e.value));
            }
          } else {
            if (at >= 0) order.splice(at, 1);
            order = [{ key: op.key, value: op.value }, ...order];
            if (order.length > capacity) order.pop();
          }
          r.push(op.kind === "get" ? 4 : 6, `${fmtOp(op)} done.`, lruView(order, capacity, { [op.key]: "active" }, vars(op), outputs, "array"));
        }
        r.push(0, `Done after ${r.ops} steps: each operation paid for a scan.`, lruView(order, capacity, {}, vars(), outputs, "array"));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Just used", className: "bg-viz-current" },
    { label: "Added / updated", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Evicted", className: "border border-red-500 bg-red-500/15" },
  ],
});

export const linkedListProblems: Record<string, AnyProblem> = Object.fromEntries(
  [reverseList, mergeTwo, listCycle, removeNth, reorderList, lruCache].map((p) => [p.slug, p]),
);
