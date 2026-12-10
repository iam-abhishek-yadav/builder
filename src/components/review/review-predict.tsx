"use client";

import { useMemo } from "react";
import { PredictCard } from "@/components/predict/predict-card";
import { rng } from "@/lib/dsa/shared";
import { makeInput, recordSort, sortingNames, sortingSlugs, type SortingSlug, type SortStep } from "@/lib/dsa/sorting/engine";
import { toCode } from "@/lib/internals/event-loop/code";
import { simulate } from "@/lib/internals/event-loop/engine";
import { presets } from "@/lib/internals/event-loop/presets";
import { describeState, eventLoopCheckpoints, eventLoopPuzzle } from "@/lib/predict/event-loop";
import { sortingCheckpoints, sortingPuzzle } from "@/lib/predict/sorting";
import type { PredictPuzzle } from "@/lib/predict/types";
import { cn } from "@/lib/utils";

type Built =
  | { kind: "sorting"; name: string; step: SortStep; puzzle: PredictPuzzle }
  | { kind: "event-loop"; preset: string; code: string[]; state: { label: string; value: string }[]; puzzle: PredictPuzzle };

/** A puzzle from a visualizer's engine. The seed picks the array or example and the moment. */
function build(explainerKey: string, seed: number): Built | null {
  const rand = rng(seed);
  const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];
  if (explainerKey === "how-it-works/javascript-event-loop") {
    const options = presets
      .map((p) => ({ p, steps: simulate(p.program) }))
      .map((x) => ({ ...x, checkpoints: eventLoopCheckpoints(x.steps) }))
      .filter((x) => x.checkpoints.length > 0);
    if (!options.length) return null;
    const { p, steps, checkpoints } = pick(options);
    const k = pick(checkpoints);
    const puzzle = eventLoopPuzzle(steps, k);
    if (!puzzle) return null;
    return { kind: "event-loop", preset: p.name, code: toCode(p.program).map((l) => l.text), state: describeState(steps[k]), puzzle };
  }
  const slug = explainerKey.replace("dsa/sorting/", "") as SortingSlug;
  if (!sortingSlugs.includes(slug)) return null;
  for (let tries = 0; tries < 5; tries++) {
    const steps = recordSort(slug, makeInput("random", 8, Math.floor(rand() * 2 ** 31)));
    const checkpoints = sortingCheckpoints(steps);
    if (!checkpoints.length) continue;
    const k = pick(checkpoints);
    const puzzle = sortingPuzzle(steps, k);
    if (puzzle) return { kind: "sorting", name: sortingNames[slug], step: steps[k], puzzle };
  }
  return null;
}

export function ReviewPredict({
  explainerKey,
  seed,
  onAnswer,
  disabled,
}: {
  explainerKey: string;
  /** From the server, so the server and the browser build the same puzzle. */
  seed: number;
  onAnswer: (correct: boolean) => void;
  disabled?: boolean;
}) {
  const built = useMemo(() => build(explainerKey, seed), [explainerKey, seed]);
  if (built === null) return <p className="text-sm text-muted-foreground">This one couldn&apos;t be built. Skip it.</p>;

  return (
    <div className={cn("space-y-4", disabled && "pointer-events-none")}>
      {built.kind === "sorting" ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {built.name} is partway through sorting this array.{" "}
            <span className="text-amber-800 dark:text-amber-300">Amber</span> values are being compared
            {built.step.marker !== undefined ? <>, the <span className="text-sky-700 dark:text-sky-300">blue</span> one is the pivot, minimum or key</> : null}
            {built.step.sorted.length ? <>, and <span className="text-emerald-700 dark:text-emerald-400">green</span> ones are in their final place</> : null}.
          </p>
          <MiniArray step={built.step} />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 font-mono text-[12px] leading-5">{built.code.join("\n")}</pre>
          <dl className="space-y-1.5 text-sm">
            {built.state.map((s) => (
              <div key={s.label}>
                <dt className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">{s.label}</dt>
                <dd className="font-mono text-[13px]">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <PredictCard puzzle={built.puzzle} mono onAnswer={onAnswer} />
    </div>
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
