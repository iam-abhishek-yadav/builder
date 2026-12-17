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

/* ---------- Pre-, in- and post-order traversals ---------- */

type Order = "pre" | "in" | "post";

const orderName: Record<Order, string> = { pre: "Preorder", in: "Inorder", post: "Postorder" };
const orderWhen: Record<Order, string> = {
  pre: "before its children: root, left, right",
  in: "between its children: left, root, right",
  post: "after its children: left, right, root",
};

function traversalCode(o: Order) {
  const fn = `${o}order`;
  const visit = "  visit(node)  // add node.val to the output";
  const left = `  ${fn}(node.left)`;
  const right = `  ${fn}(node.right)`;
  const body = o === "pre" ? [visit, left, right] : o === "in" ? [left, visit, right] : [left, right, visit];
  return [`procedure ${fn}(node)`, "  if node is null: return", ...body];
}

const visitLine: Record<Order, number> = { pre: 2, in: 3, post: 4 };

function traversalTree(o: Order): BTree {
  return o === "in" ? lo([4, 2, 6, 1, 3, 5, 7]) : lo([1, 2, 3, 4, 5, null, 6, null, null, 7, 8]);
}

function makeTraversal(o: Order, slug: string) {
  return defineProblem<BTree>({
    slug,
    name: `Binary Tree ${orderName[o]} Traversal`,
    code: traversalCode(o),
    opsLabel: ["node visit", "node visits"],
    raceHint: "Each tick is one node reached. Both are O(n); the difference is who keeps the stack: the language or you.",
    presets: [
      { label: o === "in" ? "BST [4, 2, 6, 1, 3, 5, 7]" : "[1, 2, 3, 4, 5, null, 6, null, null, 7, 8]", input: traversalTree(o) },
      { label: "[1, null, 2, 3]", input: lo([1, null, 2, 3]) },
      { label: "Full tree of 15", input: lo([8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]) },
    ],
    ...treeInput,
    solve(t) {
      const r = new Recorder();
      const stack: number[] = [];
      const out: number[] = [];
      const view = (tones: Record<number, Tone> = {}) => {
        const base: Record<number, Tone> = {};
        for (const id of stack) base[id] = "write";
        for (const id of out) base[id] = "good";
        return treeView(t, {
          tones: { ...base, ...tones },
          badges: Object.fromEntries(out.map((id, i) => [id, `#${i + 1}`])),
          list: { label: "call stack", items: stack.map((id) => `${o}order(${t.val[id]})`) },
          vars: [{ label: "output", value: fmtList(out.map((id) => t.val[id])) }],
          results: { label: `${orderName[o]} so far`, items: out.map((id) => String(t.val[id])) },
        });
      };
      r.push(0, `${orderName[o]} visits each node ${orderWhen[o]}. The recursion is the same three lines every time; only the position of visit() changes.`, view());
      const go = (id: number, side: string) => {
        if (id < 0) return;
        r.ops++;
        stack.push(id);
        r.push(side === "left" ? (o === "pre" ? 3 : 2) : side === "right" ? (o === "post" ? 3 : 4) : 0, `Call ${o}order(${t.val[id]})${side ? `, the ${side} child` : " on the root"}.`, view({ [id]: "active" }));
        const visit = () => {
          out.push(id);
          r.push(visitLine[o], `Visit ${t.val[id]}: output #${out.length}.`, view({ [id]: "active" }));
        };
        if (o === "pre") visit();
        go(t.left[id], "left");
        if (o === "in") visit();
        go(t.right[id], "right");
        if (o === "post") visit();
        stack.pop();
      };
      go(t.root, "");
      r.push(0, `${orderName[o]}: ${fmtList(out.map((id) => t.val[id]))}. Every node once, O(n); the call stack got as deep as the tree is tall.`, view());
      return { steps: r.steps };
    },
    rivals: [
      {
        id: "iterative",
        label: "Iterative, with your own stack",
        code:
          o === "pre"
            ? ["procedure preorder(root)", "  stack ← [root]", "  while stack is not empty", "    node ← stack.pop(); visit(node)", "    push node.right, then node.left  // left comes out first"]
            : o === "in"
              ? ["procedure inorder(root)", "  stack ← []; node ← root", "  while node or stack", "    while node: stack.push(node); node ← node.left", "    node ← stack.pop(); visit(node)", "    node ← node.right"]
              : ["procedure postorder(root)", "  stack ← [root]; out ← []", "  while stack is not empty", "    node ← stack.pop(); out.push(node)  // root, right, left", "    push node.left, then node.right", "  return reverse(out)  // left, right, root"],
        run(t) {
          const r = new Recorder();
          const stack: number[] = [];
          const out: number[] = [];
          const view = (cur?: number) =>
            treeView(t, {
              tones: { ...Object.fromEntries(stack.map((id) => [id, "write" as Tone])), ...Object.fromEntries(out.map((id) => [id, "good" as Tone])), ...(cur === undefined ? {} : { [cur]: "active" as Tone }) },
              list: { label: "stack", items: stack.map((id) => String(t.val[id])) },
              vars: [{ label: o === "post" ? "collected" : "output", value: fmtList(out.map((id) => t.val[id])) }],
            });
          if (o === "in") {
            let id = t.root;
            r.push(1, "Dive left, pushing every node, then pop, visit, and turn right.", view());
            while (id >= 0 || stack.length) {
              while (id >= 0) {
                r.ops++;
                stack.push(id);
                r.push(3, `Push ${t.val[id]}, go left.`, view(id));
                id = t.left[id];
              }
              id = stack.pop()!;
              out.push(id);
              r.push(4, `Pop and visit ${t.val[id]}.`, view(id));
              id = t.right[id];
            }
          } else {
            stack.push(t.root);
            r.ops++;
            r.push(1, o === "pre" ? "Push the root. Pop a node, visit it, push its children right first so the left one is popped next." : "Do a 'root, right, left' preorder, then reverse it: that's exactly 'left, right, root'.", view());
            while (stack.length) {
              const id = stack.pop()!;
              out.push(id);
              const kids = (o === "pre" ? [t.right[id], t.left[id]] : [t.left[id], t.right[id]]).filter((c) => c >= 0);
              for (const c of kids) {
                stack.push(c);
                r.ops++;
              }
              r.push(3, `Pop ${t.val[id]} and ${o === "pre" ? "visit it" : "collect it"}; push ${kids.length ? kids.map((c) => t.val[c]).join(" then ") : "nothing"}.`, view(id));
            }
            if (o === "post") out.reverse();
          }
          r.push(o === "post" ? 5 : 2, `${orderName[o]}: ${fmtList(out.map((id) => t.val[id]))}. Same O(n), and no recursion, so no risk of a call-stack overflow on a very deep tree.`, view());
          return { steps: r.steps };
        },
      },
    ],
    legend: [
      { label: "Current node", className: "bg-viz-current" },
      { label: "On the stack", className: "border border-sky-500 bg-sky-500/20" },
      { label: "Visited (number = order)", className: "border border-emerald-500 bg-emerald-500/20" },
    ],
  });
}

