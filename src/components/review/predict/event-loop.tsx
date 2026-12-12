"use client";

import { useMemo } from "react";
import { toCode } from "@/lib/internals/event-loop/code";
import { simulate } from "@/lib/internals/event-loop/engine";
import { presets } from "@/lib/internals/event-loop/presets";
import { describeState, eventLoopCheckpoints, eventLoopPuzzle } from "@/lib/predict/event-loop";
import { type FamilyProps, KeyValues, PuzzleFrame, seeded, Unbuildable } from "./shared";

export function build(seed: number) {
  const r = seeded(seed);
  const options = presets
    .map((p) => ({ p, steps: simulate(p.program) }))
    .map((x) => ({ ...x, checkpoints: eventLoopCheckpoints(x.steps) }))
    .filter((x) => x.checkpoints.length > 0);
  if (!options.length) return null;
  const { p, steps, checkpoints } = r.pick(options);
  const k = r.pick(checkpoints);
  const puzzle = eventLoopPuzzle(steps, k);
  if (!puzzle) return null;
  return { preset: p.name, code: toCode(p.program).map((l) => l.text), state: describeState(steps[k]), puzzle };
}

export default function EventLoopReview({ seed, onAnswer }: FamilyProps) {
  const built = useMemo(() => build(seed), [seed]);
  if (!built) return <Unbuildable />;
  return (
    <PuzzleFrame puzzle={built.puzzle} onAnswer={onAnswer} intro={<>This program is running ({built.preset}). Here is where things stand.</>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 font-mono text-[12px] leading-5">{built.code.join("\n")}</pre>
        <KeyValues rows={built.state} />
      </div>
    </PuzzleFrame>
  );
}
