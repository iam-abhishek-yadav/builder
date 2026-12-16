/**
 * Shared model for "problem" visualizers (two pointers, backtracking, DP): a problem records a
 * run as a list of steps, and each step carries a snapshot of one view (array, tree, grid, table,
 * call stack or graph). Client-safe.
 */

export type Tone = "idle" | "active" | "compare" | "good" | "bad" | "dim" | "write";

export type Var = { label: string; value: string; tone?: "good" | "bad" | "accent" };

export type Pointer = { label: string; index: number };

/** A row of cells (numbers or characters) with pointers and an optional highlighted window. */
export type ArrayView = {
  kind: "array";
  cells: { value: string; tone: Tone }[];
  /** Draw cells as bars of height `value` (container with most water). */
  bars?: boolean;
  pointers: Pointer[];
  window?: { from: number; to: number; tone: "ok" | "bad" | "water"; level?: number } | null;
  /** A hash map or set shown under the array: key → value (value "" for a set). */
  map?: { label: string; entries: { key: string; value: string; tone?: Tone }[] };
  vars: Var[];
};

/** A recursion tree. Nodes live on the run (`Run.tree`); a step shows how much of it exists. */
export type TreeView = {
  kind: "tree";
  /** Nodes with id < count have been created. */
  count: number;
  /** Nodes with resolveOrder < resolved have returned (their result is shown). */
  resolved: number;
  current: number | null;
  vars: Var[];
  results?: { label: string; items: string[] };
};

export type TreeNode = {
  id: number;
  parent: number | null;
  label: string;
  status: "normal" | "solution" | "pruned" | "cached";
  result?: string;
  resolveOrder?: number;
};

/** A 2-D board of cells (N-Queens, word search, Sudoku). */
export type GridView = {
  kind: "grid";
  /** Shade alternate squares like a chessboard. */
  checker?: boolean;
  /** Shade alternate b × b boxes (Sudoku). */
  boxes?: number;
  cells: { text: string; tone: Tone }[][];
  vars: Var[];
  results?: { label: string; items: string[] };
};

/** A DP table; one row for 1-D problems. */
export type TableView = {
  kind: "table";
  rowLabels: string[];
  colLabels: string[];
  values: (string | null)[][];
  current?: [number, number];
  deps?: [number, number][];
  path?: [number, number][];
  vars: Var[];
};

/** Plain recursion shown as its call stack (for brute force that's too big to draw as a tree). */
export type CallsView = {
  kind: "calls";
  /** Bottom first. */
  stack: string[];
  vars: Var[];
};

/** Nodes and edges, drawn on a circle (or at fixed positions). Edges can carry arrows and labels. */
export type GraphView = {
  kind: "graph";
  nodes: { label: string; tone: Tone; badge?: string }[];
  edges: { from: number; to: number; tone?: Tone; label?: string; arrow?: boolean; dashed?: boolean }[];
  /** Positions in [0, 1] × [0, 1]; nodes go round a circle when missing. */
  pos?: [number, number][];
  /** A queue, stack or other list to show under the graph. */
  list?: { label: string; items: string[] };
  vars: Var[];
  results?: { label: string; items: string[] };
};

/** Intervals on a time axis, one row each (merge intervals, meeting rooms…). */
export type TimelineView = {
  kind: "timeline";
  /** The axis runs from min to max. */
  min: number;
  max: number;
  rows: { label: string; bars: { from: number; to: number; tone: Tone }[] }[];
  /** A vertical line at this time (a sweep line), or null. */
  marker?: number | null;
  vars: Var[];
  results?: { label: string; items: string[] };
};

export type View = ArrayView | TreeView | GridView | TableView | CallsView | GraphView | TimelineView;

export type Step = { line: number; note: string; ops: number; view: View };

export type Run = { steps: Step[]; tree?: TreeNode[] };

export type Rival<I> = {
  id: string;
  label: string;
  code: string[];
  run: (input: I) => Run;
  /** Why this rival can't race on this input (too slow to animate), or null. */
  unavailable?: (input: I) => string | null;
};

export type Problem<I> = {
  slug: string;
  name: string;
  code: string[];
  /** What one tick counts, e.g. ["check", "checks"]. */
  opsLabel: [string, string];
  /** Shown under the controls while racing, when "one <op> for both" isn't accurate. */
  raceHint?: string;
  presets: { label: string; input: I }[];
  /** Placeholder / format help for the custom input box. */
  inputHint: string;
  parse: (text: string) => I | string;
  format: (input: I) => string;
  solve: (input: I) => Run;
  rivals?: Rival<I>[];
  legend: { label: string; className: string }[];
};

export type AnyProblem = Problem<unknown>;

/** Erases the input type so problems of different shapes can share a registry. */
export function defineProblem<I>(p: Problem<I>): AnyProblem {
  return p as unknown as AnyProblem;
}

/** Records steps with a running operation count. */
export class Recorder {
  steps: Step[] = [];
  ops = 0;
  push(line: number, note: string, view: View) {
    this.steps.push({ line, note, ops: this.ops, view });
  }
}

/** Builds a recursion tree in creation order, tracking the order nodes return in. */
export class TreeBuilder {
  nodes: TreeNode[] = [];
  resolved = 0;
  add(parent: number | null, label: string, status: TreeNode["status"] = "normal") {
    const id = this.nodes.length;
    this.nodes.push({ id, parent, label, status });
    return id;
  }
  resolve(id: number, result?: string) {
    this.nodes[id].result = result;
    this.nodes[id].resolveOrder = this.resolved++;
  }
  view(current: number | null, vars: Var[], results?: TreeView["results"]): TreeView {
    return { kind: "tree", count: this.nodes.length, resolved: this.resolved, current, vars, results };
  }
}

/** Counts calls of a recursive function without recording, stopping at `limit`. */
export function countCalls(limit: number, run: (tick: () => boolean) => void) {
  let calls = 0;
  try {
    run(() => {
      calls++;
      if (calls > limit) throw new Error("limit");
      return true;
    });
  } catch {
    return Infinity;
  }
  return calls;
}

/* ---------- Parsing helpers ---------- */

export function parseInts(text: string, { min, max, minLen, maxLen }: { min: number; max: number; minLen: number; maxLen: number }) {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (parts.length < minLen) return `Enter at least ${minLen} number${minLen === 1 ? "" : "s"}.`;
  if (parts.length > maxLen) return `Use at most ${maxLen} numbers.`;
  const nums = parts.map(Number);
  if (nums.some((x) => !Number.isInteger(x) || x < min || x > max)) return `Use whole numbers from ${min} to ${max}.`;
  return nums;
}

export function parseInt1(text: string, label: string, min: number, max: number): number | string {
  const v = Number(text.trim());
  if (!text.trim() || !Number.isInteger(v) || v < min || v > max) return `${label} must be a whole number from ${min} to ${max}.`;
  return v;
}

/** Splits "a ; b" into two trimmed parts. */
export function splitTwo(text: string, what: string): [string, string] | string {
  const parts = text.split(";");
  if (parts.length !== 2) return `Use the format: ${what}`;
  return [parts[0].trim(), parts[1].trim()];
}

export const fmtList = (xs: (number | string)[]) => `[${xs.join(", ")}]`;
