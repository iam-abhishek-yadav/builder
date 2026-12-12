"use client";

import { useMemo } from "react";
import { makeSearchInput, recordSearch, searchingNames, searchingSlugs, searchModes, type SearchingSlug, type SearchMode, type SearchStep } from "@/lib/dsa/searching/engine";
import { searchCheckpoints, searchPuzzle } from "@/lib/predict/searching";
import { cn } from "@/lib/utils";
import { type FamilyProps, PuzzleFrame, seeded, Unbuildable } from "./shared";

export function build(explainerKey: string, seed: number) {
  const slug = explainerKey.replace("dsa/searching/", "") as SearchingSlug;
  if (!searchingSlugs.includes(slug)) return null;
  const binary = slug !== "linear-search";
  const r = seeded(seed);
  for (let tries = 0; tries < 5; tries++) {
    const input = makeSearchInput(binary ? 12 : 8, r.seed());
    const array = binary ? [...input.values].sort((x, y) => x - y) : input.values;
    const mode: SearchMode = binary ? r.pick(searchModes).value : "exact";
    const steps = recordSearch(slug, array, input.target, mode);
    const checkpoints = searchCheckpoints(steps, binary);
    if (!checkpoints.length) continue;
    const k = r.pick(checkpoints);
    const puzzle = searchPuzzle(steps, k, array, input.target, mode, binary);
    if (puzzle) return { name: searchingNames[slug], array, step: steps[k], puzzle };
  }
  return null;
}

export default function SearchingReview({ explainerKey, seed, onAnswer }: FamilyProps) {
  const built = useMemo(() => build(explainerKey, seed), [explainerKey, seed]);
  if (!built) return <Unbuildable />;
  return (
    <PuzzleFrame
      puzzle={built.puzzle}
      onAnswer={onAnswer}
      intro={
        <>
          {built.name} is partway through. Faded values are ruled out; <span className="text-amber-800 dark:text-amber-300">amber</span> is the one being looked at.
        </>
      }
    >
      <MiniSearch array={built.array} step={built.step} />
    </PuzzleFrame>
  );
}

function MiniSearch({ array, step }: { array: number[]; step: SearchStep }) {
  const inRange = (i: number) => !step.range || (i >= step.range[0] && i <= step.range[1]);
  const at = (i: number) => step.pointers.filter((p) => p.index === i).map((p) => p.label);
  return (
    <ol className="flex flex-wrap gap-1.5 font-mono text-sm" aria-label={`Array: ${array.join(", ")}`}>
      {array.map((v, i) => {
        const labels = at(i);
        const hot = step.probe === i || labels.includes("mid");
        return (
          <li key={i} className={cn("flex min-w-9 flex-col items-center rounded-md border px-1.5 py-1 tabular-nums", hot && "border-amber-500 bg-amber-500/15", !inRange(i) && "opacity-35")}>
            <span>{v}</span>
            <span className="text-[10px] text-muted-foreground">{i}</span>
            <span className="min-h-3 text-[10px] font-semibold leading-3">{labels.join(" ")}</span>
          </li>
        );
      })}
    </ol>
  );
}
