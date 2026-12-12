"use client";

import { useMemo } from "react";
import { generateMaze, mazeShort, mazeSlugs, mazeTraits, type MazeSlug } from "@/lib/dsa/maze/engine";
import { COLS, layouts, makeLayout, pathfindingShort, pathfindingSlugs, ROWS, runPathfinding, type PathfindingSlug } from "@/lib/dsa/pathfinding/engine";
import { mazeCheckpoints, mazePuzzle, pathCheckpoints, pathPuzzle } from "@/lib/predict/grid";
import { type FamilyProps, marksText, MiniGrid, PuzzleFrame, seeded, Unbuildable } from "./shared";

export function buildPath(explainerKey: string, seed: number) {
  const slug = explainerKey.replace("dsa/pathfinding/", "") as PathfindingSlug;
  if (!pathfindingSlugs.includes(slug)) return null;
  const r = seeded(seed);
  for (let tries = 0; tries < 5; tries++) {
    const grid = makeLayout(r.pick(layouts).value, r.seed());
    const run = runPathfinding(slug, grid);
    const checkpoints = pathCheckpoints(run);
    if (!checkpoints.length) continue;
    const k = r.pick(checkpoints);
    const puzzle = pathPuzzle(run, k, pathfindingShort[slug], COLS);
    if (puzzle) return { name: pathfindingShort[slug], grid, run, k, puzzle };
  }
  return null;
}

export function PathfindingReview({ explainerKey, seed, onAnswer }: FamilyProps) {
  const built = useMemo(() => buildPath(explainerKey, seed), [explainerKey, seed]);
  if (!built) return <Unbuildable />;
  const { grid, run, k, puzzle } = built;
  const classOf = (i: number) =>
    i === grid.start
      ? "bg-emerald-600"
      : i === grid.goal
        ? "bg-rose-600"
        : grid.cells[i] === 1
          ? "bg-foreground/80"
          : run.steps[k].cell === i
            ? "bg-brand"
            : run.visitedAt[i] <= k
              ? "bg-sky-400/35"
              : run.seenAt[i] <= k
                ? "bg-sky-500/70"
                : grid.cells[i] === 2
                  ? "bg-amber-800/40 dark:bg-amber-600/40"
                  : "bg-card";
  return (
    <PuzzleFrame
      puzzle={puzzle}
      onAnswer={onAnswer}
      intro={
        <>
          {built.name} is searching from S to G. Pale blue cells are explored, bright blue ones are queued, and the brand-colored cell was just expanded.
        </>
      }
    >
      <MiniGrid
        cols={COLS}
        count={ROWS * COLS}
        classOf={classOf}
        text={(i) => (i === grid.start ? "S" : i === grid.goal ? "G" : null)}
        marks={puzzle.marks ?? []}
        label={`Grid mid-search. ${marksText(puzzle.marks ?? [], COLS)}`}
      />
    </PuzzleFrame>
  );
}

export function buildMaze(explainerKey: string, seed: number) {
  const slug = explainerKey.replace("dsa/maze-generation/", "") as MazeSlug;
  if (!mazeSlugs.includes(slug)) return null;
  const r = seeded(seed);
  for (let tries = 0; tries < 5; tries++) {
    const run = generateMaze(slug, r.seed());
    const checkpoints = mazeCheckpoints(run);
    if (!checkpoints.length) continue;
    const k = r.pick(checkpoints);
    const puzzle = mazePuzzle(run, k, mazeTraits[slug].builds, COLS);
    if (puzzle) return { name: mazeShort[slug], run, k, puzzle };
  }
  return null;
}

export function MazeReview({ explainerKey, seed, onAnswer }: FamilyProps) {
  const built = useMemo(() => buildMaze(explainerKey, seed), [explainerKey, seed]);
  if (!built) return <Unbuildable />;
  const { run, k, puzzle } = built;
  const step = run.steps[k];
  const focus = new Set(step.focus);
  const marked = new Set(step.marks);
  const { start, goal } = run.final;
  const classOf = (i: number) => {
    const wall = run.flipAt[i] <= k ? run.initial[i] === 0 : run.initial[i] === 1;
    if (i === start) return "bg-emerald-600";
    if (i === goal) return "bg-rose-600";
    if (focus.has(i)) return "bg-brand";
    if (wall) return "bg-foreground/80";
    return marked.has(i) ? "bg-sky-400/45" : "bg-card";
  };
  return (
    <PuzzleFrame
      puzzle={puzzle}
      onAnswer={onAnswer}
      intro={<>{built.name} is partway through building this maze. Dark cells are walls; the brand-colored cells are being worked on now.</>}
    >
      <MiniGrid
        cols={COLS}
        count={ROWS * COLS}
        classOf={classOf}
        text={(i) => (i === start ? "S" : i === goal ? "G" : null)}
        marks={puzzle.marks ?? []}
        label={`Maze being built. ${marksText(puzzle.marks ?? [], COLS)}`}
      />
    </PuzzleFrame>
  );
}
