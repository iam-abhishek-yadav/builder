/**
 * "Predict the next step" for the problem visualizers (two pointers, hashing, DP, trees, graphs,
 * backtracking, heaps). Pure and client-safe. One builder serves every problem by reading the
 * shape of the recorded steps:
 *
 *  1. Array views with two or more pointers that move: where are they after the next step?
 *  2. DP tables that fill a cell: what value goes in it?
 *  3. Otherwise, a branch in the code: which line runs next? A line counts as a branch only if
 *     the run itself went to two or more different lines after it.
 */

import type { ArrayView, Run, Step, TableView } from "@/lib/dsa/problems/types";
import { rotate, spread } from "./shared";
import type { PredictPuzzle } from "./types";

const pointerText = (v: ArrayView) => v.pointers.map((p) => `${p.label} = ${p.index}`).join(", ");
const sameLabels = (a: ArrayView, b: ArrayView) => a.pointers.map((p) => p.label).join() === b.pointers.map((p) => p.label).join();

function pointerPuzzle(cur: Step, next: Step, k: number): PredictPuzzle | null {
  if (cur.view.kind !== "array" || next.view.kind !== "array") return null;
  const a = cur.view;
  const b = next.view;
  // One pointer marching forward is no puzzle: ask only when there are two or more to choose between.
  if (a.pointers.length < 2 || !sameLabels(a, b) || pointerText(a) === pointerText(b)) return null;
  // Wrong choices: nothing moves, or one pointer moves by one in either direction.
  const variants = new Map<string, string>();
  variants.set(pointerText(b), pointerText(b));
  variants.set(pointerText(a), `They stay put: ${pointerText(a)}`);
  for (let i = 0; i < a.pointers.length; i++) {
    for (const d of [1, -1]) {
      const moved: ArrayView = { ...a, pointers: a.pointers.map((p, j) => (j === i ? { ...p, index: p.index + d } : p)) };
      const t = pointerText(moved);
      if (moved.pointers[i].index >= 0 && moved.pointers[i].index <= a.cells.length && !variants.has(t)) variants.set(t, t);
    }
  }
  const entries = [...variants.entries()];
  const options = [entries[0], ...rotate(entries.slice(1), `w${k}`).slice(0, 2)].map(([value, label]) => ({ value, label }));
  if (options.length < 2) return null;
  return {
    prompt: `Where are the pointers after the next step? Right now: ${pointerText(a)}.`,
    options: rotate(options, `${k}:${pointerText(b)}`),
    answer: pointerText(b),
    explanation: next.note,
  };
}

function tableCell(cur: TableView, next: TableView): [number, number] | null {
  const at = next.current;
  if (!at) return null;
  const [r, c] = at;
  const before = cur.values[r]?.[c] ?? null;
  const after = next.values[r]?.[c] ?? null;
  return before === null && after !== null ? at : null;
}

function tablePuzzle(cur: Step, next: Step, k: number): PredictPuzzle | null {
  if (cur.view.kind !== "table" || next.view.kind !== "table") return null;
  const at = tableCell(cur.view, next.view);
  if (!at) return null;
  const [r, c] = at;
  const answer = next.view.values[r][c]!;
  // Wrong choices: the cells it depends on, and the answer off by one.
  const pool = new Set<string>();
  for (const [dr, dc] of next.view.deps ?? []) {
    const v = cur.view.values[dr]?.[dc];
    if (v !== null && v !== undefined) pool.add(v);
  }
  const n = Number(answer);
  if (Number.isFinite(n)) [n + 1, n - 1, n * 2].forEach((x) => pool.add(String(x)));
  pool.delete(answer);
  const wrong = rotate([...pool], `t${k}`).slice(0, 2);
  if (wrong.length < 1) return null;
  const rowLabel = cur.view.rowLabels[r];
  const colLabel = cur.view.colLabels[c];
  const where = cur.view.rowLabels.length > 1 ? `row ${rowLabel}, column ${colLabel}` : `column ${colLabel}`;
  return {
    prompt: `What value goes in the table at ${where}?`,
    options: rotate([answer, ...wrong], `${k}:${answer}`).map((v) => ({ value: v, label: v })),
    answer,
    explanation: next.note,
  };
}

/**
 * For each line, the distinct lines that ran right after it. Pass several runs (the problem's
 * examples) so short runs still learn where their branches can go.
 */
export function problemSuccessors(runs: Run[]) {
  const map = new Map<number, Set<number>>();
  for (const { steps } of runs) {
    for (let i = 0; i + 1 < steps.length; i++) {
      const set = map.get(steps[i].line) ?? new Set<number>();
      set.add(steps[i + 1].line);
      map.set(steps[i].line, set);
    }
  }
  return map;
}

type Successors = ReturnType<typeof problemSuccessors>;

/** A code line without its trailing comment, which often gives the answer away. */
const bare = (line: string) => line.replace(/\s*\/\/.*$/, "").trim();

function branchPuzzle(steps: Step[], k: number, code: string[], next: Successors): PredictPuzzle | null {
  const cur = steps[k];
  const after = steps[k + 1];
  const choices = [...(next.get(cur.line) ?? [])].filter((l) => code[l]?.trim());
  if (choices.length < 2 || !choices.includes(after.line)) return null;
  // Lines with the same text can't be told apart.
  const texts = new Set(choices.map((l) => bare(code[l])));
  if (texts.size !== choices.length) return null;
  const options = [after.line, ...choices.filter((l) => l !== after.line).slice(0, 3)].map((l) => ({
    value: String(l),
    label: bare(code[l]),
  }));
  return {
    prompt: `The code is on \`${bare(code[cur.line])}\`. Which line runs next?`,
    options: rotate(options, `${k}:${after.line}`),
    answer: String(after.line),
    explanation: after.note,
  };
}

export function problemPuzzle(run: Run, k: number, code: string[], next: Successors = problemSuccessors([run])): PredictPuzzle | null {
  const cur = run.steps[k];
  const after = run.steps[k + 1];
  if (!cur || !after) return null;
  return pointerPuzzle(cur, after, k) ?? tablePuzzle(cur, after, k) ?? branchPuzzle(run.steps, k, code, next);
}

export function problemCheckpoints(run: Run, code: string[], next: Successors = problemSuccessors([run])): number[] {
  const at = (from: number) =>
    spread(run.steps.length - 1, (k) => k >= from && problemPuzzle(run, k, code, next) !== null, {
      spacing: Math.max(3, Math.floor(run.steps.length / 8)),
    });
  // Skip the very first step unless it is the only branch the run takes (short runs).
  const cps = at(1);
  return cps.length ? cps : at(0);
}
