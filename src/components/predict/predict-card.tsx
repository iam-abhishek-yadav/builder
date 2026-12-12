"use client";

import { useId, useState } from "react";
import { Check, Lightbulb, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PredictPuzzle } from "@/lib/predict/types";
import { cn } from "@/lib/utils";

/**
 * One prediction: pick an option, see whether it was right and what actually happens.
 * `onAnswer` fires once, with the result; `onContinue` (if given) shows a button to move on.
 */
export function PredictCard({
  puzzle,
  onAnswer,
  onContinue,
  continueLabel = "Continue",
  mono,
  className,
}: {
  puzzle: PredictPuzzle;
  onAnswer?: (correct: boolean) => void;
  onContinue?: () => void;
  continueLabel?: string;
  /** Options are code-like (arrays, log lines). */
  mono?: boolean;
  className?: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const headingId = useId();
  const answered = picked !== null;
  const correct = picked === puzzle.answer;

  return (
    <section aria-labelledby={headingId} className={cn("rounded-xl border border-brand/40 bg-brand/5 p-4", className)}>
      <p className="flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-brand uppercase">
        <Lightbulb className="size-3.5" aria-hidden /> Predict the next step
      </p>
      <h3 id={headingId} className="mt-1.5 font-medium text-pretty">
        <Inline text={puzzle.prompt} />
      </h3>
      <div className="mt-3 grid gap-2" role="group" aria-label="Choices">
        {puzzle.options.map((o) => {
          const isAnswer = o.value === puzzle.answer;
          const isPicked = o.value === picked;
          return (
            <button
              key={o.value}
              type="button"
              disabled={answered}
              aria-pressed={isPicked}
              onClick={() => {
                setPicked(o.value);
                onAnswer?.(o.value === puzzle.answer);
              }}
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2 text-left text-sm transition-colors",
                mono && "font-mono text-[13px]",
                !answered && "hover:border-foreground/40",
                answered && isAnswer && "border-emerald-600/50 bg-emerald-600/10",
                answered && isPicked && !isAnswer && "border-destructive/50 bg-destructive/10",
                answered && !isAnswer && !isPicked && "opacity-60",
              )}
            >
              <span className="min-w-0 break-words">{o.label}</span>
              {answered && isAnswer ? <Check className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-label="Right answer" /> : null}
              {answered && isPicked && !isAnswer ? <X className="size-4 shrink-0 text-destructive" aria-label="Your answer" /> : null}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {answered ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-pretty">
              <span className={cn("font-medium", correct ? "text-emerald-700 dark:text-emerald-400" : "text-destructive")}>
                {correct ? "Right. " : "Not quite. "}
              </span>
              {puzzle.explanation}
            </p>
            {onContinue ? (
              <Button size="sm" onClick={onContinue}>
                {continueLabel}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Prompt text where `backticked` parts are code. */
function Inline({ text }: { text: string }) {
  return text.split("`").map((part, i) =>
    i % 2 ? (
      <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">
        {part}
      </code>
    ) : (
      part
    ),
  );
}
