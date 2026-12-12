"use client";

import { useMemo } from "react";
import { simulate } from "@/lib/internals/kafka/engine";
import { kafkaPresets } from "@/lib/internals/kafka/presets";
import { describeKafka, kafkaCheckpoints, kafkaPuzzle } from "@/lib/predict/kafka";
import { type FamilyProps, KeyValues, PuzzleFrame, seeded, Unbuildable } from "./shared";

export function build(seed: number) {
  const r = seeded(seed);
  const options = kafkaPresets
    .map((p) => ({ p, steps: simulate(p.scenario) }))
    .map((x) => ({ ...x, checkpoints: kafkaCheckpoints(x.steps) }))
    .filter((x) => x.checkpoints.length > 0);
  if (!options.length) return null;
  const { p, steps, checkpoints } = r.pick(options);
  const k = r.pick(checkpoints);
  const puzzle = kafkaPuzzle(steps, k);
  if (!puzzle) return null;
  return { scenario: p.name, last: steps[k].message, state: describeKafka(steps[k]), puzzle };
}

export default function KafkaReview({ seed, onAnswer }: FamilyProps) {
  const built = useMemo(() => build(seed), [seed]);
  if (!built) return <Unbuildable />;
  return (
    <PuzzleFrame
      puzzle={built.puzzle}
      onAnswer={onAnswer}
      mono={false}
      intro={
        <>
          Kafka scenario &ldquo;{built.scenario}&rdquo;. Each partition lists offset:key. Last step: {built.last}
        </>
      }
    >
      <KeyValues rows={built.state} />
    </PuzzleFrame>
  );
}
