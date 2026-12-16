/**
 * Stack and monotonic stack problems. The input is an array view; the stack is drawn in the
 * map panel under it, bottom first. One op = one element pushed, popped or checked.
 * Client-safe.
 */
import { defineProblem, fmtList, parseInts, Recorder, type AnyProblem, type ArrayView, type Pointer, type Tone, type Var } from "./types";

function arr(values: (number | string)[], tones: Record<number, Tone>, pointers: Pointer[], vars: Var[], stack: { label: string; items: string[]; tones?: Record<number, Tone> }, extra: Partial<ArrayView> = {}): ArrayView {
  return {
    kind: "array",
    cells: values.map((v, i) => ({ value: String(v), tone: tones[i] ?? "idle" })),
    pointers,
    vars,
    map: { label: stack.label, entries: stack.items.map((key, i) => ({ key, value: "", tone: stack.tones?.[i] })) },
    ...extra,
  };
}

const top = (items: unknown[]) => ({ [items.length - 1]: "active" as Tone });

const stackLegend = [
  { label: "Current", className: "bg-viz-current" },
  { label: "Comparing", className: "border border-amber-500 bg-amber-400/25" },
  { label: "Answered / matched", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Mismatch", className: "border border-red-500 bg-red-500/15" },
];

/* ---------- Valid Parentheses ---------- */

const OPEN: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

const validParentheses = defineProblem<{ s: string }>({
  slug: "valid-parentheses",
  name: "Valid Parentheses",
  code: [
    "procedure isValid(s)",
    "  stack ← []",
    "  for each char c in s",
    "    if c is an opening bracket: stack.push(c)",
    "    else if stack is empty or stack.pop() doesn't match c",
    "      return false",
    "  return stack is empty  // nothing left unclosed",
  ],
  opsLabel: ["character", "characters"],
  presets: [
    { label: "([]{})", input: { s: "([]{})" } },
    { label: "Mismatch: ([)]", input: { s: "([)]" } },
    { label: "Deep nesting", input: { s: "{[(({[]}))]}()" } },
    { label: "Unclosed", input: { s: "(([]" } },
  ],
  inputHint: "brackets only, e.g. ([]{})",
  parse(text) {
    const s = text.replace(/\s+/g, "");
    if (!s) return "Type some brackets.";
    if (!/^[()[\]{}]+$/.test(s)) return "Use only the characters ( ) [ ] { }.";
    if (s.length > 20) return "Use at most 20 characters.";
    // Wrapped in an object: a bare string result would read as a parse error.
    return { s };
  },
  format: ({ s }) => s,
  solve({ s }) {
    const r = new Recorder();
    const chars = [...s];
    const stack: number[] = [];
    const matched = new Set<number>();
    const view = (i: number | null, tones: Record<number, Tone> = {}, stackTones: Record<number, Tone> = {}) =>
      arr(
        chars,
        { ...Object.fromEntries([...matched].map((k) => [k, "good" as Tone])), ...tones },
        i === null ? [] : [{ label: "i", index: i }],
        [{ label: "stack size", value: String(stack.length) }],
        { label: "stack (bottom → top)", items: stack.map((k) => chars[k]), tones: stackTones },
      );
    r.push(1, "Every closing bracket must match the most recent unclosed opening bracket. 'Most recent' is exactly what a stack gives you.", view(null));
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      r.ops++;
      if (!OPEN[c]) {
        stack.push(i);
        r.push(3, `'${c}' opens: push it. It must be closed before anything opened earlier.`, view(i, { [i]: "active" }, top(stack)));
        continue;
      }
      if (!stack.length) {
        r.push(4, `'${c}' closes, but the stack is empty: nothing to close. Invalid.`, view(i, { [i]: "bad" }));
        r.push(5, "Return false.", view(i, { [i]: "bad" }));
        return { steps: r.steps };
      }
      const o = stack[stack.length - 1];
      if (chars[o] !== OPEN[c]) {
        r.push(4, `'${c}' closes, but the top of the stack is '${chars[o]}', which needs '${Object.keys(OPEN).find((k) => OPEN[k] === chars[o])}'. Invalid.`, view(i, { [i]: "bad", [o]: "bad" }, { [stack.length - 1]: "bad" }));
        r.push(5, "Return false.", view(i, { [i]: "bad", [o]: "bad" }));
        return { steps: r.steps };
      }
      stack.pop();
      matched.add(i).add(o);
      r.push(4, `'${c}' closes the '${chars[o]}' on top of the stack: pop it.`, view(i, { [i]: "good", [o]: "good" }));
    }
    const ok = stack.length === 0;
    r.push(6, ok ? `Every bracket was matched, and the stack is empty: valid, in one pass.` : `The string ended with ${stack.length} bracket${stack.length === 1 ? "" : "s"} still open: invalid.`, view(null, ok ? {} : Object.fromEntries(stack.map((k) => [k, "bad" as Tone]))));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "replace",
      label: "Remove pairs until none are left",
      code: ["procedure isValid(s)", "  repeat", "    remove every '()', '[]' and '{}' from s", "  until nothing was removed", "  return s is empty"],
      run({ s }) {
        const r = new Recorder();
        let cur = s;
        r.push(1, "Keep deleting adjacent matching pairs. Each pass rescans the whole string.", arr([...cur], {}, [], [{ label: "pass", value: "0" }], { label: "string", items: [cur || "(empty)"] }));
        for (let pass = 1; ; pass++) {
          r.ops += cur.length;
          const nextS = cur.replace(/\(\)|\[\]|\{\}/g, "");
          r.push(2, `Pass ${pass}: scan ${cur.length} characters, remove ${(cur.length - nextS.length) / 2} pair${cur.length - nextS.length === 2 ? "" : "s"}.`, arr([...(nextS || "·")], {}, [], [{ label: "pass", value: String(pass) }], { label: "string", items: [nextS || "(empty)"] }));
          if (nextS === cur) break;
          cur = nextS;
          if (!cur) break;
        }
        r.push(4, cur ? `Stuck with "${cur}": invalid.` : "Nothing left: valid. But nested input needs a pass per level: O(n²).", arr([...(cur || "·")], {}, [], [], { label: "string", items: [cur || "(empty)"] }));
        return { steps: r.steps };
      },
    },
  ],
  legend: stackLegend,
});

