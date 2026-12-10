"use client";

import Link from "next/link";
import { Lightbulb } from "lucide-react";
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
        on ? "border-brand bg-brand text-brand-foreground" : "hover:border-foreground/40",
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