const preorder = makeTraversal("pre", "binary-tree-preorder-traversal");
const inorder = makeTraversal("in", "binary-tree-inorder-traversal");
const postorder = makeTraversal("post", "binary-tree-postorder-traversal");

/* ---------- Invert Binary Tree ---------- */

const invertTree = defineProblem<BTree>({
  slug: "invert-binary-tree",
  name: "Invert Binary Tree",
  code: [
    "procedure invertTree(node)",
    "  if node is null: return null",
    "  swap(node.left, node.right)",
    "  invertTree(node.left)",
    "  invertTree(node.right)",
    "  return node",
  ],
  opsLabel: ["node visit", "node visits"],
  presets: [
    { label: "[4, 2, 7, 1, 3, 6, 9]", input: lo([4, 2, 7, 1, 3, 6, 9]) },
    { label: "Lopsided", input: lo([1, 2, null, 3, 4, null, null, 5]) },
    { label: "Full tree of 15", input: lo([8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]) },
  ],
  ...treeInput,
  solve(t0) {
    const r = new Recorder();
    const t = cloneTree(t0);
    const done = new Set<number>();
    const view = (tones: Record<number, Tone> = {}) => treeView(t, { tones: { ...Object.fromEntries([...done].map((id) => [id, "good" as Tone])), ...tones }, vars: [{ label: "swapped", value: String(done.size) }] });
    r.push(0, "Mirror the tree: every node's left and right children trade places. Do it at every node and the whole tree flips.", view());
    const go = (id: number) => {
      if (id < 0) return;
      r.ops++;
      [t.left[id], t.right[id]] = [t.right[id], t.left[id]];
      done.add(id);
      const kids = [t.left[id], t.right[id]].filter((c) => c >= 0).length;
      r.push(2, kids ? `At ${t.val[id]}: swap its children. Its whole left and right subtrees trade sides.` : `${t.val[id]} is a leaf: swapping two nulls changes nothing.`, view({ [id]: "active" }));
      go(t.left[id]);
      go(t.right[id]);
    };
    go(t.root);
    r.push(5, `Done: ${formatTree(t)}. Every node was swapped once: O(n).`, view());
    return { steps: r.steps };
  },
  legend: [
    { label: "Swapping now", className: "bg-viz-current" },
    { label: "Swapped", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Maximum Depth ---------- */

const maxDepth = defineProblem<BTree>({
  slug: "maximum-depth-of-binary-tree",
  name: "Maximum Depth of Binary Tree",
  code: [
    "procedure maxDepth(node)",
    "  if node is null: return 0",
    "  left ← maxDepth(node.left)",
    "  right ← maxDepth(node.right)",
    "  return 1 + max(left, right)",
  ],
  opsLabel: ["node visit", "node visits"],
  raceHint: "Each tick is one node visited. Both are O(n).",
  presets: [
    { label: "[3, 9, 20, null, null, 15, 7]", input: lo([3, 9, 20, null, null, 15, 7]) },
    { label: "Deep on one side", input: lo([1, 2, 3, 4, null, null, null, 5, null, 6]) },
    { label: "Full tree of 15", input: lo([8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]) },
  ],
  ...treeInput,
  solve(t) {
    const r = new Recorder();
    const depth: Record<number, number> = {};
    const path: number[] = [];
    const view = (tones: Record<number, Tone> = {}) =>
      treeView(t, {
        tones: { ...Object.fromEntries(path.map((id) => [id, "write" as Tone])), ...Object.fromEntries(Object.keys(depth).map((id) => [Number(id), "good" as Tone])), ...tones },
        badges: Object.fromEntries(Object.entries(depth).map(([id, d]) => [Number(id), `depth ${d}`])),
        vars: [],
      });
    r.push(0, "A tree's depth is 1 (for the root) plus the deeper of its two subtrees. Ask each child, then combine: the answers flow up from the leaves.", view());
    const go = (id: number): number => {
      if (id < 0) return 0;
      r.ops++;
      path.push(id);
      r.push(2, `At ${t.val[id]}: ask both children for their depth.`, view({ [id]: "active" }));
      const a = go(t.left[id]);
      const b = go(t.right[id]);
      path.pop();
      depth[id] = 1 + Math.max(a, b);
      r.push(4, `${t.val[id]}: left ${a}, right ${b}, so 1 + max = ${depth[id]}.`, view({ [id]: "active" }));
      return depth[id];
    };
    const d = go(t.root);
    r.push(4, `The tree is ${d} level${d === 1 ? "" : "s"} deep. O(n) time; the recursion is as deep as the tree.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "bfs",
      label: "Count levels with BFS",
      code: ["procedure maxDepth(root)", "  queue ← [root]; depth ← 0", "  while queue is not empty", "    depth ← depth + 1", "    take every node on this level; queue their children", "  return depth"],
      run(t) {
        const r = new Recorder();
        let queue = [t.root];
        let d = 0;
        const seen: number[] = [];
        const view = () => treeView(t, { tones: { ...Object.fromEntries(seen.map((id) => [id, "good" as Tone])), ...Object.fromEntries(queue.map((id) => [id, "write" as Tone])) }, list: { label: "queue", items: queue.map((id) => String(t.val[id])) }, vars: [{ label: "depth", value: String(d) }] });
        r.push(1, "Go level by level and count the levels.", view());
        while (queue.length) {
          d++;
          const next: number[] = [];
          for (const id of queue) {
            r.ops++;
            seen.push(id);
            next.push(...[t.left[id], t.right[id]].filter((c) => c >= 0));
          }
          queue = next;
          r.push(4, `Level ${d} done.`, view());
        }
        r.push(5, `${d} levels.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current node", className: "bg-viz-current" },
    { label: "Waiting for its children", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Depth known", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Diameter ---------- */

const diameter = defineProblem<BTree>({
  slug: "diameter-of-binary-tree",
  name: "Diameter of Binary Tree",
  code: [
    "procedure diameterOfBinaryTree(root)",
    "  best ← 0; height(root); return best",
    "procedure height(node)",
    "  if node is null: return 0",
    "  l ← height(node.left); r ← height(node.right)",
    "  best ← max(best, l + r)  // longest path that bends at node",
    "  return 1 + max(l, r)",
  ],
  opsLabel: ["node visit", "node visits"],
  raceHint: "Each tick is one node visited. Computing heights again for every node costs O(n²).",
  presets: [
    { label: "[1, 2, 3, 4, 5]", input: lo([1, 2, 3, 4, 5]) },
    { label: "Longest path skips the root", input: lo([1, 2, null, 3, 4, 5, null, null, 6, 7, null, null, 8]) },
    { label: "Full tree of 15", input: lo([8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]) },
  ],
  ...treeInput,
  solve(t) {
    const r = new Recorder();
    const h: Record<number, number> = {};
    let best = 0;
    let bestAt = -1;
    const view = (tones: Record<number, Tone> = {}, edgeTones: Record<number, Tone> = {}) =>
      treeView(t, {
        tones: { ...Object.fromEntries(Object.keys(h).map((id) => [Number(id), "good" as Tone])), ...tones },
        edgeTones,
        badges: Object.fromEntries(Object.entries(h).map(([id, v]) => [Number(id), `h ${v}`])),
        vars: [{ label: "best", value: bestAt < 0 ? "0" : `${best} (bends at ${t.val[bestAt]})`, tone: "good" }],
      });
    r.push(1, "The longest path (counted in edges) goes up from one leaf to some node and back down to another leaf. At each node, the longest path that bends there is height(left) + height(right).", view());
    const go = (id: number): number => {
      if (id < 0) return 0;
      r.ops++;
      const a = go(t.left[id]);
      const b = go(t.right[id]);
      h[id] = 1 + Math.max(a, b);
      const better = a + b > best;
      if (better) {
        best = a + b;
        bestAt = id;
      }
      r.push(better ? 5 : 4, `${t.val[id]}: left height ${a}, right height ${b}. A path bending here is ${a + b} edges${better ? ": the longest so far." : "."} Its height is ${h[id]}.`, view({ [id]: "active" }));
      return h[id];
    };
    go(t.root);
    // Highlight the best path: down the taller side on both sides of the bend.
    const edges: Record<number, Tone> = {};
    const down = (id: number) => {
      while (id >= 0) {
        edges[id] = "good";
        const [L, R] = [t.left[id], t.right[id]];
        id = (L >= 0 ? h[L] : 0) >= (R >= 0 ? h[R] : 0) ? L : R;
      }
    };
    if (bestAt >= 0) {
      if (t.left[bestAt] >= 0) down(t.left[bestAt]);
      if (t.right[bestAt] >= 0) down(t.right[bestAt]);
    }
    r.push(1, `The diameter is ${best} edges, found in one pass: each node computed its height once and checked the path through itself.`, view({ ...(bestAt >= 0 ? { [bestAt]: "active" } : {}) }, edges));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Recompute heights at every node",
      code: ["procedure diameter(node)", "  if node is null: return 0", "  through ← height(node.left) + height(node.right)  // walks the subtree", "  return max(through, diameter(node.left), diameter(node.right))"],
      run(t) {
        const r = new Recorder();
        let best = 0;
        const height = (id: number): number => {
          if (id < 0) return 0;
          r.ops++;
          return 1 + Math.max(height(t.left[id]), height(t.right[id]));
        };
        const view = (cur?: number) => treeView(t, { tones: cur === undefined ? {} : { [cur]: "active" }, vars: [{ label: "best", value: String(best) }] });
        r.push(0, "For every node, measure both subtree heights from scratch.", view());
        const go = (id: number) => {
          if (id < 0) return;
          r.ops++;
          const through = height(t.left[id]) + height(t.right[id]);
          best = Math.max(best, through);
          r.push(2, `${t.val[id]}: ${through} edges through it (heights walked again).`, view(id));
          go(t.left[id]);
          go(t.right[id]);
        };
        go(t.root);
        r.push(3, `Diameter ${best}, after ${r.ops} visits.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current node", className: "bg-viz-current" },
    { label: "Height known", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Longest path", className: "bg-emerald-500" },
  ],
});

/* ---------- Serialize and Deserialize ---------- */

const serializeTree = defineProblem<BTree>({
  slug: "serialize-and-deserialize-binary-tree",
  name: "Serialize and Deserialize Binary Tree",
  code: [
    "procedure serialize(node)  // preorder, nulls included",
    "  if node is null: out.push('#'); return",
    "  out.push(node.val)",
    "  serialize(node.left); serialize(node.right)",
    "procedure deserialize(tokens)",
    "  t ← tokens.next()",
    "  if t == '#': return null",
    "  node ← new node(t)",
    "  node.left ← deserialize(tokens); node.right ← deserialize(tokens)",
    "  return node",
  ],
  opsLabel: ["token", "tokens"],
  presets: [
    { label: "[1, 2, 3, null, null, 4, 5]", input: lo([1, 2, 3, null, null, 4, 5]) },
    { label: "[5, 3, 8, 1, 4]", input: lo([5, 3, 8, 1, 4]) },
  ],
  ...treeInput,
  solve(t) {
    const r = new Recorder();
    const tokens: string[] = [];
    const seen: number[] = [];
    const view1 = (tones: Record<number, Tone> = {}) => treeView(t, { tones: { ...Object.fromEntries(seen.map((id) => [id, "good" as Tone])), ...tones }, vars: [{ label: "phase", value: "1: serialize" }], results: { label: "string", items: [...tokens] } });
    r.push(0, "Write the tree out in preorder, with '#' for every missing child. The '#' marks are what make it rebuildable: they say exactly where each subtree ends.", view1());
    const ser = (id: number) => {
      r.ops++;
      if (id < 0) {
        tokens.push("#");
        return;
      }
      tokens.push(String(t.val[id]));
      seen.push(id);
      r.push(2, `Write ${t.val[id]}, then its left subtree, then its right.`, view1({ [id]: "active" }));
      ser(t.left[id]);
      ser(t.right[id]);
      r.push(3, `${t.val[id]}'s subtree is written: ${tokens.join(",")}.`, view1({ [id]: "active" }));
    };
    ser(t.root);
    const copy: BTree = { val: [], left: [], right: [], root: -1 };
    let k = 0;
    const made: number[] = [];
    const view2 = (cur?: number) =>
      treeView(copy, { tones: { ...Object.fromEntries(made.map((id) => [id, "good" as Tone])), ...(cur === undefined ? {} : { [cur]: "active" as Tone }) }, vars: [{ label: "phase", value: "2: deserialize" }, { label: "next token", value: k < tokens.length ? tokens[k] : "—" }], results: { label: "tokens read", items: tokens.slice(0, k) } });
    r.push(4, `The string: "${tokens.join(",")}". Now read it back, token by token, in the same preorder.`, { ...view2(), nodes: [], edges: [], pos: [] });
    const des = (parent: number, side: "left" | "right" | null): number => {
      const tok = tokens[k++];
      r.ops++;
      if (tok === "#") return -1;
      const id = copy.val.length;
      copy.val.push(Number(tok));
      copy.left.push(-1);
      copy.right.push(-1);
      if (parent < 0) copy.root = id;
      else copy[side!][parent] = id;
      made.push(id);
      r.push(7, `Token ${tok}: make a node${parent < 0 ? " (the root)" : ` as ${copy.val[parent]}'s ${side} child`}. The next tokens build its left subtree.`, view2(id));
      copy.left[id] = des(id, "left");
      copy.right[id] = des(id, "right");
      return id;
    };
    des(-1, null);
    r.push(9, `Rebuilt: ${formatTree(copy)}. Both directions read every node and every '#' once: O(n).`, view2());
    return { steps: r.steps };
  },
  legend: [
    { label: "Current node", className: "bg-viz-current" },
    { label: "Written / rebuilt", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Construct from Preorder and Inorder ---------- */

type PreIn = { pre: number[]; ino: number[] };

function parsePreIn(text: string): PreIn | string {
  const parts = splitTwo(text, "preorder ; inorder");
  if (typeof parts === "string") return parts;
  const lists = parts.map((p) => p.replace(/[[\]]/g, "").split(/[\s,]+/).filter(Boolean).map(Number));
  const [pre, ino] = lists;
  if (!pre.length || pre.length > MAX_NODES || pre.some((v) => !Number.isInteger(v) || v < -99 || v > 99)) return `Give 1 to ${MAX_NODES} whole numbers from -99 to 99.`;
  if (new Set(pre).size !== pre.length) return "Values must be distinct, or the inorder position is ambiguous.";
  if (ino.length !== pre.length || [...ino].sort((a, b) => a - b).join() !== [...pre].sort((a, b) => a - b).join()) return "Both lists need the same values.";
  // Check they describe a real tree.
  let p = 0;
  const ok = (lo: number, hi: number): boolean => {
    if (lo > hi) return true;
    const k = ino.indexOf(pre[p++]);
    if (k < lo || k > hi) return false;
    return ok(lo, k - 1) && ok(k + 1, hi);
  };
  if (!ok(0, ino.length - 1)) return "Those two orders don't come from the same tree.";
  return { pre, ino };
}

function buildRun({ pre, ino }: PreIn, scan: boolean) {
  const r = new Recorder();
  const t: BTree = { val: [], left: [], right: [], root: -1 };
  const made: number[] = [];
  let p = 0;
  const pos = new Map(ino.map((v, i) => [v, i]));
  if (!scan) r.ops += ino.length;
  const view = (cur: number | undefined, range: string) =>
    treeView(t, {
      tones: { ...Object.fromEntries(made.map((id) => [id, "good" as Tone])), ...(cur === undefined ? {} : { [cur]: "active" as Tone }) },
      vars: [{ label: "next root (preorder)", value: p < pre.length ? String(pre[p]) : "—" }, { label: "inorder range", value: range }],
      results: { label: "preorder used", items: pre.slice(0, p).map(String) },
    });
  r.push(scan ? 0 : 1, scan ? "Same recursion, but find each root in the inorder list by scanning it." : `Preorder lists every subtree's root first. Inorder puts the left subtree before the root and the right subtree after. A hash map from value to inorder position makes each split O(1) (${ino.length} steps to build it).`, { ...view(undefined, "—"), nodes: [], edges: [], pos: [] });
  const make = (lo: number, hi: number, parent: number, side: "left" | "right" | null): number => {
    if (lo > hi) return -1;
    const v = pre[p++];
    let k: number;
    if (scan) {
      k = lo;
      while (ino[k] !== v) {
        r.ops++;
        k++;
      }
      r.ops++;
    } else {
      k = pos.get(v)!;
      r.ops++;
    }
    const id = t.val.length;
    t.val.push(v);
    t.left.push(-1);
    t.right.push(-1);
    if (parent < 0) t.root = id;
    else t[side!][parent] = id;
    made.push(id);
    const leftPart = ino.slice(lo, k);
    const rightPart = ino.slice(k + 1, hi + 1);
    r.push(scan ? 2 : 7, `${v} is the next preorder value, so it's this subtree's root. In inorder it's at ${k}: ${leftPart.length ? fmtList(leftPart) : "nothing"} goes left, ${rightPart.length ? fmtList(rightPart) : "nothing"} goes right.${scan ? ` (Found by scanning ${k - lo + 1} value${k - lo ? "s" : ""}.)` : ""}`, view(id, fmtList(ino.slice(lo, hi + 1))));
    t.left[id] = make(lo, k - 1, id, "left");
    t.right[id] = make(k + 1, hi, id, "right");
    return id;
  };
  make(0, ino.length - 1, -1, null);
  r.push(scan ? 3 : 9, `Rebuilt: ${formatTree(t)}, after ${r.ops} steps${scan ? ". On a lopsided tree every scan is long: O(n²)." : ": O(n)."}`, view(undefined, "—"));
  return { steps: r.steps };
}

const buildTree = defineProblem<PreIn>({
  slug: "construct-binary-tree-from-preorder-and-inorder-traversal",
  name: "Construct Binary Tree from Preorder and Inorder Traversal",
  code: [
    "procedure buildTree(preorder, inorder)",
    "  pos ← map from each value to its index in inorder",
    "  p ← 0  // next root, in preorder",
    "  return make(0, n − 1)",
    "procedure make(lo, hi)  // inorder[lo..hi] is this subtree",
    "  if lo > hi: return null",
    "  root ← new node(preorder[p]); p ← p + 1",
    "  k ← pos[root.val]  // left of k: left subtree; right of k: right",
    "  root.left ← make(lo, k − 1); root.right ← make(k + 1, hi)",
    "  return root",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one step: a map lookup, or one value checked while scanning inorder.",
  presets: [
    { label: "LeetCode example", input: { pre: [3, 9, 20, 15, 7], ino: [9, 3, 15, 20, 7] } },
    { label: "Seven nodes", input: { pre: [8, 4, 2, 6, 12, 10, 14], ino: [2, 4, 6, 8, 10, 12, 14] } },
    { label: "Lopsided (scan is slow)", input: { pre: [9, 8, 7, 6, 5, 4, 3, 2, 1], ino: [1, 2, 3, 4, 5, 6, 7, 8, 9] } },
  ],
  inputHint: "preorder ; inorder, e.g. 3, 9, 20, 15, 7 ; 9, 3, 15, 20, 7",
  parse: parsePreIn,
  format: ({ pre, ino }) => `${pre.join(", ")} ; ${ino.join(", ")}`,
  solve: (input) => buildRun(input, false),
  rivals: [
    {
      id: "scan",
      label: "Scan inorder for each root",
      code: ["procedure make(lo, hi)", "  if lo > hi: return null", "  k ← scan inorder[lo..hi] for preorder[p]  // O(n)", "  build left from lo..k − 1, right from k + 1..hi"],
      run: (input) => buildRun(input, true),
    },
  ],
  legend: [
    { label: "Just built", className: "bg-viz-current" },
    { label: "Built", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Two trees side by side (Same Tree, Subtree) ---------- */

type Pair = { a: BTree; b: BTree };

/** Draws tree a on the left and tree b on the right of one graph view. */
function pairView(
  { a, b }: Pair,
  ta: Record<number, Tone>,
  tb: Record<number, Tone>,
  names: [string, string],
  rest: { vars: Var[]; list?: GraphView["list"]; results?: GraphView["results"] },
): GraphView {
  const va = treeView(a, { tones: ta, badges: { [a.root]: names[0] }, vars: [] });
  const vb = treeView(b, { tones: tb, badges: { [b.root]: names[1] }, vars: [] });
  const off = va.nodes.length;
  return {
    kind: "graph",
    nodes: [...va.nodes, ...vb.nodes],
    edges: [...va.edges, ...vb.edges.map((e) => ({ ...e, from: e.from + off, to: e.to + off }))],
    pos: [...va.pos!.map(([x, y]): [number, number] => [x * 0.42, y]), ...vb.pos!.map(([x, y]): [number, number] => [0.58 + x * 0.42, y])],
    ...rest,
  };
}

function parsePair(text: string, maxA: number, maxB: number, names: [string, string]): Pair | string {
  const parts = splitTwo(text, `${names[0]} ; ${names[1]}`);
  if (typeof parts === "string") return parts;
  const a = parseLevelOrder(parts[0]);
  if (typeof a === "string") return a;
  const b = parseLevelOrder(parts[1]);
  if (typeof b === "string") return b;
  if (nodeCount(a) > maxA) return `Keep ${names[0]} to ${maxA} nodes so both trees fit.`;
  if (nodeCount(b) > maxB) return `Keep ${names[1]} to ${maxB} nodes so both trees fit.`;
  return { a, b };
}

const formatPair = ({ a, b }: Pair) => `${formatTree(a)} ; ${formatTree(b)}`;

/** Preorder with "#" for every missing child: two trees are equal exactly when these match. */
function serialize(t: BTree, id = t.root, out: { tok: string; id: number }[] = []) {
  if (id < 0) out.push({ tok: "#", id: -1 });
  else {
    out.push({ tok: String(t.val[id]), id });
    serialize(t, t.left[id], out);
    serialize(t, t.right[id], out);
  }
  return out;
}

const pairLegend = [
  { label: "Comparing", className: "bg-viz-current" },
  { label: "Matched", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Mismatch", className: "border border-red-500 bg-red-500/15" },
];

/* ---------- Same Tree ---------- */

const sameTree = defineProblem<Pair>({
  slug: "same-tree",
  name: "Same Tree",
  code: [
    "procedure isSameTree(p, q)",
    "  if p and q are both null: return true",
    "  if only one is null, or p.val ≠ q.val: return false",
    "  return isSameTree(p.left, q.left) and isSameTree(p.right, q.right)",
  ],
  opsLabel: ["node visit", "node visits"],
  raceHint: "Each tick is one pair of nodes compared, or one node written out. Walking both trees together stops at the first difference.",
  presets: [
    { label: "Same: [1, 2, 3]", input: { a: lo([1, 2, 3]), b: lo([1, 2, 3]) } },
    { label: "Mirrored: [1, 2] vs [1, null, 2]", input: { a: lo([1, 2]), b: lo([1, null, 2]) } },
    { label: "Differ at a leaf", input: { a: lo([4, 2, 6, 1, 3, 5, 7]), b: lo([4, 2, 6, 1, 3, 5, 8]) } },
    { label: "Differ at the root", input: { a: lo([1, 2, 3, 4, 5, 6, 7]), b: lo([9, 2, 3, 4, 5, 6, 7]) } },
  ],
  inputHint: "p ; q in level order, e.g. 1, 2, 3 ; 1, 2, 3",
  parse: (text) => parsePair(text, 7, 7, ["p", "q"]),
  format: formatPair,
  solve(pair) {
    const { a, b } = pair;
    const r = new Recorder();
    const ta: Record<number, Tone> = {};
    const tb: Record<number, Tone> = {};
    const view = (vars: Var[] = []) => pairView(pair, { ...ta }, { ...tb }, ["p", "q"], { vars });
    r.push(0, "Walk both trees at the same time, in the same direction. At every step the two nodes must both be missing, or both exist with the same value.", view());
    const go = (x: number, y: number): boolean => {
      if (x < 0 && y < 0) return true;
      r.ops++;
      if (x < 0 || y < 0) {
        if (x >= 0) ta[x] = "bad";
        if (y >= 0) tb[y] = "bad";
        r.push(2, `${x >= 0 ? `p has ${a.val[x]}` : "p has nothing"} here, but ${y >= 0 ? `q has ${b.val[y]}` : "q has nothing"}: the shapes differ.`, view());
        return false;
      }
      ta[x] = "active";
      tb[y] = "active";
      r.push(2, `Compare ${a.val[x]} with ${b.val[y]}.`, view());
      if (a.val[x] !== b.val[y]) {
        ta[x] = "bad";
        tb[y] = "bad";
        r.push(2, `${a.val[x]} ≠ ${b.val[y]}: not the same tree. Stop.`, view());
        return false;
      }
      ta[x] = "good";
      tb[y] = "good";
      r.push(3, `Both ${a.val[x]}. Now their left subtrees must match, then their right ones.`, view());
      return go(a.left[x], b.left[y]) && go(a.right[x], b.right[y]);
    };
    const same = go(a.root, b.root);
    r.push(3, same ? `Every node matched in value and position: the same tree, after ${r.ops} comparisons.` : `Not the same tree. Found after ${r.ops} comparison${r.ops === 1 ? "" : "s"}, without looking at the rest.`, view([{ label: "answer", value: String(same), tone: same ? "good" : "bad" }]));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "serialize",
      label: "Serialize both, then compare",
      code: ["procedure isSameTree(p, q)", "  sp ← preorder of p, with # for each missing child", "  sq ← preorder of q, the same way", "  return sp = sq"],
      run(pair) {
        const { a, b } = pair;
        const r = new Recorder();
        const ta: Record<number, Tone> = {};
        const tb: Record<number, Tone> = {};
        const sp: string[] = [];
        const sq: string[] = [];
        const view = (vars: Var[] = []) => pairView(pair, { ...ta }, { ...tb }, ["p", "q"], { vars, list: { label: "p | q", items: [...sp, "|", ...sq] } });
        r.push(0, "Write each tree out in full as a preorder list with # for every gap, then compare the two lists.", view());
        for (const [t, out, tones, line] of [[a, sp, ta, 1], [b, sq, tb, 2]] as const) {
          for (const { tok, id } of serialize(t)) {
            r.ops++;
            out.push(tok);
            if (id >= 0) tones[id] = "write";
            r.push(line, `Write ${tok === "#" ? "# (a missing child)" : tok}.`, view());
          }
        }
        let same = sp.length === sq.length;
        for (let k = 0; same && k < sp.length; k++) {
          r.ops++;
          if (sp[k] !== sq[k]) same = false;
        }
        r.push(3, `${same ? "The lists match" : "The lists differ"}, after ${r.ops} steps: both trees were written out in full even if they differed at the root.`, view([{ label: "answer", value: String(same), tone: same ? "good" : "bad" }]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [...pairLegend, { label: "Written out (rival)", className: "border border-sky-500 bg-sky-500/20" }],
});

/* ---------- Subtree of Another Tree ---------- */

const subtree = defineProblem<Pair>({
  slug: "subtree-of-another-tree",
  name: "Subtree of Another Tree",
  code: [
    "procedure isSubtree(root, sub)",
    "  if root is null: return false",
    "  if sameTree(root, sub): return true  // does the whole tree hanging here match?",
    "  return isSubtree(root.left, sub) or isSubtree(root.right, sub)",
    "procedure sameTree(p, q)",
    "  if both are null: return true",
    "  if one is null or p.val ≠ q.val: return false",
    "  return sameTree(p.left, q.left) and sameTree(p.right, q.right)",
  ],
  opsLabel: ["node visit", "node visits"],
  raceHint: "Each tick is one node pair compared (DFS), or one token written or compared (serialize + KMP). The DFS can redo up to m·n comparisons; the string search stays O(m + n).",
  presets: [
    { label: "[3, 4, 5, 1, 2] ; [4, 1, 2]", input: { a: lo([3, 4, 5, 1, 2]), b: lo([4, 1, 2]) } },
    { label: "Extra node below: no match", input: { a: lo([3, 4, 5, 1, 2, null, null, null, null, 0]), b: lo([4, 1, 2]) } },
    { label: "Many near-misses", input: { a: lo([1, 1, 1, 1, 1, 1, 1, 1, 1, null, null, null, null, null, 2]), b: lo([1, 1, 2]) } },
  ],
  inputHint: "root ; subRoot in level order, e.g. 3, 4, 5, 1, 2 ; 4, 1, 2",
  parse: (text) => parsePair(text, 11, 7, ["root", "sub"]),
  format: formatPair,
  solve(pair) {
    const { a, b } = pair;
    const r = new Recorder();
    let ta: Record<number, Tone> = {};
    let tb: Record<number, Tone> = {};
    const view = (start: number | null, vars: Var[] = []) => pairView(pair, { ...ta }, { ...tb }, ["root", "sub"], { vars: [{ label: "trying from", value: start === null ? "—" : String(a.val[start]) }, ...vars] });
    r.push(0, "Try every node of root as the top of a copy of sub. At each one, run Same Tree on the subtree hanging below it.", view(null));
    const same = (x: number, y: number, start: number): boolean => {
      if (x < 0 && y < 0) return true;
      r.ops++;
      if (x < 0 || y < 0) {
        if (x >= 0) ta[x] = "bad";
        if (y >= 0) tb[y] = "bad";
        r.push(6, `${x >= 0 ? `root has an extra node ${a.val[x]}` : `root is missing sub's ${b.val[y]}`} here: no match from ${a.val[start]}.`, view(start));
        return false;
      }
      ta[x] = "active";
      tb[y] = "active";
      if (a.val[x] !== b.val[y]) {
        ta[x] = "bad";
        tb[y] = "bad";
        r.push(6, `${a.val[x]} ≠ ${b.val[y]}: no match from ${a.val[start]}.`, view(start));
        return false;
      }
      ta[x] = "good";
      tb[y] = "good";
      r.push(7, `${a.val[x]} = ${b.val[y]}: keep going.`, view(start));
      return same(a.left[x], b.left[y], start) && same(a.right[x], b.right[y], start);
    };
    const go = (x: number): boolean => {
      if (x < 0) return false;
      ta = { [x]: "write" };
      tb = {};
      r.push(2, `Try ${a.val[x]} as the top of sub.`, view(x));
      if (same(x, b.root, x)) {
        r.push(2, `Every node of sub matched the tree below ${a.val[x]}: it's a subtree.`, view(x, [{ label: "answer", value: "true", tone: "good" }]));
        return true;
      }
      return go(a.left[x]) || go(a.right[x]);
    };
    if (!go(a.root)) {
      ta = {};
      tb = {};
      r.push(3, `No node of root starts an exact copy of sub: false, after ${r.ops} comparisons.`, view(null, [{ label: "answer", value: "false", tone: "bad" }]));
    }
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "kmp",
      label: "Serialize, then search with KMP",
      code: [
        "procedure isSubtree(root, sub)",
        "  t ← preorder of root with # for gaps; p ← the same for sub",
        "  return p occurs in t  // KMP over tokens: O(m + n)",
      ],
      run(pair) {
        const { a, b } = pair;
        const r = new Recorder();
        const t = serialize(a).map((x) => x.tok);
        const p = serialize(b).map((x) => x.tok);
        r.ops += t.length + p.length;
        const lps = Array(p.length).fill(0);
        for (let i = 1, k = 0; i < p.length; ) {
          r.ops++;
          if (p[i] === p[k]) lps[i++] = ++k;
          else if (k) k = lps[k - 1];
          else lps[i++] = 0;
        }
        const view = (tones: Record<number, Tone>, win: [number, number] | null, vars: Var[]): ArrayView => ({
          kind: "array",
          cells: t.map((v, i) => ({ value: v, tone: tones[i] ?? "idle" })),
          pointers: [],
          window: win ? { from: win[0], to: win[1], tone: "ok" } : null,
          map: { label: "pattern (sub)", entries: p.map((key) => ({ key, value: "" })) },
          vars,
        });
        r.push(1, `Write both trees out as preorder token lists, with # marking every missing child, so a match means the same shape and not just the same values. ${t.length + p.length} tokens, plus building KMP's table.`, view({}, null, []));
        let k = 0;
        for (let i = 0; i < t.length; i++) {
          while (k && t[i] !== p[k]) {
            r.ops++;
            k = lps[k - 1];
          }
          r.ops++;
          const hit = t[i] === p[k];
          if (hit) k++;
          r.push(2, `Token ${i} (${t[i]}): ${k} pattern token${k === 1 ? "" : "s"} matched so far.`, view({ [i]: hit ? "good" : "compare" }, k ? [i - k + 1, i] : null, [{ label: "matched", value: `${k} of ${p.length}` }]));
          if (k === p.length) {
            r.push(2, `The whole pattern appears: sub is a subtree. ${r.ops} steps in all.`, view({}, [i - k + 1, i], [{ label: "answer", value: "true", tone: "good" }]));
            return { steps: r.steps };
          }
        }
        r.push(2, `The pattern never appears: false, after ${r.ops} steps.`, view({}, null, [{ label: "answer", value: "false", tone: "bad" }]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [{ label: "Candidate top", className: "border border-sky-500 bg-sky-500/20" }, ...pairLegend],
});

export const treeProblems: Record<string, AnyProblem> = Object.fromEntries(
  [
    preorder,
    inorder,
    postorder,
    levelOrder,
    maxDepth,
    invertTree,
    sameTree,
    subtree,
    diameter,
    validateBst,
    lcaBst,
    kthSmallest,
    deleteNode,
    buildTree,
    serializeTree,
    trie,
  ].map((p) => [p.slug, p]),
);

