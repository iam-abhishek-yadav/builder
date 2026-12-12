/**
 * Binary tree, BST and trie problems. Trees are drawn as a graph view: x from in-order position,
 * y from depth, so a BST reads left to right in sorted order. One op = one node visited (or one
 * letter, for tries).
 */
import {
  defineProblem,
  fmtList,
  splitTwo,
  Recorder,
  type AnyProblem,
  type ArrayView,
  type GraphView,
  type Tone,
  type Var,
} from "./types";

/* ---------- Binary tree model ---------- */

/** Node ids index the arrays; -1 is null. Mutable, so deletes can relink nodes. */
export type BTree = { val: number[]; left: number[]; right: number[]; root: number };

const MAX_NODES = 15;

/** Builds a tree from LeetCode's level-order list, where null marks a missing child. */
function fromLevelOrder(items: (number | null)[]): BTree {
  const t: BTree = { val: [], left: [], right: [], root: -1 };
  const add = (v: number) => {
    t.val.push(v);
    t.left.push(-1);
    t.right.push(-1);
    return t.val.length - 1;
  };
  if (!items.length || items[0] === null) return t;
  t.root = add(items[0]);
  const queue = [t.root];
  let i = 1;
  for (let h = 0; h < queue.length && i < items.length; h++) {
    const node = queue[h];
    for (const side of ["left", "right"] as const) {
      if (i >= items.length) break;
      const v = items[i++];
      if (v === null) continue;
      const id = add(v);
      t[side][node] = id;
      queue.push(id);
    }
  }
  return t;
}

