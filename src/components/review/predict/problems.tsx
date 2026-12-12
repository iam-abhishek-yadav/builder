"use client";

import { useMemo } from "react";
import { CodePanel } from "@/components/dsa/player";
import { StepView } from "@/components/dsa/views";
import { problemRegistries } from "@/lib/dsa/problems/registry";
import { problemCheckpoints, problemPuzzle, problemSuccessors } from "@/lib/predict/problems";
import { type FamilyProps, PuzzleFrame, seeded, Unbuildable } from "./shared";

export function build(explainerKey: string, seed: number) {
  const [, category, slug] = explainerKey.split("/");
  const problem = problemRegistries[category]?.[slug];
  if (!problem) return null;
  const r = seeded(seed);
  // Presets in a seeded order, so a retry tries another example.
  const examples = problem.presets.map((p) => ({ p, run: problem.solve(p.input) }));
  const next = problemSuccessors(examples.map((e) => e.run));
  const order = examples.map((e) => ({ ...e, w: r.rand() })).sort((a, b) => a.w - b.w);
  for (const { p, run } of order) {
    const checkpoints = problemCheckpoints(run, problem.code, next);
    if (!checkpoints.length) continue;
    const k = r.pick(checkpoints);
    const puzzle = problemPuzzle(run, k, problem.code, next);
    if (puzzle) return { name: problem.name, example: p.label, code: problem.code, run, k, puzzle };
  }
  return null;
}

export default function ProblemReview({ explainerKey, seed, onAnswer }: FamilyProps) {
  const built = useMemo(() => build(explainerKey, seed), [explainerKey, seed]);
  if (!built) return <Unbuildable />;
  const step = built.run.steps[built.k];
  return (
    <PuzzleFrame
      puzzle={built.puzzle}
      onAnswer={onAnswer}
      intro={
        <>
          {built.name}, on the example &ldquo;{built.example}&rdquo;. {step.note}
        </>
      }
    >
      <div className="space-y-3">
        <StepView view={step.view} tree={built.run.tree} compact />
        <CodePanel code={built.code} line={step.line} />
      </div>
    </PuzzleFrame>
  );
}
