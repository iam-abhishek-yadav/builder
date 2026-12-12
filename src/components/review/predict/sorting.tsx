"use client";

import { useMemo } from "react";
import { makeInput, recordSort, sortingNames, sortingSlugs, type SortingSlug, type SortStep } from "@/lib/dsa/sorting/engine";
import { sortingCheckpoints, sortingPuzzle } from "@/lib/predict/sorting";
import { cn } from "@/lib/utils";
import { type FamilyProps, PuzzleFrame, seeded, Unbuildable } from "./shared";

export function build(explainerKey: string, seed: number) {
  const slug = explainerKey.replace("dsa/sorting/", "") as SortingSlug;
  if (!sortingSlugs.includes(slug)) return null;
  const r = seeded(seed);
  for (let tries = 0; tries < 5; tries++) {
    const steps = recordSort(slug, makeInput("random", 8, r.seed()));
    const checkpoints = sortingCheckpoints(steps);
    if (!checkpoints.length) continue;
    const k = r.pick(checkpoints);
    const puzzle = sortingPuzzle(steps, k);
    if (puzzle) return { name: sortingNames[slug], step: steps[k], puzzle };
  }
  return null;
}

export default function SortingReview({ explainerKey, seed, onAnswer }: FamilyProps) {
  const built = useMemo(() => build(explainerKey, seed), [explainerKey, seed]);
  if (!built) return <Unbuildable />;
  const { step } = built;
  return (
    <PuzzleFrame
      puzzle={built.puzzle}
      onAnswer={onAnswer}
      intro={
        <>
          {built.name} is partway through sorting this array. <span className="text-amber-800 dark:text-amber-300">Amber</span> values are being compared
          {step.marker !== undefined ? <>, the <span className="text-sky-700 dark:text-sky-300">blue</span> one is the pivot, minimum or key</> : null}
          {step.sorted.length ? <>, and <span className="text-emerald-700 dark:text-emerald-400">green</span> ones are in their final place</> : null}.
        </>
      }
    >
      <MiniArray step={step} />
    </PuzzleFrame>
  );
}

function MiniArray({ step }: { step: SortStep }) {
  const sorted = new Set(step.sorted);
  return (
    <ol className="flex flex-wrap gap-1.5 font-mono text-sm" aria-label={`Array: ${step.array.join(", ")}`}>
      {step.array.map((v, i) => (
        <li
          key={i}
          className={cn(
            "flex min-w-10 flex-col items-center rounded-md border px-2 py-1 tabular-nums",
            step.compare?.includes(i) && "border-amber-500 bg-amber-500/15",
            step.marker === i && !step.compare?.includes(i) && "border-sky-500 bg-sky-500/15",
            sorted.has(i) && !step.compare?.includes(i) && step.marker !== i && "border-emerald-500/60 bg-emerald-500/10",
          )}
        >
          <span>{v}</span>
          <span className="text-[10px] text-muted-foreground">{i}</span>
        </li>
      ))}
    </ol>
  );
}
