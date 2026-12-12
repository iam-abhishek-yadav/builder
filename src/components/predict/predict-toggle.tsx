"use client";

import Link from "next/link";
import { Lightbulb } from "lucide-react";
import type { PredictPuzzle } from "@/lib/predict/types";
import { PredictCard } from "./predict-card";
import type { PredictMode } from "./use-predict-mode";
import { cn } from "@/lib/utils";

/** The "Predict mode" switch for a visualizer's toolbar. */
export function PredictToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      title="Pause at key moments and guess what happens next"
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors",
        on ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40",
      )}
    >
      <Lightbulb className="size-3.5" aria-hidden /> Predict mode
    </button>
  );
}

/** Score line under a visualizer in predict mode. */
export function PredictScore({ mode, emptyText }: { mode: PredictMode; emptyText: string }) {
  const { right, answered, total } = mode.score;
  if (total === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-medium text-foreground tabular-nums">
        {right}/{answered}
      </span>{" "}
      right · {total - answered} {total - answered === 1 ? "question" : "questions"} left in this run.{" "}
      {mode.signedIn ? (
        <>
          Your predictions feed your{" "}
          <Link href="/review" className="underline underline-offset-4 hover:text-foreground">
            daily review
          </Link>
          .
        </>
      ) : (
        "Sign in to get these back in a daily review."
      )}
    </p>
  );
}

/**
 * Everything predict mode adds under a visualizer's controls: the open question (if playback
 * is paused at one) and the score line.
 */
export function PredictPanel({
  mode,
  puzzle,
  onContinue,
  emptyText,
  idleText,
  mono,
}: {
  mode: PredictMode;
  puzzle: PredictPuzzle | null;
  onContinue: () => void;
  emptyText: string;
  /** Shown before the first question, e.g. "Press Play…". */
  idleText?: string;
  mono?: boolean;
}) {
  return (
    <div className="mt-4 space-y-3 border-t pt-4">
      {puzzle ? (
        <PredictCard key={mode.pending} puzzle={puzzle} mono={mono} onAnswer={mode.answer} onContinue={onContinue} continueLabel="Keep playing" />
      ) : null}
      <PredictScore mode={mode} emptyText={emptyText} />
      {!puzzle && mode.score.total > 0 && mode.score.answered === 0 && idleText ? <p className="text-sm text-muted-foreground">{idleText}</p> : null}
    </div>
  );
}
