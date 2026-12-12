/**
 * "Predict the next step" for the grid visualizers (pathfinding and maze generation). Pure and
 * client-safe. Three cells are labelled A, B and C on the board; the reader picks the one the
 * algorithm touches next. Wrong choices are cells it reaches much later, so ties can't make two
 * labels both right.
 */

import { NEVER, type PathRun } from "@/lib/dsa/pathfinding/engine";
import type { MazeRun } from "@/lib/dsa/maze/engine";
import { hash } from "@/lib/review/srs";
import { letters, spread } from "./shared";
import type { PredictPuzzle } from "./types";

/** Wrong choices must come at least this many steps after the right one. */
const GAP = 12;

function label(answer: number, wrong: number[], seed: string, prompt: string, explanation: string): PredictPuzzle | null {
  if (wrong.length < 2) return null;
  const cells = [answer, ...wrong.slice(0, 2)].sort((x, y) => hash(`${seed}:${x}`) - hash(`${seed}:${y}`));
  const marks = cells.map((index, i) => ({ index, label: letters[i] }));
  return {
    prompt,
    options: marks.map((m) => ({ value: m.label, label: `Cell ${m.label}` })),
    answer: marks.find((m) => m.index === answer)!.label,
    explanation,
    marks,
  };
}

/** Picks up to `n` cells, nearest to `near` first, with a deterministic tie-break. */
function nearest(cells: number[], near: number, cols: number, n: number, seed: string) {
  const d = (i: number) => Math.abs(Math.floor(i / cols) - Math.floor(near / cols)) + Math.abs((i % cols) - (near % cols));
  return [...cells].sort((x, y) => d(x) - d(y) || hash(`${seed}:${x}`) - hash(`${seed}:${y}`)).slice(0, n);
}

/* ---------- Pathfinding ---------- */

export function pathCheckpoints(run: PathRun): number[] {
  const steps = run.steps;
  return spread(steps.length - 1, (k) => k >= 2 && steps[k + 1]?.cell != null && pathPuzzle(run, k, "") !== null, {
    spacing: Math.max(6, Math.floor(steps.length / 7)),
  });
}

export function pathPuzzle(run: PathRun, k: number, name: string, cols = 31): PredictPuzzle | null {
  const next = run.steps[k + 1]?.cell;
  if (next == null) return null;
  const late = (i: number) => run.visitedAt[i] > k + 1 + GAP;
  // Frontier cells it gets to much later, then cells it hasn't even queued yet.
  const frontier: number[] = [];
  const unseen: number[] = [];
  for (let i = 0; i < run.visitedAt.length; i++) {
    if (i === next || !late(i)) continue;
    if (run.seenAt[i] <= k) frontier.push(i);
    else if (run.seenAt[i] !== NEVER && run.seenAt[i] <= k + GAP * 2) unseen.push(i);
  }
  const seed = `p${k}:${next}`;
  const wrong = [...nearest(frontier, next, cols, 2, seed), ...nearest(unseen, next, cols, 2, seed)];
  return label(next, wrong, seed, `Which marked cell does ${name || "the search"} explore next?`, run.steps[k + 1].note);
}

/* ---------- Maze generation ---------- */

export function mazeCheckpoints(run: MazeRun): number[] {
  return spread(run.steps.length - 1, (k) => k >= 2 && mazePuzzle(run, k, "passages") !== null, {
    spacing: Math.max(6, Math.floor(run.steps.length / 7)),
  });
}

export function mazePuzzle(run: MazeRun, k: number, builds: "passages" | "walls", cols = 31): PredictPuzzle | null {
  const flips: number[] = [];
  const later: number[] = [];
  for (let i = 0; i < run.flipAt.length; i++) {
    if (run.flipAt[i] === k + 1) flips.push(i);
    else if (run.flipAt[i] > k + 1 + GAP && run.flipAt[i] !== NEVER) later.push(i);
  }
  if (!flips.length) return null;
  const seed = `m${k}`;
  const answer = flips[hash(seed) % flips.length];
  const focus = run.steps[k].focus[0] ?? answer;
  const wrong = nearest(later, focus, cols, 2, seed);
  return label(
    answer,
    wrong,
    seed,
    builds === "passages" ? "Which marked cell gets carved into a passage next?" : "Which marked cell becomes a wall next?",
    run.steps[k + 1].note,
  );
}