/** Back to LeetCode's level-order list, trailing nulls trimmed. */
function toLevelOrder(t: BTree): (number | null)[] {
  const out: (number | null)[] = [];
  const queue = [t.root];
  for (let h = 0; h < queue.length; h++) {
    const id = queue[h];
    if (id < 0) {
      out.push(null);
      continue;
    }
    out.push(t.val[id]);
    queue.push(t.left[id], t.right[id]);
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

const cloneTree = (t: BTree): BTree => ({ val: [...t.val], left: [...t.left], right: [...t.right], root: t.root });

function parseLevelOrder(text: string): BTree | string {
  const parts = text
    .replace(/[[\]]/g, "")
    .split(/[\s,]+/)
    .filter(Boolean);
  if (!parts.length) return "Enter the tree in level order, e.g. 3, 9, 20, null, null, 15, 7";
  const items: (number | null)[] = [];
  for (const p of parts) {
    if (/^(null|#|-)$/i.test(p)) items.push(null);
    else {
      const v = Number(p);
      if (!Number.isInteger(v) || v < -99 || v > 99) return "Use whole numbers from -99 to 99, and null for a missing child.";
      items.push(v);
    }
  }
  if (items[0] === null) return "The root can't be null.";
  const t = fromLevelOrder(items);
  if (t.val.length > MAX_NODES) return `Use at most ${MAX_NODES} nodes so the tree fits on screen.`;
  return t;
}

const formatTree = (t: BTree) => toLevelOrder(t).map((v) => (v === null ? "null" : v)).join(", ");

function isBst(t: BTree) {
  const ok = (id: number, lo: number, hi: number): boolean =>
    id < 0 || (t.val[id] > lo && t.val[id] < hi && ok(t.left[id], lo, t.val[id]) && ok(t.right[id], t.val[id], hi));
  return ok(t.root, -Infinity, Infinity);
}

function parseBst(text: string): BTree | string {
  const t = parseLevelOrder(text);
  if (typeof t === "string") return t;
  return isBst(t) ? t : "That tree isn't a binary search tree: every left subtree must be smaller and every right subtree bigger. Try 5, 3, 7, 2, 4, 6, 8.";
}

const nodeCount = (t: BTree) => {
  let n = 0;
  const go = (id: number) => {
    if (id < 0) return;
    n++;
    go(t.left[id]);
    go(t.right[id]);
  };
  go(t.root);
  return n;
};

const findVal = (t: BTree, v: number) => {
  let found = -1;
  const go = (id: number) => {
    if (id < 0 || found >= 0) return;
    if (t.val[id] === v) found = id;
    go(t.left[id]);
    go(t.right[id]);
  };
  go(t.root);
  return found;
};

type TreeOpts = {
  tones?: Record<number, Tone>;
  badges?: Record<number, string>;
  /** Tone of the edge into each child, by child id. */
  edgeTones?: Record<number, Tone>;
  list?: GraphView["list"];
  vars: Var[];
  results?: GraphView["results"];
};

/** Draws a binary tree: x from in-order position, y from depth. */
export function treeView(t: BTree, o: TreeOpts): GraphView {
  const order: number[] = [];
  const depth = new Map<number, number>();
  const walk = (id: number, d: number) => {
    if (id < 0) return;
    walk(t.left[id], d + 1);
    order.push(id);
    depth.set(id, d);
    walk(t.right[id], d + 1);
  };
  walk(t.root, 0);
  const at = new Map(order.map((id, k) => [id, k]));
  const maxD = Math.max(0, ...depth.values());
  return {
    kind: "graph",
    nodes: order.map((id) => ({ label: String(t.val[id]), tone: o.tones?.[id] ?? "idle", badge: o.badges?.[id] })),
    edges: order.flatMap((id) =>
      [t.left[id], t.right[id]].filter((c) => c >= 0).map((c) => ({ from: at.get(id)!, to: at.get(c)!, tone: o.edgeTones?.[c] })),
    ),
    // At least 3 levels of spacing, so a shallow tree isn't stretched to the full height.
    pos: order.map((id, k): [number, number] => [order.length === 1 ? 0.5 : k / (order.length - 1), depth.get(id)! / Math.max(3, maxD)]),
    list: o.list,
    vars: o.vars,
    results: o.results,
  };
}

const treeInput = { inputHint: "level order, null for a missing child, e.g. 3, 9, 20, null, null, 15, 7", parse: parseLevelOrder, format: formatTree };
const lo = (items: (number | null)[]) => fromLevelOrder(items);

type TreeQuery = { tree: BTree; a: number; b?: number };

function parseTreeQuery(text: string, what: string, count: 1 | 2, bst: boolean): TreeQuery | string {
  const parts = splitTwo(text, `tree ; ${what}`);
  if (typeof parts === "string") return parts;
  const tree = bst ? parseBst(parts[0]) : parseLevelOrder(parts[0]);
  if (typeof tree === "string") return tree;
  const nums = parts[1]
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);
  if (nums.length !== count || nums.some((x) => !Number.isInteger(x))) return `After the ";" give ${what}.`;
  return { tree, a: nums[0], b: nums[1] };
}

/* ---------- Level order traversal ---------- */

const levelOrder = defineProblem<BTree>({
  slug: "binary-tree-level-order-traversal",
  name: "Binary Tree Level Order Traversal",
  code: [
    "procedure levelOrder(root)",
    "  queue ← [root]; result ← []",
    "  while queue is not empty",
    "    level ← []; size ← length(queue)",
    "    repeat size times",
    "      node ← queue.popFront()",
    "      level.push(node.val)",
    "      push node's children to the back of queue",
    "    result.push(level)",
    "  return result",
  ],
  opsLabel: ["node visit", "node visits"],
  presets: [
    { label: "[3, 9, 20, null, null, 15, 7]", input: lo([3, 9, 20, null, null, 15, 7]) },
    { label: "Full tree of 15", input: lo([8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]) },
    { label: "Long chain", input: lo([1, 2, null, 3, null, 4, null, 5, null, 6, null, 7, null, 8]) },
  ],
  ...treeInput,
  solve(t) {
    const r = new Recorder();
    const queue = [t.root];
    const levels: string[] = [];
    const done = new Set<number>();
    let d = 0;
    let level: number[] = [];
    const view = (tones: Record<number, Tone> = {}) => {
      const base: Record<number, Tone> = {};
      for (const id of done) base[id] = "good";
      for (const id of queue) base[id] = "write";
      return treeView(t, {
        tones: { ...base, ...tones },
        list: { label: "queue", items: queue.map((id) => String(t.val[id])) },
        vars: [
          { label: "level", value: String(d) },
          { label: "this level", value: fmtList(level) },
        ],
        results: { label: "Levels", items: [...levels] },
      });
    };
    r.push(1, `Put the root ${t.val[t.root]} in the queue. A queue hands nodes back in the order they arrived, so the tree comes out level by level.`, view());
    while (queue.length) {
      const size = queue.length;
      level = [];
      r.push(3, `The queue holds exactly the ${size} node${size === 1 ? "" : "s"} on level ${d}: take that many.`, view());
      for (let k = 0; k < size; k++) {
        const id = queue.shift()!;
        r.ops++;
        level.push(t.val[id]);
        done.add(id);
        const kids = [t.left[id], t.right[id]].filter((c) => c >= 0);
        queue.push(...kids);
        r.push(
          7,
          `Take ${t.val[id]} off the front and add it to level ${d}. ${kids.length ? `Its children ${kids.map((c) => t.val[c]).join(" and ")} join the back of the queue.` : "It has no children."}`,
          view({ [id]: "active" }),
        );
      }
      levels.push(fmtList(level));
      r.push(8, `Level ${d} is ${fmtList(level)}.`, view());
      d++;
    }
    r.push(9, `Done: ${levels.length} levels, and every node was visited exactly once.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "per-level",
      label: "Collect each level from the root",
      code: [
        "procedure levelOrder(root)",
        "  for d = 0 to height(root) − 1",
        "    level ← []",
        "    collect(root, d, level)",
        "    result.push(level)",
        "",
        "procedure collect(node, d, level)",
        "  if node is null: return",
        "  if d == 0: level.push(node.val); return",
        "  collect(node.left, d − 1, level)",
        "  collect(node.right, d − 1, level)",
      ],
      run(t) {
        const r = new Recorder();
        const n = nodeCount(t);
        const levels: string[] = [];
        let level: number[] = [];
        const height = (id: number): number => (id < 0 ? 0 : 1 + Math.max(height(t.left[id]), height(t.right[id])));
        const h = height(t.root);
        const view = (tones: Record<number, Tone> = {}, d = 0) =>
          treeView(t, {
            tones,
            vars: [
              { label: "level", value: String(d) },
              { label: "this level", value: fmtList(level) },
            ],
            results: { label: "Levels", items: [...levels] },
          });
        r.ops += n;
        r.push(1, `Working out the height visits all ${n} nodes: ${h} level${h === 1 ? "" : "s"}.`, view());
        for (let d = 0; d < h; d++) {
          level = [];
          const path: Record<number, Tone> = {};
          const collect = (id: number, left: number) => {
            if (id < 0) return;
            r.ops++;
            if (left === 0) {
              level.push(t.val[id]);
              r.push(8, `${t.val[id]} is on level ${d}: add it.`, view({ ...path, [id]: "active" }, d));
              return;
            }
            path[id] = "compare";
            r.push(9, `Walk through ${t.val[id]} again on the way down to level ${d}.`, view({ ...path, [id]: "active" }, d));
            collect(t.left[id], left - 1);
            collect(t.right[id], left - 1);
            delete path[id];
          };
          collect(t.root, d);
          levels.push(fmtList(level));
          r.push(4, `Level ${d} is ${fmtList(level)}. The next level starts from the root again.`, view({}, d));
        }
        r.push(1, `Done, after ${r.ops} visits for ${n} nodes: the upper levels were walked through again for every level below them.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current node", className: "bg-viz-current" },
    { label: "In the queue", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Visited", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Walked through again (rival)", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

/* ---------- Validate BST ---------- */

const fmtBound = (x: number) => (x === -Infinity ? "−∞" : x === Infinity ? "∞" : String(x));

const validateBst = defineProblem<BTree>({
  slug: "validate-binary-search-tree",
  name: "Validate Binary Search Tree",
  code: [
    "procedure isValidBST(root)",
    "  return check(root, −∞, +∞)",
    "",
    "procedure check(node, low, high)",
    "  if node is null: return true",
    "  if not (low < node.val < high): return false",
    "  return check(node.left, low, node.val)",
    "     and check(node.right, node.val, high)",
  ],
  opsLabel: ["node check", "node checks"],
  presets: [
    { label: "Valid: full tree of 15", input: lo([8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]) },
    { label: "[5, 4, 6, null, null, 3, 7]", input: lo([5, 4, 6, null, null, 3, 7]) },
    { label: "Fine locally, wrong deeper", input: lo([10, 5, 15, 3, 12, 13, 20]) },
  ],
  ...treeInput,
  solve(t) {
    const r = new Recorder();
    const tones: Record<number, Tone> = {};
    const badges: Record<number, string> = {};
    let verdict = "";
    const view = () => treeView(t, { tones: { ...tones }, badges: { ...badges }, vars: [{ label: "valid", value: verdict || "…", tone: verdict === "no" ? "bad" : verdict ? "good" : undefined }] });
    const check = (id: number, low: number, high: number): boolean => {
      if (id < 0) return true;
      r.ops++;
      const v = t.val[id];
      badges[id] = `(${fmtBound(low)}, ${fmtBound(high)})`;
      if (!(low < v && v < high)) {
        tones[id] = "bad";
        verdict = "no";
        r.push(5, `${v} must be between ${fmtBound(low)} and ${fmtBound(high)}, and it isn't. ${v <= low ? `It sits on the right of ${low}, so it must be bigger.` : `It sits on the left of ${high}, so it must be smaller.`} Not a BST.`, view());
        return false;
      }
      tones[id] = "active";
      r.push(5, `${fmtBound(low)} < ${v} < ${fmtBound(high)}: fine. Its left subtree must stay below ${v}, its right subtree above.`, view());
      tones[id] = "good";
      return check(t.left[id], low, v) && check(t.right[id], v, high);
    };
    r.push(1, `Check every node against a range. The root can be anything; going left lowers the upper bound, going right raises the lower bound.`, view());
    const ok = check(t.root, -Infinity, Infinity);
    if (ok) {
      verdict = "yes";
      r.push(1, `Every node is inside its range: this is a valid BST, found with ${r.ops} checks.`, view());
    } else r.push(1, `Stopped at the first node outside its range, after ${r.ops} checks.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Compare each node with its whole subtrees",
      code: [
        "procedure isValidBST(root)",
        "  for each node",
        "    for each x in node's left subtree",
        "      if x.val ≥ node.val: return false",
        "    for each x in node's right subtree",
        "      if x.val ≤ node.val: return false",
        "  return true",
      ],
      run(t) {
        const r = new Recorder();
        const done: Record<number, Tone> = {};
        const view = (tones: Record<number, Tone>) => treeView(t, { tones: { ...done, ...tones }, vars: [{ label: "comparisons", value: String(r.ops) }] });
        const sub = (id: number, out: number[] = []) => {
          if (id >= 0) {
            out.push(id);
            sub(t.left[id], out);
            sub(t.right[id], out);
          }
          return out;
        };
        r.push(1, `For every node, look at every node below it.`, view({}));
        for (const id of sub(t.root)) {
          for (const [side, kids] of [
            ["left", sub(t.left[id])],
            ["right", sub(t.right[id])],
          ] as const) {
            for (const x of kids) {
              r.ops++;
              const bad = side === "left" ? t.val[x] >= t.val[id] : t.val[x] <= t.val[id];
              if (bad) {
                r.push(side === "left" ? 3 : 5, `${t.val[x]} is in the ${side} subtree of ${t.val[id]} but is ${side === "left" ? "not smaller" : "not bigger"}. Not a BST.`, view({ [id]: "active", [x]: "bad" }));
                r.push(1, `Stopped after ${r.ops} comparisons.`, view({ [id]: "active", [x]: "bad" }));
                return { steps: r.steps };
              }
              r.push(side === "left" ? 2 : 4, `${t.val[x]} is in the ${side} subtree of ${t.val[id]}: ${side === "left" ? "smaller" : "bigger"}, fine.`, view({ [id]: "active", [x]: "compare" }));
            }
          }
          done[id] = "good";
        }
        r.push(6, `Valid BST, after ${r.ops} comparisons: nodes deep in the tree were compared again with every ancestor.`, view({}));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Checking now", className: "bg-viz-current" },
    { label: "Inside its range", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Compared (rival)", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Breaks the BST rule", className: "border border-red-500 bg-red-500/15" },
  ],
});

/* ---------- Lowest common ancestor of a BST ---------- */

const lcaTree = lo([6, 2, 8, 0, 4, 7, 9, null, null, 3, 5]);

const lcaBst = defineProblem<TreeQuery>({
  slug: "lowest-common-ancestor-of-a-binary-search-tree",
  name: "Lowest Common Ancestor of a BST",
  code: [
    "procedure lca(root, p, q)",
    "  node ← root",
    "  while node is not null",
    "    if p < node.val and q < node.val",
    "      node ← node.left   // both are on the left",
    "    else if p > node.val and q > node.val",
    "      node ← node.right  // both are on the right",
    "    else",
    "      return node  // they split here",
  ],
  opsLabel: ["node visit", "node visits"],
  presets: [
    { label: "p = 3, q = 5", input: { tree: lcaTree, a: 3, b: 5 } },
    { label: "p = 2, q = 8", input: { tree: lcaTree, a: 2, b: 8 } },
    { label: "p = 7, q = 9", input: { tree: lcaTree, a: 7, b: 9 } },
  ],
  inputHint: "BST in level order ; p, q, e.g. 6, 2, 8, 0, 4, 7, 9 ; 2, 8",
  parse(text) {
    const q = parseTreeQuery(text, "two values, p and q", 2, true);
    if (typeof q === "string") return q;
    if (findVal(q.tree, q.a) < 0 || findVal(q.tree, q.b!) < 0) return "p and q must both be values in the tree.";
    return q;
  },
  format: ({ tree, a, b }) => `${formatTree(tree)} ; ${a}, ${b}`,
  solve({ tree: t, a: p, b: q }) {
    const r = new Recorder();
    const pid = findVal(t, p);
    const qid = findVal(t, q!);
    const path: Record<number, Tone> = {};
    const base = { [pid]: "compare", [qid]: "compare" } as Record<number, Tone>;
    const badges = { [pid]: "p", [qid]: pid === qid ? "p, q" : "q" };
    const view = (tones: Record<number, Tone> = {}, answer?: number) =>
      treeView(t, { tones: { ...base, ...path, ...tones }, badges, vars: [{ label: "answer", value: answer === undefined ? "…" : String(answer), tone: answer === undefined ? undefined : "good" }] });
    r.push(1, `Find where the paths to ${p} and ${q} split. In a BST, the values tell us which way each one is.`, view());
    let id = t.root;
    while (id >= 0) {
      r.ops++;
      const v = t.val[id];
      if (p < v && q! < v) {
        r.push(4, `${p} and ${q} are both smaller than ${v}: both are in the left subtree.`, view({ [id]: "active" }));
        path[id] = "dim";
        id = t.left[id];
      } else if (p > v && q! > v) {
        r.push(6, `${p} and ${q} are both bigger than ${v}: both are in the right subtree.`, view({ [id]: "active" }));
        path[id] = "dim";
        id = t.right[id];
      } else {
        r.push(8, `${v === p || v === q ? `${v} is one of them, and the other is below it` : `${Math.min(p, q!)} is on the left of ${v} and ${Math.max(p, q!)} on the right`}: the paths split here. The answer is ${v}, after ${r.ops} visit${r.ops === 1 ? "" : "s"}.`, view({ [id]: "good" }, v));
        return { steps: r.steps };
      }
    }
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "any-tree",
      label: "General binary tree LCA",
      code: [
        "procedure lca(node, p, q)  // works on any binary tree",
        "  if node is null or node is p or q: return node",
        "  left ← lca(node.left, p, q)",
        "  right ← lca(node.right, p, q)",
        "  if left and right: return node  // p and q split here",
        "  return left or right",
      ],
      run({ tree: t, a: p, b: q }) {
        const r = new Recorder();
        const pid = findVal(t, p);
        const qid = findVal(t, q!);
        const seen: Record<number, Tone> = {};
        const view = (tones: Record<number, Tone> = {}, answer?: number) =>
          treeView(t, {
            tones: { ...seen, [pid]: "compare", [qid]: "compare", ...tones },
            badges: { [pid]: "p", [qid]: pid === qid ? "p, q" : "q" },
            vars: [{ label: "answer", value: answer === undefined ? "…" : String(answer), tone: answer === undefined ? undefined : "good" }],
          });
        const go = (id: number): number => {
          if (id < 0) return -1;
          r.ops++;
          if (id === pid || id === qid) {
            r.push(1, `Found ${t.val[id]}: return it without looking below.`, view({ [id]: "active" }));
            return id;
          }
          seen[id] = "dim";
          r.push(2, `${t.val[id]} isn't p or q: search both of its subtrees. Without the BST order we can't know which side to skip.`, view({ [id]: "active" }));
          const left = go(t.left[id]);
          const right = go(t.right[id]);
          if (left >= 0 && right >= 0) {
            r.push(4, `${t.val[id]} got one from each side: it's the lowest common ancestor.`, view({ [id]: "good" }));
            return id;
          }
          return left >= 0 ? left : right;
        };
        const ans = go(t.root);
        r.push(5, `The answer is ${t.val[ans]}, after visiting ${r.ops} nodes.`, view({ [ans]: "good" }, t.val[ans]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current node", className: "bg-viz-current" },
    { label: "p and q", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Passed through", className: "border border-border bg-card opacity-35" },
    { label: "Lowest common ancestor", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Kth smallest in a BST ---------- */

const kthTree = lo([20, 10, 30, 5, 15, 25, 35, 3, 7, 12, 17]);

const kthSmallest = defineProblem<TreeQuery>({
  slug: "kth-smallest-element-in-a-bst",
  name: "Kth Smallest Element in a BST",
  code: [
    "procedure kthSmallest(root, k)",
    "  stack ← []; node ← root",
    "  loop",
    "    while node is not null  // dive left",
    "      stack.push(node); node ← node.left",
    "    node ← stack.pop()  // next smallest",
    "    k ← k − 1",
    "    if k == 0: return node.val",
    "    node ← node.right",
  ],
  opsLabel: ["node visit", "node visits"],
  presets: [
    { label: "k = 2", input: { tree: kthTree, a: 2 } },
    { label: "[5, 3, 6, 2, 4, null, null, 1], k = 3", input: { tree: lo([5, 3, 6, 2, 4, null, null, 1]), a: 3 } },
    { label: "k = 10 (near the end)", input: { tree: kthTree, a: 10 } },
  ],
  inputHint: "BST in level order ; k, e.g. 5, 3, 6, 2, 4, null, null, 1 ; 3",
  parse(text) {
    const q = parseTreeQuery(text, "k", 1, true);
    if (typeof q === "string") return q;
    const n = nodeCount(q.tree);
    return q.a >= 1 && q.a <= n ? q : `k must be from 1 to ${n}, the number of nodes.`;
  },
  format: ({ tree, a }) => `${formatTree(tree)} ; ${a}`,
  solve({ tree: t, a: k }) {
    const r = new Recorder();
    const stack: number[] = [];
    const popped: number[] = [];
    const view = (tones: Record<number, Tone> = {}, answer?: number) => {
      const base: Record<number, Tone> = {};
      for (const id of stack) base[id] = "write";
      for (const id of popped) base[id] = "good";
      return treeView(t, {
        tones: { ...base, ...tones },
        badges: Object.fromEntries(popped.map((id, i) => [id, `#${i + 1}`])),
        list: { label: "stack", items: stack.map((id) => String(t.val[id])) },
        vars: [
          { label: "k", value: String(k) },
          { label: "answer", value: answer === undefined ? "…" : String(answer), tone: answer === undefined ? undefined : "good" },
        ],
        results: { label: "In order so far", items: popped.map((id) => String(t.val[id])) },
      });
    };
    r.push(1, `An in-order walk of a BST visits values from smallest to largest. Walk it with a stack and stop at number ${k}.`, view());
    let id = t.root;
    for (;;) {
      while (id >= 0) {
        stack.push(id);
        r.ops++;
        r.push(4, `Push ${t.val[id]} and keep going left: everything smaller is down there.`, view({ [id]: "active" }));
        id = t.left[id];
      }
      id = stack.pop()!;
      popped.push(id);
      if (popped.length === k) {
        r.push(7, `Pop ${t.val[id]}: smallest number ${k}. Done after touching ${r.ops} of ${nodeCount(t)} nodes; the rest are never visited.`, view({ [id]: "active" }, t.val[id]));
        return { steps: r.steps };
      }
      r.push(5, `Pop ${t.val[id]}: it's smallest number ${popped.length}. Now its right subtree.`, view({ [id]: "active" }));
      id = t.right[id];
    }
  },
  rivals: [
    {
      id: "full",
      label: "Sort everything, then index",
      code: [
        "procedure kthSmallest(root, k)",
        "  values ← []",
        "  inorder(root, values)  // the whole tree",
        "  return values[k − 1]",
        "",
        "procedure inorder(node, values)",
        "  if node is null: return",
        "  inorder(node.left, values)",
        "  values.push(node.val)",
        "  inorder(node.right, values)",
      ],
      run({ tree: t, a: k }) {
        const r = new Recorder();
        const values: number[] = [];
        const tones: Record<number, Tone> = {};
        const view = (cur?: number, answer?: number) =>
          treeView(t, {
            tones: cur === undefined ? { ...tones } : { ...tones, [cur]: "active" },
            vars: [{ label: "answer", value: answer === undefined ? "…" : String(answer), tone: answer === undefined ? undefined : "good" }],
            results: { label: "values", items: values.map(String) },
          });
        const go = (id: number) => {
          if (id < 0) return;
          r.ops++;
          go(t.left[id]);
          values.push(t.val[id]);
          tones[id] = "good";
          r.push(8, `Add ${t.val[id]} to the list (${values.length} so far).`, view(id));
          go(t.right[id]);
        };
        r.push(2, `Collect every value in order first.`, view());
        go(t.root);
        r.push(3, `All ${values.length} values collected; number ${k} is ${values[k - 1]}.`, view(undefined, values[k - 1]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current node", className: "bg-viz-current" },
    { label: "On the stack", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Popped in order", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Delete node in a BST ---------- */

const delTree = lo([50, 30, 70, 20, 40, 60, 80, null, null, 35, 45, null, 65]);

const deleteNode = defineProblem<TreeQuery>({
  slug: "delete-node-in-a-bst",
  name: "Delete Node in a BST",
  code: [
    "procedure deleteNode(root, key)",
    "  find key: go left if it's smaller, right if bigger",
    "  if it isn't there: return root",
    "  if the node has no children: remove it",
    "  else if it has one child: put the child in its place",
    "  else  // two children",
    "    s ← smallest node in its right subtree",
    "    copy s.val into the node",
    "    remove s  // s has no left child, so this is easy",
  ],
  opsLabel: ["node visit", "node visits"],
  presets: [
    { label: "Two children: delete 30", input: { tree: delTree, a: 30 } },
    { label: "One child: delete 60", input: { tree: delTree, a: 60 } },
    { label: "Leaf: delete 45", input: { tree: delTree, a: 45 } },
  ],
  inputHint: "BST in level order ; key, e.g. 5, 3, 6, 2, 4, null, 7 ; 3",
  parse(text) {
    const q = parseTreeQuery(text, "the key to delete", 1, true);
    if (typeof q === "string") return q;
    return nodeCount(q.tree) >= 2 ? q : "Give a tree with at least 2 nodes.";
  },
  format: ({ tree, a }) => `${formatTree(tree)} ; ${a}`,
  solve({ tree: input, a: key }) {
    const r = new Recorder();
    const t = cloneTree(input);
    const passed: Record<number, Tone> = {};
    const view = (tones: Record<number, Tone> = {}, badges: Record<number, string> = {}) =>
      treeView(t, { tones: { ...passed, ...tones }, badges, vars: [{ label: "key", value: String(key) }], results: { label: "Tree (level order)", items: [formatTree(t)] } });
    /** Points whatever pointed at `id` (its parent, or the root) at `to` instead. */
    const replace = (parent: number, id: number, to: number) => {
      if (parent < 0) t.root = to;
      else if (t.left[parent] === id) t.left[parent] = to;
      else t.right[parent] = to;
    };
    r.push(1, `Find ${key} first, using the BST order.`, view());
    let parent = -1;
    let id = t.root;
    while (id >= 0 && t.val[id] !== key) {
      r.ops++;
      const goLeft = key < t.val[id];
      r.push(1, `${key} is ${goLeft ? "smaller" : "bigger"} than ${t.val[id]}: go ${goLeft ? "left" : "right"}.`, view({ [id]: "active" }));
      passed[id] = "dim";
      parent = id;
      id = goLeft ? t.left[id] : t.right[id];
    }
    if (id < 0) {
      r.push(2, `${key} isn't in the tree: nothing to delete.`, view());
      return { steps: r.steps };
    }
    r.ops++;
    const l = t.left[id];
    const rt = t.right[id];
    if (l < 0 && rt < 0) {
      r.push(3, `Found ${key}. It's a leaf: just cut it off.`, view({ [id]: "bad" }));
      replace(parent, id, -1);
      r.push(3, `Removed ${key}. Done after ${r.ops} visits.`, view());
    } else if (l < 0 || rt < 0) {
      const child = l >= 0 ? l : rt;
      r.push(4, `Found ${key}. It has one child, ${t.val[child]}: lift that subtree into its place. The order is kept, since the whole subtree was already on the right side of ${key}'s parent.`, view({ [id]: "bad", [child]: "write" }));
      replace(parent, id, child);
      r.push(4, `Removed ${key}. Done after ${r.ops} visits.`, view({ [child]: "good" }));
    } else {
      r.push(6, `Found ${key}. It has two children, so it can't just be cut out. Replace its value with the next bigger value: the smallest node in its right subtree.`, view({ [id]: "bad" }));
      let sp = id;
      let s = rt;
      r.ops++;
      r.push(6, `Step right to ${t.val[s]}, then as far left as possible.`, view({ [id]: "bad", [s]: "active" }));
      while (t.left[s] >= 0) {
        sp = s;
        s = t.left[s];
        r.ops++;
        r.push(6, `Left to ${t.val[s]}.`, view({ [id]: "bad", [s]: "active" }));
      }
      const sv = t.val[s];
      r.push(7, `${sv} is the smallest value bigger than ${key}. Copy it into ${key}'s node: everything on the left is still smaller and everything on the right still bigger.`, view({ [id]: "bad", [s]: "compare" }, { [s]: "successor" }));
      t.val[id] = sv;
      const lifted = t.right[s];
      replace(sp, s, lifted);
      r.push(
        8,
        `Remove the old ${sv} node${lifted >= 0 ? `, lifting its right child ${t.val[lifted]} into its place` : ": it was a leaf"}. Done after ${r.ops} visits.`,
        view({ [id]: "good" }),
      );
    }
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "rebuild",
      label: "Rebuild the tree without it",
      code: [
        "procedure deleteNode(root, key)",
        "  values ← preorder(root) without key",
        "  new ← empty tree",
        "  for each v in values",
        "    insert v into new  // walk down from the root",
        "  return new",
      ],
      run({ tree: input, a: key }) {
        const r = new Recorder();
        const values: number[] = [];
        const pre = (id: number) => {
          if (id < 0) return;
          r.ops++;
          if (input.val[id] !== key) values.push(input.val[id]);
          pre(input.left[id]);
          pre(input.right[id]);
        };
        pre(input.root);
        const t: BTree = { val: [], left: [], right: [], root: -1 };
        const view = (tones: Record<number, Tone> = {}) =>
          treeView(t, { tones, vars: [{ label: "values left", value: String(values.length - t.val.length) }], list: { label: "values", items: values.map(String) } });
        r.push(1, `Copy every value except ${key} into a list (${r.ops} visits), then insert them one by one into a new tree.`, view());
        for (const v of values) {
          const id = t.val.length;
          t.val.push(v);
          t.left.push(-1);
          t.right.push(-1);
          if (t.root < 0) {
            t.root = id;
            r.ops++;
            r.push(4, `${v} becomes the new root.`, view({ [id]: "active" }));
            continue;
          }
          let cur = t.root;
          for (;;) {
            r.ops++;
            const side = v < t.val[cur] ? "left" : "right";
            if (t[side][cur] < 0) {
              t[side][cur] = id;
              break;
            }
            cur = t[side][cur];
          }
          r.push(4, `Insert ${v}: walk down from the root and hang it under ${t.val[cur]}.`, view({ [id]: "active" }));
        }
        r.push(5, `Rebuilt the tree without ${key}, after ${r.ops} visits: every node was touched, not just one path.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current node", className: "bg-viz-current" },
    { label: "Being deleted", className: "border border-red-500 bg-red-500/15" },
    { label: "Successor / moving up", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Done", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Implement Trie ---------- */

type TrieInput = { words: string[]; queries: { text: string; prefix: boolean }[] };

type TrieNode = { ch: string; kids: Map<string, number>; end: boolean };

function trieView(nodes: TrieNode[], o: { tones?: Record<number, Tone>; vars: Var[]; results?: GraphView["results"] }): GraphView {
  const depth: number[] = [];
  const x: number[] = [];
  let leaves = 0;
  const order: number[] = [];
  const walk = (id: number, d: number) => {
    order.push(id);
    depth[id] = d;
    const kids = [...nodes[id].kids.values()];
    if (!kids.length) x[id] = leaves++;
    for (const k of kids) walk(k, d + 1);
    if (kids.length) x[id] = (x[kids[0]] + x[kids[kids.length - 1]]) / 2;
  };
  walk(0, 0);
  const maxD = Math.max(3, ...depth);
  const at = new Map(order.map((id, k) => [id, k]));
  return {
    kind: "graph",
    nodes: order.map((id) => ({
      label: id === 0 ? "·" : nodes[id].ch,
      tone: o.tones?.[id] ?? (nodes[id].end ? "good" : "idle"),
    })),
    edges: order.flatMap((id) => [...nodes[id].kids.values()].map((k) => ({ from: at.get(id)!, to: at.get(k)! }))),
    pos: order.map((id): [number, number] => [leaves <= 1 ? 0.5 : x[id] / (leaves - 1), depth[id] / maxD]),
    vars: o.vars,
    results: o.results,
  };
}

const fmtQuery = (q: TrieInput["queries"][number]) => (q.prefix ? `startsWith("${q.text}")` : `search("${q.text}")`);

const trie = defineProblem<TrieInput>({
  slug: "implement-trie-prefix-tree",
  name: "Implement Trie (Prefix Tree)",
  code: [
    "procedure insert(word)",
    "  node ← root",
    "  for each letter c in word",
    "    if node has no child c: add one",
    "    node ← node.child[c]",
    "  mark node as the end of a word",
    "",
    "procedure search(word) / startsWith(prefix)",
    "  node ← root",
    "  for each letter c",
    "    if node has no child c: return false",
    "    node ← node.child[c]",
    "  search: return node is the end of a word",
    "  startsWith: return true",
  ],
  opsLabel: ["letter step", "letter steps"],
  raceHint: "One tick is one letter: a trie step, or one letter compared in the list.",
  presets: [
    {
      label: "car, card, care, cat, dog, dot",
      input: {
        words: ["car", "card", "care", "cat", "dog", "dot"],
        queries: [
          { text: "car", prefix: false },
          { text: "ca", prefix: true },
          { text: "do", prefix: true },
          { text: "cap", prefix: false },
          { text: "dots", prefix: false },
          { text: "cart", prefix: false },
        ],
      },
    },
    {
      label: "apple, app (LeetCode)",
      input: {
        words: ["apple"],
        queries: [
          { text: "apple", prefix: false },
          { text: "app", prefix: false },
          { text: "app", prefix: true },
        ],
      },
    },
    {
      label: "One query only",
      input: { words: ["tea", "ten", "inn", "tip"], queries: [{ text: "te", prefix: true }] },
    },
  ],
  inputHint: "words ; queries (end a query with * for startsWith), e.g. car, cat, dog ; car, ca*, do*",
  parse(text) {
    const parts = splitTwo(text, "words ; queries");
    if (typeof parts === "string") return parts;
    const words = parts[0].toLowerCase().split(/[\s,]+/).filter(Boolean);
    const qs = parts[1].toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (!words.length || words.length > 8) return "Give 1–8 words.";
    if (!qs.length || qs.length > 8) return "Give 1–8 queries.";
    if (words.some((w) => !/^[a-z]{1,6}$/.test(w))) return "Words must be 1–6 letters, a to z.";
    if (qs.some((q) => !/^[a-z]{1,6}\*?$/.test(q))) return "Queries must be 1–6 letters, with an optional * at the end.";
    const nodes = new Set(words.flatMap((w) => [...w].map((_, i) => w.slice(0, i + 1))));
    if (nodes.size > 18) return "Those words make too many trie nodes to draw. Use fewer or shorter words.";
    return { words, queries: qs.map((q) => ({ text: q.replace("*", ""), prefix: q.endsWith("*") })) };
  },
  format: ({ words, queries }) => `${words.join(", ")} ; ${queries.map((q) => q.text + (q.prefix ? "*" : "")).join(", ")}`,
  solve({ words, queries }) {
    const r = new Recorder();
    const nodes: TrieNode[] = [{ ch: "", kids: new Map(), end: false }];
    const answers: string[] = [];
    const view = (tones: Record<number, Tone> = {}, op = "") =>
      trieView(nodes, { tones, vars: [{ label: "operation", value: op || "–" }], results: { label: "Answers", items: [...answers] } });
    r.push(1, `Start with an empty root. Each node is one letter; a path from the root spells a prefix.`, view());
    for (const w of words) {
      let id = 0;
      const path: Record<number, Tone> = { 0: "compare" };
      for (const c of w) {
        r.ops++;
        let next = nodes[id].kids.get(c);
        const isNew = next === undefined;
        if (next === undefined) {
          next = nodes.length;
          nodes.push({ ch: c, kids: new Map(), end: false });
          nodes[id].kids.set(c, next);
        }
        id = next;
        path[id] = "compare";
        r.push(isNew ? 3 : 4, isNew ? `insert("${w}"): no "${c}" child yet, so add one.` : `insert("${w}"): "${c}" is already there, shared with an earlier word. Follow it.`, view({ ...path, [id]: "active" }, `insert("${w}")`));
      }
      nodes[id].end = true;
      r.push(5, `Mark the "${w[w.length - 1]}" node as the end of "${w}".`, view({ ...path, [id]: "good" }, `insert("${w}")`));
    }
    for (const q of queries) {
      let id = 0;
      const path: Record<number, Tone> = { 0: "compare" };
      let ok = true;
      for (const c of q.text) {
        r.ops++;
        const next = nodes[id].kids.get(c);
        if (next === undefined) {
          ok = false;
          r.push(10, `${fmtQuery(q)}: no "${c}" after "${q.text.slice(0, q.text.indexOf(c))}", so no word ${q.prefix ? "starts with" : "is"} "${q.text}".`, view({ ...path, [id]: "bad" }, fmtQuery(q)));
          break;
        }
        id = next;
        path[id] = "compare";
        r.push(11, `${fmtQuery(q)}: follow "${c}".`, view({ ...path, [id]: "active" }, fmtQuery(q)));
      }
      if (ok && !q.prefix && !nodes[id].end) {
        ok = false;
        r.push(12, `${fmtQuery(q)}: the path exists, but "${q.text}" is only a prefix, not a whole word.`, view({ ...path, [id]: "bad" }, fmtQuery(q)));
      } else if (ok) r.push(q.prefix ? 13 : 12, `${fmtQuery(q)}: true, after ${q.text.length} letter step${q.text.length === 1 ? "" : "s"}, however many words there are.`, view({ ...path, [id]: "good" }, fmtQuery(q)));
      answers.push(`${fmtQuery(q)} → ${ok}`);
    }
    r.push(7, `Done: ${r.ops} letter steps in all. Each query cost only its own length.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "list",
      label: "Plain list of words",
      code: [
        "procedure insert(word)",
        "  words.push(word)",
        "",
        "procedure search(word) / startsWith(prefix)",
        "  for each w in words",
        "    compare w with the query, letter by letter",
        "    if it matches: return true",
        "  return false",
      ],
      run({ words, queries }) {
        const r = new Recorder();
        const list: string[] = [];
        const answers: string[] = [];
        const view = (cur: number | null, tone: Tone = "active", op = ""): ArrayView => ({
          kind: "array",
          cells: list.map((w, i) => ({ value: w, tone: i === cur ? tone : "idle" })),
          pointers: cur === null ? [] : [{ label: "w", index: cur }],
          vars: [
            { label: "operation", value: op || "–" },
            { label: "answers", value: answers.join("  ") || "–" },
          ],
        });
        for (const w of words) {
          r.ops++;
          list.push(w);
          r.push(1, `insert("${w}"): append it to the list. That's cheap.`, view(list.length - 1, "write", `insert("${w}")`));
        }
        for (const q of queries) {
          let ok = false;
          for (let i = 0; i < list.length && !ok; i++) {
            const w = list[i];
            let k = 0;
            while (k < q.text.length) {
              r.ops++;
              if (w[k] !== q.text[k]) break;
              k++;
            }
            ok = k === q.text.length && (q.prefix || w.length === q.text.length);
            r.push(ok ? 6 : 5, `${fmtQuery(q)}: compare with "${w}", ${k === q.text.length ? (ok ? "match" : `"${q.text}" is only a prefix of it`) : `mismatch after ${k} letter${k === 1 ? "" : "s"}`}.`, view(i, ok ? "good" : "bad", fmtQuery(q)));
          }
          answers.push(`${q.text}${q.prefix ? "*" : ""}: ${ok}`);
          if (!ok) r.push(7, `${fmtQuery(q)}: checked every word, false.`, view(null, "idle", fmtQuery(q)));
        }
        r.push(7, `Done: ${r.ops} letter steps. Inserting was cheap, but every query had to walk the list.`, view(null));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current letter", className: "bg-viz-current" },
    { label: "Path followed", className: "border border-amber-500 bg-amber-400/25" },
    { label: "End of a word", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Not found", className: "border border-red-500 bg-red-500/15" },
  ],
});

export const treeProblems: Record<string, AnyProblem> = Object.fromEntries(
  [levelOrder, validateBst, lcaBst, kthSmallest, deleteNode, trie].map((p) => [p.slug, p]),
);