/* ---------- Min Stack ---------- */

type StackOp = { kind: "push"; v: number } | { kind: "pop" } | { kind: "top" } | { kind: "getMin" };

function parseStackOps(text: string): StackOp[] | string {
  const ops: StackOp[] = [];
  let size = 0;
  for (const raw of text.split(",").map((x) => x.trim()).filter(Boolean)) {
    const m = /^(push)\s+(-?\d+)$|^(pop|top|getmin|min)$/i.exec(raw);
    if (!m) return `Write operations like "push 5", "pop", "top" or "getMin".`;
    if (m[1]) {
      const v = Number(m[2]);
      if (v < -99 || v > 99) return "Values must be -99 to 99.";
      ops.push({ kind: "push", v });
      size++;
    } else {
      const k = m[3].toLowerCase();
      if (!size) return `"${raw}" on an empty stack: push something first.`;
      ops.push(k === "pop" ? { kind: "pop" } : k === "top" ? { kind: "top" } : { kind: "getMin" });
      if (k === "pop") size--;
    }
  }
  if (!ops.length || ops.length > 16) return "Give 1 to 16 operations.";
  if (ops.filter((o) => o.kind === "push").length > 10) return "Use at most 10 pushes.";
  return ops;
}

const fmtStackOp = (o: StackOp) => (o.kind === "push" ? `push ${o.v}` : o.kind);

