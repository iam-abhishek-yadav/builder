/**
 * Heap / priority queue problems. Heaps are drawn as the binary tree they really are (index i has
 * children 2i + 1 and 2i + 2). One op = one comparison or one element moved (a heap swap, a
 * shift in a sorted list, a write in merge sort), so heaps and their rivals are counted the same way.
 */
import { defineProblem, fmtList, parseInts, Recorder, splitTwo, type AnyProblem, type ArrayView, type GraphView, type Tone, type Var } from "./types";

/* ---------- Instrumented heap ---------- */

export type HItem = { key: number; label: string; badge?: string };

/** A binary heap that counts comparisons and swaps on a Recorder, and reports each swap. */
class CountingHeap {
  a: HItem[] = [];
  /** Called after each swap with a note and the two indexes involved. */
  onSwap: (note: string, hot: number[]) => void = () => {};
  constructor(
    private rec: Recorder,
    readonly max: boolean,
  ) {}
  get size() {
    return this.a.length;
  }
  top() {
    return this.a[0];
  }
  /** Whether x belongs above y. One comparison. */
  private above(x: HItem, y: HItem) {
    this.rec.ops++;
    return this.max ? x.key > y.key : x.key < y.key;
  }
  private swap(i: number, j: number) {
    this.rec.ops++;
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
  }
  push(x: HItem) {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.above(a[i], a[p])) break;
      this.swap(i, p);
      this.onSwap(`${a[p].label} is ${this.max ? "bigger" : "smaller"} than its parent ${a[i].label}: swap them.`, [p, i]);
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      this.siftDown(0);
    }
    return top;
  }
  replaceTop(x: HItem) {
    const old = this.a[0];
    this.a[0] = x;
    this.siftDown(0);
    return old;
  }
  private siftDown(i: number) {
    const a = this.a;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < a.length && this.above(a[l], a[m])) m = l;
      if (r < a.length && this.above(a[r], a[m])) m = r;
      if (m === i) return;
      this.swap(i, m);
      this.onSwap(`${a[m].label} is ${this.max ? "smaller" : "bigger"} than its child ${a[i].label}: swap them.`, [i, m]);
      i = m;
    }
  }
}

/** Nodes, edges and positions for one heap drawn between x0 and x1. */
function heapParts(a: HItem[], tones: Record<number, Tone>, x0: number, x1: number, depth: number, offset: number, rootBadge?: string) {
  const nodes = a.map((it, i) => ({ label: it.label, tone: tones[i] ?? "idle", badge: i === 0 && rootBadge ? rootBadge : it.badge }));
  const edges = a.flatMap((_, i) => [2 * i + 1, 2 * i + 2].filter((c) => c < a.length).map((c) => ({ from: offset + i, to: offset + c })));
  const pos = a.map((_, i): [number, number] => {
    const d = Math.floor(Math.log2(i + 1));
    const p = i - (2 ** d - 1);
    // At least 3 levels of spacing, so a shallow heap isn't stretched to the full height.
    return [x0 + ((x1 - x0) * (p + 0.5)) / 2 ** d, d / Math.max(3, depth)];
  });
  return { nodes, edges, pos };
}

const heapDepth = (n: number) => (n > 1 ? Math.floor(Math.log2(n)) : 0);

function heapView(h: CountingHeap, tones: Record<number, Tone>, rest: { list?: GraphView["list"]; vars: Var[]; results?: GraphView["results"] }): GraphView {
  const parts = heapParts(h.a, tones, 0, 1, Math.max(1, heapDepth(h.size)), 0);
  return { kind: "graph", ...parts, ...rest };
}

const hot = (idx: number[], tone: Tone = "active") => Object.fromEntries(idx.map((i) => [i, tone])) as Record<number, Tone>;

/* ---------- Merge sort, recorded (the "just sort it" rival) ---------- */

/** Sorts items with merge sort, pushing a step per comparison. Returns the sorted copy. */
export function recordMergeSort(r: Recorder, items: HItem[], desc: boolean, extraVars: () => Var[]) {
  const arr = [...items];
  const view = (tones: Record<number, Tone>, ptrs: { label: string; index: number }[] = []): ArrayView => ({
    kind: "array",
    cells: arr.map((it, i) => ({ value: it.label, tone: tones[i] ?? "idle" })),
    pointers: ptrs,
    vars: extraVars(),
  });
  const sort = (lo: number, hi: number) => {
    if (hi - lo < 1) return;
    const mid = (lo + hi) >> 1;
    sort(lo, mid);
    sort(mid + 1, hi);
    const out: HItem[] = [];
    let i = lo;
    let j = mid + 1;
    while (i <= mid && j <= hi) {
      r.ops++;
      const takeLeft = desc ? arr[i].key >= arr[j].key : arr[i].key <= arr[j].key;
      r.push(2, `Merge sort: compare ${arr[i].label} and ${arr[j].label}.`, view({ [i]: "compare", [j]: "compare" }, [
        { label: "i", index: i },
        { label: "j", index: j },
      ]));
      out.push(takeLeft ? arr[i++] : arr[j++]);
    }
    while (i <= mid) out.push(arr[i++]);
    while (j <= hi) out.push(arr[j++]);
    for (let k = 0; k < out.length; k++) {
      arr[lo + k] = out[k];
      r.ops++;
    }
    const tones: Record<number, Tone> = {};
    for (let k = lo; k <= hi; k++) tones[k] = "write";
    r.push(2, `Write the merged run back (${out.length} moves).`, view(tones));
  };
  sort(0, arr.length - 1);
  return arr;
}

