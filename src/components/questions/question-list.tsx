"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { checkAnswer, type CheckResult } from "@/lib/questions/actions";
import type { PublicQuestion } from "@/lib/questions/queries";
import { kindLabel } from "@/lib/questions/targets";
import { cn } from "@/lib/utils";

/** "Check yourself" questions under an article or explainer. Answers are checked on the server. */
export function QuestionList({ questions }: { questions: PublicQuestion[] }) {
  const [results, setResults] = useState<Record<string, { choice: number; result: Extract<CheckResult, { ok: true }> }>>({});
  const answered = Object.values(results);
  const right = answered.filter((r) => r.result.correct).length;
  const last = answered.at(-1)?.result;

  return (
    <div className="space-y-4">
      <ol className="space-y-4">
        {questions.map((q, n) => (
          <QuestionItem
            key={q.id}
            n={n + 1}
            question={q}
            done={results[q.id]}
            onDone={(choice, result) => setResults((r) => ({ ...r, [q.id]: { choice, result } }))}
          />
        ))}
      </ol>
      {answered.length ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="font-medium text-foreground tabular-nums">
            {right}/{answered.length}
          </span>{" "}
          right.{" "}
          {last?.signedIn ? (
            <>
              These come back in your{" "}
              <Link href="/review" className="underline underline-offset-4 hover:text-foreground">
                daily review
              </Link>
              , sooner for the ones you missed.
            </>
          ) : (
            <>
              <Link href="/sign-in" className="underline underline-offset-4 hover:text-foreground">
                Sign in
              </Link>{" "}
              to get these back in a daily review, so they stick.
            </>
          )}
        </p>
      ) : null}
    </div>
  );
}

function QuestionItem({
  n,
  question,
  done,
  onDone,
}: {
  n: number;
  question: PublicQuestion;
  done?: { choice: number; result: Extract<CheckResult, { ok: true }> };
  onDone: (choice: number, result: Extract<CheckResult, { ok: true }>) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [picked, setPicked] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const headingId = `q-${question.id}`;

  function pick(i: number) {
    if (done || pending) return;
    setPicked(i);
    setError(null);
    startTransition(async () => {
      const res = await checkAnswer(question.id, i).catch(() => ({ ok: false as const, error: "Couldn't check that. Try again." }));
      if (res.ok) onDone(i, res);
      else {
        setError(res.error);
        setPicked(null);
      }
    });
  }

  return (
    <li aria-labelledby={headingId} className="rounded-xl border p-4 sm:p-5">
      <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
        {n} · {kindLabel[question.kind]}
      </p>
      <h3 id={headingId} className="mt-1.5 font-medium whitespace-pre-line text-pretty">
        {question.prompt}
      </h3>
      <div className="mt-3 grid gap-2" role="group" aria-label={`Choices for question ${n}`}>
        {question.choices.map((c, i) => {
          const isAnswer = done?.result.answerIndex === i;
          const isPicked = (done?.choice ?? picked) === i;
          return (
            <button
              key={i}
              type="button"
              disabled={Boolean(done) || pending}
              aria-pressed={isPicked}
              onClick={() => pick(i)}
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                !done && "hover:border-foreground/40 disabled:cursor-wait",
                !done && isPicked && "border-foreground/40 bg-muted",
                done && isAnswer && "border-emerald-600/50 bg-emerald-600/10",
                done && isPicked && !isAnswer && "border-destructive/50 bg-destructive/10",
                done && !isAnswer && !isPicked && "opacity-60",
              )}
            >
              <span className="min-w-0 text-pretty">{c}</span>
              {done && isAnswer ? <Check className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-label="Right answer" /> : null}
              {done && isPicked && !isAnswer ? <X className="size-4 shrink-0 text-destructive" aria-label="Your answer" /> : null}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
        {done ? (
          <p className="mt-3 text-sm text-pretty">
            <span className={cn("font-medium", done.result.correct ? "text-emerald-700 dark:text-emerald-400" : "text-destructive")}>
              {done.result.correct ? "Right. " : "Not quite. "}
            </span>
            {done.result.explanation}
          </p>
        ) : null}
      </div>
    </li>
  );
}