const minStack = defineProblem<StackOp[]>({
  slug: "min-stack",
  name: "Min Stack",
  code: [
    "class MinStack",
    "  stack ← []; mins ← []  // mins[i] = smallest of stack[0..i]",
    "procedure push(x)",
    "  stack.push(x); mins.push(min(x, mins.top() if any))",
    "procedure pop()",
    "  stack.pop(); mins.pop()",
    "procedure top(): return stack.top()",
    "procedure getMin(): return mins.top()  // O(1)",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one step: an O(1) operation, or one value checked while scanning for the minimum.",
  presets: [
    { label: "LeetCode example", input: [{ kind: "push", v: -2 }, { kind: "push", v: 0 }, { kind: "push", v: -3 }, { kind: "getMin" }, { kind: "pop" }, { kind: "top" }, { kind: "getMin" }] },
    { label: "Many getMin calls", input: [{ kind: "push", v: 5 }, { kind: "push", v: 7 }, { kind: "push", v: 3 }, { kind: "push", v: 8 }, { kind: "push", v: 9 }, { kind: "push", v: 6 }, { kind: "getMin" }, { kind: "getMin" }, { kind: "pop" }, { kind: "getMin" }, { kind: "pop" }, { kind: "pop" }, { kind: "pop" }, { kind: "getMin" }] },
  ],
  inputHint: "operations, e.g. push -2, push 0, push -3, getMin, pop, top, getMin",
  parse: parseStackOps,
  format: (ops) => ops.map(fmtStackOp).join(", "),
  solve(ops) {
    const r = new Recorder();
    const stack: number[] = [];
    const mins: number[] = [];
    const out: string[] = [];
    const view = (tones: Record<number, Tone> = {}, op?: StackOp) =>
      arr(stack.length ? stack : ["·"], stack.length ? tones : {}, [], [{ label: "operation", value: op ? fmtStackOp(op) : "—" }, { label: "returned", value: fmtList(out) }], { label: "mins (bottom → top)", items: mins.map(String), tones: mins.length ? { [mins.length - 1]: "good" } : {} });
    r.push(1, "Next to the stack, keep a second stack of running minimums. Its top is always the minimum of everything currently on the stack.", view());
    for (const op of ops) {
      r.ops++;
      if (op.kind === "push") {
        const m = mins.length ? Math.min(op.v, mins[mins.length - 1]) : op.v;
        stack.push(op.v);
        mins.push(m);
        r.push(3, `push ${op.v}: the minimum is now min(${op.v}, previous minimum) = ${m}. Store it alongside.`, view(top(stack), op));
      } else if (op.kind === "pop") {
        const v = stack.pop()!;
        mins.pop();
        r.push(5, `pop removes ${v}, and its running minimum with it. The minimum below it comes back automatically.`, view({}, op));
      } else if (op.kind === "top") {
        out.push(String(stack[stack.length - 1]));
        r.push(6, `top returns ${stack[stack.length - 1]}.`, view(top(stack), op));
      } else {
        out.push(String(mins[mins.length - 1]));
        r.push(7, `getMin returns ${mins[mins.length - 1]}: just read the top of mins. No scanning.`, view({}, op));
      }
    }
    r.push(0, `Every operation took one step. Returned ${fmtList(out)}.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "scan",
      label: "Scan for the minimum",
      code: ["class MinStack", "  stack ← []", "procedure getMin()", "  best ← stack[0]", "  for each x in stack: best ← min(best, x)  // O(n)", "  return best"],
      run(ops) {
        const r = new Recorder();
        const stack: number[] = [];
        const out: string[] = [];
        const view = (tones: Record<number, Tone> = {}, best?: number) =>
          arr(stack.length ? stack : ["·"], stack.length ? tones : {}, [], [{ label: "best", value: best === undefined ? "—" : String(best) }], { label: "returned", items: out });
        r.push(1, "Only one stack: getMin has to look at every value.", view());
        for (const op of ops) {
          if (op.kind === "push") {
            r.ops++;
            stack.push(op.v);
            r.push(1, `push ${op.v}.`, view(top(stack)));
          } else if (op.kind === "pop") {
            r.ops++;
            stack.pop();
            r.push(1, "pop.", view());
          } else if (op.kind === "top") {
            r.ops++;
            out.push(String(stack[stack.length - 1]));
            r.push(1, `top: ${stack[stack.length - 1]}.`, view(top(stack)));
          } else {
            let best = stack[0];
            for (let i = 0; i < stack.length; i++) {
              r.ops++;
              best = Math.min(best, stack[i]);
              r.push(4, `getMin: check ${stack[i]}, best so far ${best}.`, view({ [i]: "compare" }, best));
            }
            out.push(String(best));
          }
        }
        r.push(5, `Returned ${fmtList(out)}, but every getMin scanned the whole stack.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Top of the stack", className: "bg-viz-current" },
    { label: "Current minimum", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Scanning (rival)", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

/* ---------- Daily Temperatures ---------- */

const dailyTemperatures = defineProblem<number[]>({
  slug: "daily-temperatures",
  name: "Daily Temperatures",
  code: [
    "procedure dailyTemperatures(t)",
    "  answer ← zeros; stack ← []  // days still waiting, temps falling",
    "  for i = 0 to n - 1",
    "    while stack is not empty and t[i] > t[stack.top()]",
    "      j ← stack.pop()",
    "      answer[j] ← i - j  // day i is j's first warmer day",
    "    stack.push(i)",
    "  return answer",
  ],
  opsLabel: ["step", "steps"],
  presets: [
    { label: "LeetCode example", input: [73, 74, 75, 71, 69, 72, 76, 73] },
    { label: "Falling, then a heat wave", input: [80, 78, 76, 74, 72, 70, 68, 90] },
    { label: "Always warmer", input: [60, 61, 62, 63, 64, 65] },
  ],
  inputHint: "temperatures, e.g. 73, 74, 75, 71, 69, 72, 76, 73",
  parse: (text) => parseInts(text, { min: 30, max: 100, minLen: 1, maxLen: 14 }),
  format: (xs) => xs.join(", "),
  solve(t) {
    const r = new Recorder();
    const n = t.length;
    const ans: (number | null)[] = Array(n).fill(null);
    const stack: number[] = [];
    const view = (i: number | null, tones: Record<number, Tone> = {}) =>
      arr(
        t,
        { ...Object.fromEntries(ans.flatMap((a, k) => (a !== null ? [[k, "good" as Tone]] : []))), ...Object.fromEntries(stack.map((k) => [k, "write" as Tone])), ...tones },
        i === null ? [] : [{ label: "i", index: i }],
        [{ label: "answer", value: fmtList(ans.map((a) => (a === null ? "?" : a))) }],
        { label: "stack: days waiting (bottom → top)", items: stack.map((k) => `day ${k}: ${t[k]}°`) },
        { bars: true },
      );
    r.push(1, "Keep a stack of days that haven't seen a warmer day yet. Their temperatures only fall from bottom to top: a monotonic stack.", view(null));
    for (let i = 0; i < n; i++) {
      while (stack.length && t[i] > t[stack[stack.length - 1]]) {
        const j = stack.pop()!;
        ans[j] = i - j;
        r.ops++;
        r.push(5, `${t[i]}° beats day ${j}'s ${t[j]}°: day ${j} waited ${i - j} day${i - j === 1 ? "" : "s"}. Pop it.`, view(i, { [i]: "active", [j]: "good" }));
      }
      if (stack.length) {
        r.ops++;
        r.push(3, `${t[i]}° isn't warmer than day ${stack[stack.length - 1]}'s ${t[stack[stack.length - 1]]}°, so nothing below it can be answered either.`, view(i, { [i]: "active", [stack[stack.length - 1]]: "compare" }));
      }
      stack.push(i);
      r.ops++;
      r.push(6, `Push day ${i} (${t[i]}°): it's waiting for a warmer day now.`, view(i));
    }
    for (const j of stack) ans[j] = 0;
    r.push(7, `Days left on the stack never got warmer: 0. Each day was pushed and popped at most once, so it's O(n). Answer: ${fmtList(ans as number[])}.`, view(null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (look ahead from each day)",
      code: ["procedure dailyTemperatures(t)", "  for i = 0 to n - 1", "    for j = i + 1 to n - 1", "      if t[j] > t[i]: answer[i] ← j - i; break", "  return answer"],
      run(t) {
        const r = new Recorder();
        const n = t.length;
        const ans: (number | null)[] = Array(n).fill(null);
        const view = (tones: Record<number, Tone>, ptrs: Pointer[]) => arr(t, tones, ptrs, [{ label: "answer", value: fmtList(ans.map((a) => (a === null ? "?" : a))) }], { label: "stack", items: [] }, { bars: true });
        r.push(1, "For each day, scan forward until it gets warmer.", view({}, []));
        for (let i = 0; i < n; i++) {
          ans[i] = 0;
          for (let j = i + 1; j < n; j++) {
            r.ops++;
            const hit = t[j] > t[i];
            r.push(3, `Day ${i} (${t[i]}°) vs day ${j} (${t[j]}°)${hit ? ": warmer." : "."}`, view({ [i]: "active", [j]: hit ? "good" : "compare" }, [{ label: "i", index: i }, { label: "j", index: j }]));
            if (hit) {
              ans[i] = j - i;
              break;
            }
          }
        }
        r.push(4, `Done: ${fmtList(ans as number[])}. Long cold stretches made it rescan the same days again and again.`, view({}, []));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Today", className: "bg-viz-current" },
    { label: "Waiting on the stack", className: "bg-sky-500" },
    { label: "Answered", className: "bg-emerald-500" },
    { label: "Compared", className: "bg-amber-400" },
  ],
});

/* ---------- Largest Rectangle in Histogram ---------- */

const largestRectangle = defineProblem<number[]>({
  slug: "largest-rectangle-in-histogram",
  name: "Largest Rectangle in Histogram",
  code: [
    "procedure largestRectangle(h)",
    "  stack ← []; best ← 0  // bar indices, heights rising",
    "  for i = 0 to n  // h[n] = 0 flushes the stack at the end",
    "    while stack is not empty and h[i] < h[stack.top()]",
    "      height ← h[stack.pop()]",
    "      left ← stack.top() + 1 if stack else 0",
    "      best ← max(best, height × (i - left))",
    "    stack.push(i)",
    "  return best",
  ],
  opsLabel: ["step", "steps"],
  presets: [
    { label: "LeetCode example", input: [2, 1, 5, 6, 2, 3] },
    { label: "Valley", input: [6, 5, 4, 2, 4, 5, 6] },
    { label: "Rising", input: [1, 2, 3, 4, 5, 6, 7, 8] },
  ],
  inputHint: "bar heights, e.g. 2, 1, 5, 6, 2, 3",
  parse: (text) => parseInts(text, { min: 0, max: 12, minLen: 1, maxLen: 14 }),
  format: (xs) => xs.join(", "),
  solve(h) {
    const r = new Recorder();
    const n = h.length;
    const stack: number[] = [];
    let best = 0;
    let bestDesc = "";
    const view = (i: number | null, tones: Record<number, Tone> = {}, win: ArrayView["window"] = null) =>
      arr(
        h,
        { ...Object.fromEntries(stack.map((k) => [k, "write" as Tone])), ...tones },
        i === null || i >= n ? [] : [{ label: "i", index: i }],
        [{ label: "best", value: bestDesc ? `${best} ${bestDesc}` : String(best), tone: "good" }],
        { label: "stack: bars still growing (bottom → top)", items: stack.map((k) => `${k}: ${h[k]}`) },
        { bars: true, window: win },
      );
    r.push(1, "For each bar, the widest rectangle of its height stretches until a shorter bar on each side. A stack of rising bars finds both sides in one pass.", view(null));
    for (let i = 0; i <= n; i++) {
      const cur = i < n ? h[i] : 0;
      while (stack.length && cur < h[stack[stack.length - 1]]) {
        const k = stack.pop()!;
        const left = stack.length ? stack[stack.length - 1] + 1 : 0;
        const area = h[k] * (i - left);
        r.ops++;
        const better = area > best;
        if (better) {
          best = area;
          bestDesc = `(height ${h[k]}, bars ${left}–${i - 1})`;
        }
        r.push(6, `${i < n ? `Bar ${i} (${cur}) is shorter than` : "End of the bars: flush"} bar ${k} (${h[k]}). Its rectangle can't grow further: it spans bars ${left}–${i - 1}, area ${h[k]} × ${i - left} = ${area}.${better ? " New best!" : ""}`, view(i, { [k]: "active", ...(i < n ? { [i]: "compare" } : {}) }, { from: left, to: i - 1, tone: "ok", level: h[k] }));
      }
      if (i < n) {
        stack.push(i);
        r.ops++;
        r.push(7, `Push bar ${i} (${h[i]}). The stack's heights only rise, so the bar below each one is its left boundary.`, view(i, { [i]: "write" }));
      }
    }
    r.push(8, `The largest rectangle has area ${best} ${bestDesc}. Every bar was pushed and popped once: O(n).`, view(null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Expand from every bar",
      code: ["procedure largestRectangle(h)", "  for each bar i", "    expand left and right while bars are ≥ h[i]", "    best ← max(best, h[i] × width)", "  return best"],
      run(h) {
        const r = new Recorder();
        const n = h.length;
        let best = 0;
        const view = (tones: Record<number, Tone>, win: ArrayView["window"]) => arr(h, tones, [], [{ label: "best", value: String(best), tone: "good" }], { label: "stack", items: [] }, { bars: true, window: win });
        r.push(1, "For each bar, walk outwards while the bars are at least as tall.", view({}, null));
        for (let i = 0; i < n; i++) {
          let lo = i;
          let hi = i;
          r.ops++;
          while (lo > 0 && h[lo - 1] >= h[i]) {
            lo--;
            r.ops++;
          }
          while (hi < n - 1 && h[hi + 1] >= h[i]) {
            hi++;
            r.ops++;
          }
          best = Math.max(best, h[i] * (hi - lo + 1));
          r.push(3, `Bar ${i} (${h[i]}) stretches over ${lo}–${hi}: area ${h[i] * (hi - lo + 1)}. That took ${hi - lo + 1} looks.`, view({ [i]: "active" }, { from: lo, to: hi, tone: "ok", level: h[i] }));
        }
        r.push(4, `Best: ${best}. On tall plateaus it re-walks the same bars for every bar: O(n²).`, view({}, null));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Bar being popped", className: "bg-viz-current" },
    { label: "On the stack", className: "bg-sky-500" },
    { label: "Shorter bar that stops it", className: "bg-amber-400" },
    { label: "Rectangle measured", className: "bg-emerald-500/30" },
  ],
});

/* ---------- Evaluate Reverse Polish Notation ---------- */

const evalRpn = defineProblem<string[]>({
  slug: "evaluate-reverse-polish-notation",
  name: "Evaluate Reverse Polish Notation",
  code: [
    "procedure evalRPN(tokens)",
    "  stack ← []",
    "  for each token t",
    "    if t is a number: stack.push(t)",
    "    else",
    "      b ← stack.pop(); a ← stack.pop()  // order matters for - and /",
    "      stack.push(a t b)",
    "  return stack.pop()",
  ],
  opsLabel: ["token", "tokens"],
  presets: [
    { label: "2 1 + 3 *", input: ["2", "1", "+", "3", "*"] },
    { label: "4 13 5 / +", input: ["4", "13", "5", "/", "+"] },
    { label: "LeetCode example 3", input: ["10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"] },
  ],
  inputHint: "tokens separated by spaces, e.g. 2 1 + 3 *",
  parse(text) {
    const tokens = text.split(/[\s,]+/).filter(Boolean);
    if (!tokens.length || tokens.length > 15) return "Give 1 to 15 tokens.";
    let depth = 0;
    for (const t of tokens) {
      if (/^[-+*/]$/.test(t)) {
        if (depth < 2) return `"${t}" needs two numbers before it.`;
        depth--;
      } else if (/^-?\d+$/.test(t) && Math.abs(Number(t)) <= 999) depth++;
      else return `"${t}" isn't a number (-999 to 999) or one of + - * /.`;
    }
    if (depth !== 1) return "That leaves more than one number: add operators.";
    return tokens;
  },
  format: (ts) => ts.join(" "),
  solve(tokens) {
    const r = new Recorder();
    const stack: number[] = [];
    const view = (i: number | null, tones: Record<number, Tone> = {}, stackTones: Record<number, Tone> = {}) =>
      arr(tokens, tones, i === null ? [] : [{ label: "t", index: i }], [{ label: "stack size", value: String(stack.length) }], { label: "stack (bottom → top)", items: stack.map(String), tones: stackTones });
    r.push(1, "In postfix notation an operator comes after its two operands, so there are no parentheses and no precedence rules: a stack does all the work.", view(null));
    tokens.forEach((t, i) => {
      r.ops++;
      if (!/^[-+*/]$/.test(t)) {
        stack.push(Number(t));
        r.push(3, `${t} is a number: push it.`, view(i, { [i]: "active" }, top(stack)));
        return;
      }
      const b = stack.pop()!;
      const a = stack.pop()!;
      const v = t === "+" ? a + b : t === "-" ? a - b : t === "*" ? a * b : Math.trunc(a / b);
      r.push(5, `${t}: pop b = ${b}, then a = ${a}.`, view(i, { [i]: "active" }));
      stack.push(v);
      r.push(6, `Push ${a} ${t} ${b} = ${v}${t === "/" ? " (division truncates toward zero)" : ""}.`, view(i, { [i]: "good" }, { [stack.length - 1]: "good" }));
    });
    r.push(7, `The one value left, ${stack[0]}, is the answer.`, view(null, {}, { 0: "good" }));
    return { steps: r.steps };
  },
  legend: stackLegend.slice(0, 1).concat({ label: "Result pushed", className: "border border-emerald-500 bg-emerald-500/20" }),
});

export const stackProblems: Record<string, AnyProblem> = Object.fromEntries(
  [validParentheses, minStack, dailyTemperatures, largestRectangle, evalRpn].map((p) => [p.slug, p]),
);