const mergeSortCode = (what: string, then: string) => [
  `procedure ${what}`,
  "  sort everything  // merge sort: O(n log n)",
  "    (compare the fronts of two sorted runs, take the smaller)",
  `  ${then}`,
];

/* ---------- Kth largest element ---------- */

type KInput = { nums: number[]; k: number };

function parseNumsK(text: string, maxLen: number): KInput | string {
  const parts = splitTwo(text, "numbers ; k");
  if (typeof parts === "string") return parts;
  const nums = parseInts(parts[0], { min: -99, max: 99, minLen: 2, maxLen });
  if (typeof nums === "string") return nums;
  const k = Number(parts[1]);
  if (!Number.isInteger(k) || k < 1 || k > nums.length) return `k must be from 1 to ${nums.length}.`;
  return { nums, k };
}

const kthLargest = defineProblem<KInput>({
  slug: "kth-largest-element-in-an-array",
  name: "Kth Largest Element in an Array",
  code: [
    "procedure findKthLargest(nums, k)",
    "  heap ← empty min-heap",
    "  for each x in nums",
    "    if size(heap) < k",
    "      heap.push(x)  // sift up",
    "    else if x > heap.top",
    "      heap.replaceTop(x)  // sift down",
    "  return heap.top  // the smallest of the k largest",
  ],
  opsLabel: ["comparison or move", "comparisons and moves"],
  presets: [
    { label: "[3, 2, 1, 5, 6, 4], k = 2", input: { nums: [3, 2, 1, 5, 6, 4], k: 2 } },
    { label: "[3, 2, 3, 1, 2, 4, 5, 5, 6], k = 4", input: { nums: [3, 2, 3, 1, 2, 4, 5, 5, 6], k: 4 } },
    { label: "16 numbers, k = 3", input: { nums: [27, 4, 61, 13, 8, 45, 92, 30, 17, 76, 2, 54, 38, 69, 21, 85], k: 3 } },
  ],
  inputHint: "numbers ; k, e.g. 3, 2, 1, 5, 6, 4 ; 2",
  parse: (text) => parseNumsK(text, 16),
  format: ({ nums, k }) => `${nums.join(", ")} ; ${k}`,
  solve({ nums, k }) {
    const r = new Recorder();
    const h = new CountingHeap(r, false);
    let i = 0;
    let line = 4;
    const view = (tones: Record<number, Tone> = {}) =>
      heapView(h, tones, {
        list: { label: "still to read", items: nums.slice(i + 1).map(String) },
        vars: [
          { label: "x", value: String(nums[i] ?? "–") },
          { label: "heap", value: `${h.size} / ${k}` },
          { label: "top", value: h.size ? h.top().label : "–", tone: "accent" },
        ],
      });
    h.onSwap = (note, idx) => r.push(line, note, view(hot(idx)));
    r.push(1, `Keep the ${k} largest values seen so far in a min-heap. Its top is the smallest of them: the one to beat.`, view());
    for (i = 0; i < nums.length; i++) {
      const x = nums[i];
      if (h.size < k) {
        line = 4;
        h.push({ key: x, label: String(x) });
        r.push(4, `The heap has room: push ${x}.`, view(hot([h.a.findIndex((it) => it.label === String(x))])));
        continue;
      }
      r.ops++;
      const top = h.top();
      if (x > top.key) {
        r.push(5, `${x} beats the top, ${top.label}. ${top.label} can't be among the ${k} largest any more: replace it with ${x}.`, view({ 0: "compare" }));
        line = 6;
        h.replaceTop({ key: x, label: String(x) });
        r.push(6, `Settled. The top is now ${h.top().label}.`, view());
      } else r.push(5, `${x} isn't bigger than the top, ${top.label}: it can't be among the ${k} largest. Skip it.`, view({ 0: "dim" }));
    }
    i = nums.length;
    r.push(7, `Every number read. The top of the heap, ${h.top().label}, is the ${k}${k === 1 ? "st" : k === 2 ? "nd" : k === 3 ? "rd" : "th"} largest. The heap never held more than ${k} values.`, view({ 0: "good" }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "sort",
      label: "Sort everything, then index",
      code: mergeSortCode("findKthLargest(nums, k)", "return sorted[n − k]"),
      run({ nums, k }) {
        const r = new Recorder();
        const sorted = recordMergeSort(r, nums.map((x) => ({ key: x, label: String(x) })), false, () => [{ label: "work", value: String(r.ops) }]);
        const idx = nums.length - k;
        r.push(3, `Sorted. The ${k} largest are the last ${k}; the answer is ${sorted[idx].label}. All n values were sorted to answer a question about ${k} of them.`, {
          kind: "array",
          cells: sorted.map((it, j) => ({ value: it.label, tone: j === idx ? "good" : j > idx ? "write" : "idle" })),
          pointers: [{ label: "n−k", index: idx }],
          vars: [{ label: "answer", value: sorted[idx].label, tone: "good" }],
        });
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Moving / just pushed", className: "bg-viz-current" },
    { label: "Top being challenged", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Answer", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Sorted run (rival)", className: "border border-sky-500 bg-sky-500/20" },
  ],
});

/* ---------- Top K frequent elements ---------- */

function countOf(nums: number[]) {
  const m = new Map<number, number>();
  for (const x of nums) m.set(x, (m.get(x) ?? 0) + 1);
  return m;
}

const topKFrequent = defineProblem<KInput>({
  slug: "top-k-frequent-elements",
  name: "Top K Frequent Elements",
  code: [
    "procedure topKFrequent(nums, k)",
    "  count ← how often each value appears  // one pass",
    "  heap ← empty min-heap, ordered by count",
    "  for each (value, c) in count",
    "    heap.push((c, value))",
    "    if size(heap) > k",
    "      heap.pop()  // drop the least frequent",
    "  return the values left in heap",
  ],
  opsLabel: ["comparison or move", "comparisons and moves"],
  raceHint: "One tick is one comparison or one element moved. Counting the values costs the same for all three, one step per number.",
  presets: [
    { label: "[1, 1, 1, 2, 2, 3], k = 2", input: { nums: [1, 1, 1, 2, 2, 3], k: 2 } },
    { label: "Many distinct values, k = 2", input: { nums: [4, 7, 4, 9, 1, 7, 4, 3, 8, 7, 2, 5, 6, 4, 9, 0], k: 2 } },
    { label: "k = 1", input: { nums: [5, 3, 5, 8, 3, 5, 1, 9, 5, 2], k: 1 } },
  ],
  inputHint: "numbers ; k, e.g. 1, 1, 1, 2, 2, 3 ; 2",
  parse(text) {
    const q = parseNumsK(text, 16);
    if (typeof q === "string") return q;
    const distinct = new Set(q.nums).size;
    return q.k <= distinct ? q : `k must be at most ${distinct}, the number of different values.`;
  },
  format: ({ nums, k }) => `${nums.join(", ")} ; ${k}`,
  solve({ nums, k }) {
    const r = new Recorder();
    const h = new CountingHeap(r, false);
    const counts = [...countOf(nums)];
    let line = 4;
    const view = (tones: Record<number, Tone> = {}) =>
      heapView(h, tones, {
        list: { label: "counts", items: counts.map(([v, c]) => `${v}×${c}`) },
        vars: [{ label: "heap", value: `${h.size} / ${k}` }],
        results: { label: "Top k", items: h.a.map((it) => it.label) },
      });
    h.onSwap = (note, idx) => r.push(line, note, view(hot(idx)));
    r.ops += nums.length;
    r.push(1, `Count each value in one pass (${nums.length} steps): ${counts.map(([v, c]) => `${v} appears ${c}×`).join(", ")}.`, view());
    for (const [v, c] of counts) {
      line = 4;
      h.push({ key: c, label: `${v}×${c}` });
      r.push(4, `Push ${v} with count ${c}.`, view());
      if (h.size > k) {
        r.push(6, `The heap holds ${h.size}, one too many. Pop the top: ${h.top().label} is the least frequent of them.`, view({ 0: "bad" }));
        line = 6;
        h.pop();
        r.push(6, `Back to ${k}.`, view());
      }
    }
    r.push(7, `Done. The ${k} most frequent: ${h.a.map((it) => it.label.split("×")[0]).join(", ")}.`, view(hot(h.a.map((_, i) => i), "good")));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "sort",
      label: "Sort the counts",
      code: mergeSortCode("topKFrequent(nums, k)", "return the first k values"),
      run({ nums, k }) {
        const r = new Recorder();
        r.ops += nums.length;
        const counts = [...countOf(nums)];
        r.push(1, `Count each value (${nums.length} steps), then sort all ${counts.length} values by count.`, {
          kind: "array",
          cells: counts.map(([v, c]) => ({ value: `${v}×${c}`, tone: "idle" })),
          pointers: [],
          vars: [],
        });
        const sorted = recordMergeSort(r, counts.map(([v, c]) => ({ key: c, label: `${v}×${c}` })), true, () => []);
        r.push(3, `Sorted by count. Take the first ${k}: ${sorted.slice(0, k).map((it) => it.label.split("×")[0]).join(", ")}.`, {
          kind: "array",
          cells: sorted.map((it, i) => ({ value: it.label, tone: i < k ? "good" : "idle" })),
          pointers: [],
          vars: [],
        });
        return { steps: r.steps };
      },
    },
    {
      id: "bucket",
      label: "Bucket sort by count",
      code: [
        "procedure topKFrequent(nums, k)",
        "  count ← how often each value appears",
        "  bucket[c] ← the values that appear c times",
        "  for c = n down to 1",
        "    take values from bucket[c] until there are k",
      ],
      run({ nums, k }) {
        const r = new Recorder();
        r.ops += nums.length;
        const counts = [...countOf(nums)];
        const buckets: number[][] = Array.from({ length: nums.length + 1 }, () => []);
        const taken: number[] = [];
        const view = (cur: number | null, tone: Tone = "active"): ArrayView => ({
          kind: "array",
          cells: buckets.slice(1).map((b, i) => ({ value: b.join(" ") || "·", tone: cur === i + 1 ? tone : b.length ? "write" : "idle" })),
          pointers: cur === null ? [] : [{ label: "c", index: cur - 1 }],
          vars: [
            { label: "buckets", value: `count 1 … ${nums.length}` },
            { label: "taken", value: fmtList(taken), tone: "good" },
          ],
        });
        for (const [v, c] of counts) {
          r.ops++;
          buckets[c].push(v);
          r.push(2, `${v} appears ${c}×: drop it in bucket ${c}. No comparisons needed.`, view(c, "write"));
        }
        for (let c = nums.length; c >= 1 && taken.length < k; c--) {
          r.ops++;
          if (!buckets[c].length) {
            r.push(3, `Bucket ${c} is empty.`, view(c, "dim"));
            continue;
          }
          for (const v of buckets[c]) if (taken.length < k) taken.push(v);
          r.push(4, `Bucket ${c} holds ${buckets[c].join(", ")}: take ${taken.length >= k ? "what's needed" : "them"}.`, view(c, "good"));
        }
        r.push(4, `Done: ${fmtList(taken)}. Linear time, but walking down from bucket ${nums.length} costs a step per empty bucket.`, view(null));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Moving", className: "bg-viz-current" },
    { label: "Being dropped", className: "border border-red-500 bg-red-500/15" },
    { label: "Top k", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Merge k sorted lists ---------- */

type Lists = number[][];

const mergeK = defineProblem<Lists>({
  slug: "merge-k-sorted-lists",
  name: "Merge k Sorted Lists",
  code: [
    "procedure mergeKLists(lists)",
    "  heap ← min-heap of each list's first node",
    "  while heap is not empty",
    "    node ← heap.top  // smallest head of all",
    "    append node to the result",
    "    if node has a next node",
    "      heap.replaceTop(node.next)  // sift down",
    "    else",
    "      heap.pop()  // that list is used up",
  ],
  opsLabel: ["comparison or move", "comparisons and moves"],
  presets: [
    { label: "[1,4,5] [1,3,4] [2,6]", input: [[1, 4, 5], [1, 3, 4], [2, 6]] },
    { label: "8 lists in separate ranges", input: [[13, 14, 15], [1, 2, 3], [19, 20, 21], [7, 8, 9], [22, 23, 24], [4, 5, 6], [16, 17, 18], [10, 11, 12]] },
    { label: "8 interleaved lists", input: [[4, 40], [11, 33], [2, 25], [18, 29], [7, 36], [14, 22], [1, 38], [9, 31]] },
  ],
  inputHint: "sorted lists separated by ;  e.g. 1 4 5 ; 1 3 4 ; 2 6",
  parse(text) {
    const parts = text.split(";").map((s) => s.trim()).filter(Boolean);
    if (parts.length < 2 || parts.length > 8) return "Give 2–8 lists, separated by ;";
    const lists: Lists = [];
    for (const p of parts) {
      const nums = parseInts(p, { min: -99, max: 99, minLen: 1, maxLen: 5 });
      if (typeof nums === "string") return `Each list: ${nums.charAt(0).toLowerCase()}${nums.slice(1)}`;
      if (nums.some((x, i) => i && x < nums[i - 1])) return `Each list must be sorted: ${p} isn't.`;
      lists.push(nums);
    }
    return lists;
  },
  format: (lists) => lists.map((l) => l.join(" ")).join(" ; "),
  solve(lists) {
    const r = new Recorder();
    const h = new CountingHeap(r, false);
    const pos = lists.map(() => 0);
    const out: number[] = [];
    let line = 1;
    const view = (tones: Record<number, Tone> = {}) =>
      heapView(h, tones, {
        list: { label: "merged", items: out.map(String) },
        vars: lists.map((l, i) => ({ label: `L${i + 1}`, value: l.slice(pos[i]).join(" ") || "done" })),
      });
    h.onSwap = (note, idx) => r.push(line, note, view(hot(idx)));
    r.push(1, `Put the first node of each of the ${lists.length} lists in a min-heap. The heap only ever holds one node per list.`, view());
    for (let i = 0; i < lists.length; i++) {
      h.push({ key: lists[i][0], label: String(lists[i][0]), badge: `L${i + 1}` });
      pos[i] = 1;
      r.push(1, `Push ${lists[i][0]}, the head of L${i + 1}.`, view());
    }
    while (h.size) {
      const top = h.top();
      const li = Number(top.badge!.slice(1)) - 1;
      out.push(top.key);
      if (pos[li] < lists[li].length) {
        const next = lists[li][pos[li]++];
        r.push(6, `The smallest head is ${top.label} from L${li + 1}: append it. L${li + 1}'s next node, ${next}, takes its place at the top and sifts down.`, view({ 0: "good" }));
        line = 6;
        h.replaceTop({ key: next, label: String(next), badge: top.badge });
      } else {
        r.push(8, `The smallest head is ${top.label} from L${li + 1}: append it. L${li + 1} is used up, so the heap shrinks.`, view({ 0: "good" }));
        line = 8;
        h.pop();
      }
    }
    r.push(2, `Merged ${out.length} values. Each one cost about log k heap work, k = ${lists.length}.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "scan",
      label: "Scan every head each time",
      code: [
        "procedure mergeKLists(lists)",
        "  while some list is not empty",
        "    compare the heads of all k lists",
        "    append the smallest, advance its list",
      ],
      run(lists) {
        const r = new Recorder();
        const pos = lists.map(() => 0);
        const out: number[] = [];
        const view = (tones: Record<number, Tone>, best: number | null): ArrayView => ({
          kind: "array",
          cells: lists.map((l, i) => ({ value: pos[i] < l.length ? String(l[pos[i]]) : "–", tone: tones[i] ?? (pos[i] < l.length ? "idle" : "dim") })),
          pointers: best === null ? [] : [{ label: "min", index: best }],
          vars: [{ label: "merged", value: fmtList(out) }],
        });
        r.push(1, `Look at the head of every list, every time.`, view({}, null));
        for (;;) {
          let best = -1;
          for (let i = 0; i < lists.length; i++) {
            if (pos[i] >= lists[i].length) continue;
            if (best === -1) {
              best = i;
              continue;
            }
            r.ops++;
            r.push(2, `Compare ${lists[i][pos[i]]} (L${i + 1}) with the smallest so far, ${lists[best][pos[best]]} (L${best + 1}).`, view({ [i]: "compare", [best]: "active" }, best));
            if (lists[i][pos[i]] < lists[best][pos[best]]) best = i;
          }
          if (best === -1) break;
          out.push(lists[best][pos[best]++]);
          r.push(3, `Append ${out[out.length - 1]} from L${best + 1}.`, view({ [best]: "good" }, best));
        }
        r.push(1, `Merged ${out.length} values, comparing up to ${lists.length - 1} heads for every one of them.`, view({}, null));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Moving / compared", className: "bg-viz-current" },
    { label: "Smallest head, appended", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Find median from data stream ---------- */

const median = defineProblem<number[]>({
  slug: "find-median-from-data-stream",
  name: "Find Median from Data Stream",
  code: [
    "procedure addNum(x)",
    "  if low is empty or x ≤ low.top",
    "    low.push(x)   // max-heap: the smaller half",
    "  else",
    "    high.push(x)  // min-heap: the larger half",
    "  if size(low) > size(high) + 1: move low.top to high",
    "  if size(high) > size(low): move high.top to low",
    "",
    "procedure findMedian()",
    "  if the sizes match: return (low.top + high.top) / 2",
    "  return low.top",
  ],
  opsLabel: ["comparison or move", "comparisons and moves"],
  raceHint: "One tick is one comparison or one element moved: heap swaps for the heaps, shifting values over for the sorted list.",
  presets: [
    { label: "1, 2, 3 (LeetCode)", input: [1, 2, 3] },
    { label: "Falling stream of 16", input: [90, 84, 79, 73, 70, 64, 58, 55, 49, 43, 38, 31, 27, 20, 14, 8] },
    { label: "Random stream of 16", input: [41, 7, 63, 22, 85, 14, 50, 9, 71, 33, 2, 58, 27, 90, 46, 18] },
    { label: "Rising stream (the list's best case)", input: [3, 7, 10, 12, 15, 19, 22, 26, 30, 33, 35, 40, 44, 47, 51, 56] },
  ],
  inputHint: "up to 16 numbers, in the order they arrive",
  parse: (text) => parseInts(text, { min: -99, max: 99, minLen: 1, maxLen: 16 }),
  format: (nums) => nums.join(", "),
  solve(nums) {
    const r = new Recorder();
    const low = new CountingHeap(r, true);
    const high = new CountingHeap(r, false);
    const medians: string[] = [];
    let i = 0;
    let line = 2;
    const fmtMed = () => (low.size === high.size ? String((low.top().key + high.top().key) / 2) : low.top().label);
    const view = (lowTones: Record<number, Tone> = {}, highTones: Record<number, Tone> = {}): GraphView => {
      const depth = Math.max(1, heapDepth(low.size), heapDepth(high.size));
      const a = heapParts(low.a, lowTones, 0, 0.45, depth, 0, "max-heap");
      const b = heapParts(high.a, highTones, 0.55, 1, depth, low.size, "min-heap");
      return {
        kind: "graph",
        nodes: [...a.nodes, ...b.nodes],
        edges: [...a.edges, ...b.edges],
        pos: [...a.pos, ...b.pos],
        list: { label: "still to come", items: nums.slice(i + 1).map(String) },
        vars: [
          { label: "low (max-heap)", value: `${low.size}` },
          { label: "high (min-heap)", value: `${high.size}` },
          { label: "median", value: low.size ? fmtMed() : "–", tone: "accent" },
        ],
        results: { label: "Medians after each number", items: [...medians] },
      };
    };
    let swapIn: CountingHeap = low;
    const onSwap = (note: string, idx: number[]) => r.push(line, note, swapIn === low ? view(hot(idx)) : view({}, hot(idx)));
    low.onSwap = onSwap;
    high.onSwap = onSwap;
    r.push(0, `Keep the smaller half in a max-heap (left) and the larger half in a min-heap (right). The median is always at the top of one or both.`, view());
    for (i = 0; i < nums.length; i++) {
      const x = nums[i];
      let toLow = true;
      if (low.size) {
        r.ops++;
        toLow = x <= low.top().key;
      }
      line = toLow ? 2 : 4;
      swapIn = toLow ? low : high;
      (toLow ? low : high).push({ key: x, label: String(x) });
      r.push(
        line,
        low.size === 1 && toLow && high.size === 0
          ? `${x} is the first number: it goes in low.`
          : `${x} ${toLow ? `≤ ${low.size > 1 ? "the top of low" : "low's top"}: it belongs to the smaller half` : `> low's top: it belongs to the larger half`}.`,
        toLow ? view(hot([low.a.findIndex((it) => it.key === x)])) : view({}, hot([high.a.findIndex((it) => it.key === x)])),
      );
      if (low.size > high.size + 1) {
        const moved = low.top();
        line = 5;
        swapIn = low;
        r.push(5, `low has ${low.size}, high has ${high.size}: too lopsided. Move low's top, ${moved.label}, across.`, view({ 0: "compare" }));
        low.pop();
        swapIn = high;
        high.push(moved);
      } else if (high.size > low.size) {
        const moved = high.top();
        line = 6;
        swapIn = high;
        r.push(6, `high has more than low. Move high's top, ${moved.label}, across.`, view({}, { 0: "compare" }));
        high.pop();
        swapIn = low;
        low.push(moved);
      }
      medians.push(fmtMed());
      r.push(low.size === high.size ? 9 : 10, `Median after ${i + 1} number${i ? "s" : ""}: ${fmtMed()}${low.size === high.size ? ` (the average of ${low.top().label} and ${high.top().label})` : ` (low's top)`}.`, view({ 0: "good" }, low.size === high.size ? { 0: "good" } : {}));
    }
    i = nums.length;
    r.push(9, `Done. Each number cost O(log n): a push, and at most one move between the heaps.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "sorted-list",
      label: "Keep a sorted list",
      code: [
        "procedure addNum(x)",
        "  find x's place in list  // binary search",
        "  shift everything after it one step right",
        "  put x in the gap",
        "",
        "procedure findMedian()",
        "  return the middle value (or the middle two, averaged)",
      ],
      run(nums) {
        const r = new Recorder();
        const list: number[] = [];
        const medians: string[] = [];
        const med = () => (list.length % 2 ? String(list[list.length >> 1]) : String((list[list.length / 2 - 1] + list[list.length / 2]) / 2));
        const view = (tones: Record<number, Tone>, ptr: number | null): ArrayView => ({
          kind: "array",
          cells: list.map((x, i) => ({ value: String(x), tone: tones[i] ?? "idle" })),
          pointers: ptr === null ? [] : [{ label: "x", index: ptr }],
          vars: [
            { label: "median", value: list.length ? med() : "–", tone: "accent" },
            { label: "medians", value: medians.join(", ") || "–" },
          ],
        });
        r.push(0, `Keep every number in one sorted list; the median is in the middle.`, view({}, null));
        for (const x of nums) {
          let lo = 0;
          let hi = list.length;
          while (lo < hi) {
            r.ops++;
            const mid = (lo + hi) >> 1;
            if (list[mid] <= x) lo = mid + 1;
            else hi = mid;
          }
          const shifts = list.length - lo;
          r.ops += shifts + 1;
          list.splice(lo, 0, x);
          const tones: Record<number, Tone> = { [lo]: "active" };
          for (let j = lo + 1; j < list.length; j++) tones[j] = "write";
          medians.push(med());
          r.push(2, `${x} goes at position ${lo}${shifts ? `: shift the ${shifts} value${shifts === 1 ? "" : "s"} after it one step right` : ", at the end: nothing to shift"}. Median: ${med()}.`, view(tones, lo));
        }
        r.push(6, `Done. Finding the place is quick, but making room can mean shifting the whole list: O(n) per number.`, view({}, null));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Moving / just added", className: "bg-viz-current" },
    { label: "Crossing to the other heap", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Median", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Shifted right (rival)", className: "border border-sky-500 bg-sky-500/20" },
  ],
});

/* ---------- K Closest Points to Origin ---------- */

type PointsInput = { pts: [number, number][]; k: number };

const ptLabel = ([x, y]: [number, number]) => `${x},${y}`;
const d2 = ([x, y]: [number, number]) => x * x + y * y;

const kClosest = defineProblem<PointsInput>({
  slug: "k-closest-points-to-origin",
  name: "K Closest Points to Origin",
  code: [
    "procedure kClosest(points, k)",
    "  heap ← empty max-heap, keyed by x² + y²",
    "  for each point p",
    "    if size(heap) < k",
    "      heap.push(p)  // sift up",
    "    else if dist(p) < dist(heap.top)",
    "      heap.replaceTop(p)  // sift down",
    "  return everything in the heap",
  ],
  opsLabel: ["comparison or move", "comparisons and moves"],
  presets: [
    { label: "LeetCode example, k = 2", input: { pts: [[3, 3], [5, -1], [-2, 4]], k: 2 } },
    { label: "Ten points, k = 3", input: { pts: [[1, 3], [-2, 2], [5, 8], [0, 1], [7, -4], [-3, -3], [2, -1], [6, 6], [-1, -5], [4, 0]], k: 3 } },
    { label: "Twelve points, k = 2", input: { pts: [[9, 9], [-8, 7], [6, -9], [1, 1], [-7, -7], [8, -2], [0, -9], [-1, 2], [5, 5], [-9, 3], [7, 8], [3, -6]], k: 2 } },
  ],
  inputHint: "points as x y, then ; k, e.g. 1 3, -2 2, 5 8 ; 2",
  parse(text) {
    const parts = splitTwo(text, "x y, x y ; k");
    if (typeof parts === "string") return parts;
    const items = parts[0].split(",").map((s) => s.trim()).filter(Boolean);
    if (items.length < 2 || items.length > 12) return "Enter 2 to 12 points.";
    const pts: [number, number][] = [];
    for (const it of items) {
      const m = /^(-?\d+)\s+(-?\d+)$/.exec(it);
      if (!m) return "Write each point as two numbers, like 1 3.";
      const p: [number, number] = [Number(m[1]), Number(m[2])];
      if (p.some((v) => Math.abs(v) > 9)) return "Coordinates must be from −9 to 9.";
      pts.push(p);
    }
    const k = Number(parts[1]);
    if (!Number.isInteger(k) || k < 1 || k > pts.length) return `k must be from 1 to ${pts.length}.`;
    return { pts, k };
  },
  format: ({ pts, k }) => `${pts.map(([x, y]) => `${x} ${y}`).join(", ")} ; ${k}`,
  solve({ pts, k }) {
    const r = new Recorder();
    const h = new CountingHeap(r, true);
    let i = 0;
    let line = 4;
    const item = (p: [number, number]): HItem => ({ key: d2(p), label: ptLabel(p), badge: `d² ${d2(p)}` });
    const view = (tones: Record<number, Tone> = {}, done = false) =>
      heapView(h, tones, {
        list: done ? undefined : { label: "still to read", items: pts.slice(i + 1).map(ptLabel) },
        vars: [
          { label: "point", value: pts[i] ? `(${ptLabel(pts[i])}), d² ${d2(pts[i])}` : "–" },
          { label: "heap", value: `${h.size} / ${k}` },
          { label: "farthest kept", value: h.size ? `d² ${h.top().key}` : "–", tone: "accent" },
        ],
        results: done ? { label: `The ${k} closest`, items: h.a.map((it) => `(${it.label})`) } : undefined,
      });
    h.onSwap = (note, idx) => r.push(line, note, view(hot(idx)));
    r.push(1, `Keep the ${k} closest points so far in a max-heap by squared distance (no square root needed). Its top is the farthest of them: the one to beat.`, view());
    for (i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (h.size < k) {
        line = 4;
        h.push(item(p));
        r.push(4, `The heap has room: push (${ptLabel(p)}), d² = ${d2(p)}.`, view(hot([h.a.findIndex((it) => it.label === ptLabel(p))])));
        continue;
      }
      r.ops++;
      const top = h.top();
      if (d2(p) < top.key) {
        r.push(5, `(${ptLabel(p)}) has d² ${d2(p)}, closer than the top's ${top.key}. Drop (${top.label}) and put this one in.`, view({ 0: "compare" }));
        line = 6;
        h.replaceTop(item(p));
        r.push(6, `Settled. The farthest kept point is now (${h.top().label}).`, view());
      } else r.push(5, `(${ptLabel(p)}) has d² ${d2(p)}, no closer than the top's ${top.key}: skip it.`, view({ 0: "dim" }));
    }
    i = pts.length;
    r.push(7, `Every point read. The heap holds the ${k} closest, and it never grew past ${k}: O(n log k).`, view({}, true));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "sort",
      label: "Sort every point by distance",
      code: mergeSortCode("kClosest(points, k)", "return the first k"),
      run({ pts, k }) {
        const r = new Recorder();
        const sorted = recordMergeSort(r, pts.map((p) => ({ key: d2(p), label: ptLabel(p) })), false, () => [{ label: "work", value: String(r.ops) }]);
        r.push(3, `Sorted by distance; the first ${k} are the answer. All n points were sorted to keep ${k}: O(n log n).`, {
          kind: "array",
          cells: sorted.map((it, j) => ({ value: it.label, tone: j < k ? "good" : "idle" })),
          pointers: [],
          vars: [{ label: "kept", value: String(k), tone: "good" }],
        });
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Moving / just pushed", className: "bg-viz-current" },
    { label: "Top being challenged", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Kept (rival)", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Task Scheduler ---------- */

type TaskInput = { tasks: string[]; n: number };

function taskCounts(tasks: string[]) {
  const m = new Map<string, number>();
  for (const t of tasks) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

const taskScheduler = defineProblem<TaskInput>({
  slug: "task-scheduler",
  name: "Task Scheduler",
  code: [
    "procedure leastInterval(tasks, n)",
    "  heap ← max-heap of how many of each task are left",
    "  cooldown ← empty queue of (left, ready at)",
    "  time ← 0",
    "  while heap or cooldown is not empty",
    "    time ← time + 1",
    "    if heap is not empty",
    "      left ← heap.pop() − 1  // run the task with the most left",
    "      if left > 0: cooldown.push((left, time + n))",
    "    else: stay idle",
    "    if cooldown's front is ready at time",
    "      heap.push(cooldown.popFront())",
    "  return time",
  ],
  opsLabel: ["comparison or move", "comparisons and moves"],
  presets: [
    { label: "LeetCode example: A A A B B B, n = 2", input: { tasks: "AAABBB".split(""), n: 2 } },
    { label: "One task dominates (idle slots)", input: { tasks: "AAAAABBC".split(""), n: 2 } },
    { label: "Many kinds, no idling", input: { tasks: "AAABBBCCDDEEFFGH".split(""), n: 2 } },
  ],
  inputHint: "task letters ; n, e.g. AAABBB ; 2",
  parse(text) {
    const parts = splitTwo(text, "task letters ; n, e.g. AAABBB ; 2");
    if (typeof parts === "string") return parts;
    const tasks = parts[0].toUpperCase().replace(/[\s,]+/g, "").split("");
    if (tasks.length < 1 || tasks.length > 16) return "Enter 1 to 16 tasks.";
    if (tasks.some((c) => c < "A" || c > "Z")) return "Tasks are letters A to Z.";
    const n = Number(parts[1]);
    if (!Number.isInteger(n) || n < 0 || n > 4) return "n must be from 0 to 4.";
    return { tasks, n };
  },
  format: ({ tasks, n }) => `${tasks.join("")} ; ${n}`,
  solve({ tasks, n }) {
    const r = new Recorder();
    const h = new CountingHeap(r, true);
    const cooldown: { t: string; left: number; ready: number }[] = [];
    const schedule: string[] = [];
    let time = 0;
    let line = 1;
    const view = (tones: Record<number, Tone> = {}) =>
      heapView(h, tones, {
        list: { label: "Cooling down (task left · ready after)", items: cooldown.map((c) => `${c.t}${c.left} · t${c.ready}`) },
        vars: [
          { label: "time", value: String(time) },
          { label: "idle", value: String(schedule.filter((s) => s === "idle").length) },
        ],
        results: { label: "Schedule", items: [...schedule] },
      });
    h.onSwap = (note, idx) => r.push(line, note, view(hot(idx)));
    const counts = taskCounts(tasks);
    for (const [t, c] of counts) {
      h.push({ key: c, label: `${t}${c}` });
      r.push(1, `Push ${t}: ${c} left.`, view(hot([h.a.findIndex((it) => it.label === `${t}${c}`)])));
    }
    r.push(2, `Each node is a task and how many are left. Always run the one with the most left: the most frequent task is the one that forces idle time.`, view());
    while (h.size || cooldown.length) {
      time++;
      if (h.size) {
        line = 7;
        const top = h.pop();
        const t = top.label[0];
        const left = top.key - 1;
        schedule.push(t);
        if (left > 0) cooldown.push({ t, left, ready: time + n });
        r.push(left > 0 ? 8 : 7, `t${time}: run ${t}. ${left > 0 ? `${left} left; it can't run again until after t${time + n}.` : "That was the last one."}`, view());
      } else {
        schedule.push("idle");
        r.push(9, `t${time}: every remaining task is cooling down, so stay idle.`, view());
      }
      if (cooldown.length && cooldown[0].ready === time) {
        const c = cooldown.shift()!;
        line = 11;
        r.ops++;
        h.push({ key: c.left, label: `${c.t}${c.left}` });
        r.push(11, `${c.t} has cooled down: back into the heap.`, view(hot([h.a.findIndex((it) => it.label === `${c.t}${c.left}`)])));
      }
    }
    const idle = schedule.filter((s) => s === "idle").length;
    r.push(12, `All ${tasks.length} tasks done in ${time} slots${idle ? ` (${idle} idle slot${idle === 1 ? "" : "s"})` : ", with no idling"}. Each slot is a heap pop: O(slots · log 26).`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "scan",
      label: "Scan every task each slot",
      code: [
        "procedure leastIntervalScan(tasks, n)",
        "  for each slot, until every task is done",
        "    for each kind of task",
        "      skip it if it ran in the last n slots",
        "      remember the one with the most left",
        "    run it, or stay idle if none is ready",
        "  return slots used",
      ],
      run({ tasks, n }) {
        const r = new Recorder();
        const counts = taskCounts(tasks).map(([t, c]) => ({ t, c, last: -Infinity }));
        const schedule: string[] = [];
        let time = 0;
        const view = (look: number | null, pick: number | null): ArrayView => ({
          kind: "array",
          cells: counts.map((x, i) => ({
            value: `${x.t}${x.c}`,
            tone: i === pick ? "good" : i === look ? "compare" : x.c === 0 ? "dim" : time - x.last <= n ? "bad" : "idle",
          })),
          pointers: look === null ? [] : [{ label: "look", index: look }],
          map: { label: "Schedule", entries: schedule.map((s, i) => ({ key: `t${i + 1}`, value: s })) },
          vars: [{ label: "time", value: String(time) }],
        });
        r.push(1, "Each slot, look at every kind of task and run the ready one with the most left.", view(null, null));
        let left = tasks.length;
        while (left) {
          time++;
          let best = -1;
          counts.forEach((x, i) => {
            r.ops++;
            if (!x.c) return;
            const ready = time - x.last > n;
            if (ready && (best < 0 || x.c > counts[best].c)) best = i;
            r.push(ready ? 4 : 3, `t${time}: ${x.t} has ${x.c} left${ready ? "" : ` but ran at t${x.last}: cooling down`}.`, view(i, null));
          });
          if (best >= 0) {
            counts[best].c--;
            counts[best].last = time;
            left--;
            schedule.push(counts[best].t);
          } else schedule.push("idle");
          r.push(5, best >= 0 ? `t${time}: run ${counts[best].t}.` : `t${time}: nothing is ready: idle.`, view(null, best >= 0 ? best : null));
        }
        r.push(6, `Done in ${time} slots, but every slot looked at every kind of task, even the finished ones.`, view(null, null));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Moving / just pushed", className: "bg-viz-current" },
    { label: "Picked to run (rival)", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Cooling down (rival)", className: "border border-red-500 bg-red-500/15" },
  ],
});

export const heapProblems: Record<string, AnyProblem> = Object.fromEntries([kthLargest, kClosest, topKFrequent, taskScheduler, mergeK, median].map((p) => [p.slug, p]));
