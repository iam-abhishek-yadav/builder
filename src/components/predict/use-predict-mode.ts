"use client";

import { useEffect, useState } from "react";
import { useSignedIn } from "@/components/auth/use-signed-in";
import type { Playback } from "@/components/dsa/player";
import { recordPrediction } from "@/lib/review/actions";

/**
 * Predict mode for a visualizer: playback stops at each checkpoint until the reader answers.
 * Signed-in readers' answers are saved, which adds the visualizer to their daily review.
 */
export function usePredictMode({
  pb,
  checkpoints,
  explainerKey,
  enabled,
}: {
  pb: Playback;
  checkpoints: number[];
  explainerKey: string;
  enabled: boolean;
}) {
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  const signedIn = useSignedIn(false);
  const pending = enabled && checkpoints.includes(pb.at) && !(pb.at in answers) ? pb.at : null;

  // Reaching an unanswered checkpoint while playing pauses there. Play stays stopped until answered.
  useEffect(() => {
    if (pending !== null && pb.running) pb.goTo(pending);
  }, [pending, pb]);

  const values = Object.values(answers);
  return {
    pending,
    signedIn,
    score: { right: values.filter(Boolean).length, answered: values.length, total: checkpoints.length },
    answer(correct: boolean) {
      if (pending === null) return;
      setAnswers((a) => ({ ...a, [pending]: correct }));
      if (signedIn) void recordPrediction(explainerKey, correct).catch(() => {});
    },
    reset() {
      setAnswers({});
    },
  };
}

export type PredictMode = ReturnType<typeof usePredictMode>;
