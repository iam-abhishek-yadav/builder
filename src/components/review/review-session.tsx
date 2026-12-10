"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, Check, ExternalLink, Flame, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { submitReview } from "@/lib/review/actions";
import type { ReviewAnswerInput, ReviewItem, ReviewResult, ReviewSession as Session } from "@/lib/review/types";
import { cn } from "@/lib/utils";
import { ReviewPredict } from "./review-predict";

type Done = { correct: boolean; picked: number | null; result: Extract<ReviewResult, { ok: true }> | null };

const dueFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });

/**
 * Works through today's cards one at a time. A missed card goes to the back of the queue once,
 * so it comes up again before the session ends (and sooner on later days).
 */
export function ReviewSession({ session, profileHref }: { session: Session; profileHref: string }) {
  const [queue, setQueue] = useState<ReviewItem[]>(session.items);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<Done | null>(null);
  const [answered, setAnswered] = useState(session.answeredToday);
  const [tally, setTally] = useState({ right: 0, total: 0 });
  const [retried, setRetried] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const streak = session.streak + (session.answeredToday === 0 && answered > 0 ? 1 : 0);
  const item = queue[index];
  const goalPct = Math.min(100, Math.round((answered / session.goal) * 100));

  function send(input: ReviewAnswerInput, picked: number | null, localCorrect?: boolean) {
    if (!item || done || pending) return;
    setError(null);
    // Predictions are known right away; show them before the save returns.
    if (localCorrect !== undefined) setDone({ correct: localCorrect, picked, result: null });
    startTransition(async () => {
      const res = await submitReview(item.key, input).catch(() => ({ ok: false as const, error: "Couldn't save that answer. Check your connection." }));
      if (!res.ok) {
        setError(res.error);
        if (localCorrect === undefined) return;
      }
      const correct = res.ok ? res.correct : localCorrect!;
      setDone({ correct, picked, result: res.ok ? res : null });
      if (res.ok) setAnswered((n) => n + 1);
      setTally((t) => ({ right: t.right + (correct ? 1 : 0), total: t.total + 1 }));
      if (!correct && !retried.has(item.key)) {
        setRetried((r) => new Set(r).add(item.key));
        setQueue((q) => [...q, { ...item, isNew: false }]);
      }
    });
  }

  function next() {
    setDone(null);
    setError(null);
    setIndex((i) => i + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-48 flex-1">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium">Today</span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {answered}/{session.goal}
            </span>
          </div>
          <div
            className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={Math.min(answered, session.goal)}
            aria-valuemin={0}
            aria-valuemax={session.goal}
            aria-label="Daily goal"
          >
            <div className={cn("h-full rounded-full transition-[width]", goalPct >= 100 ? "bg-emerald-500" : "bg-brand")} style={{ width: `${goalPct}%` }} />
          </div>
        </div>
        <p className="inline-flex items-center gap-1.5 text-sm" title="Only you can see your streak">
          <Flame className={cn("size-4", streak > 0 ? "text-orange-500" : "text-muted-foreground")} aria-hidden />
          <span className="font-medium tabular-nums">{streak}</span>
          <span className="text-muted-foreground">{streak === 1 ? "day streak" : "day streak"} · private</span>
        </p>
      </div>

      {item ? (
        <article className="rounded-xl border p-5 sm:p-6" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
              {item.label} · {item.skill}
              {item.isNew ? <span className="ml-2 rounded bg-brand/15 px-1.5 py-0.5 text-brand">new</span> : null}
            </p>
            <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {index + 1} of {queue.length}
            </p>
          </div>

          {item.type === "predict" ? (
            <div className="mt-4">
              <ReviewPredict
                key={`${item.key}:${index}`}
                explainerKey={item.explainerKey!}
                // A retried card gets a different puzzle.
                seed={(item.seed ?? 1) + index}
                disabled={pending} onAnswer={(c) => send({ correct: c }, null, c)} />
            </div>
          ) : (
            <>
              <h2 className="mt-2 text-lg font-medium whitespace-pre-line text-pretty">{item.prompt}</h2>
              <div className="mt-4 grid gap-2" role="group" aria-label="Choices">
                {item.choices.map((c, i) => {
                  const answer = done?.result?.answerIndex ?? (done?.result?.answer !== undefined ? item.choices.indexOf(done.result.answer) : -1);
                  const isAnswer = done ? i === answer : false;
                  const isPicked = done?.picked === i;
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={Boolean(done) || pending}
                      onClick={() => send(item.type === "pattern" ? { choiceText: c } : { choice: i }, i)}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                        !done && "hover:border-foreground/40 disabled:cursor-wait",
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
              {done ? (
                <p className="mt-4 text-sm text-pretty">
                  <span className={cn("font-medium", done.correct ? "text-emerald-700 dark:text-emerald-400" : "text-destructive")}>
                    {done.correct ? "Right. " : "Not quite. "}
                  </span>
                  {done.result?.explanation || (item.type === "pattern" && done.result?.answer ? `This is a ${done.result.answer} problem.` : null)}
                </p>
              ) : null}
            </>
          )}

          {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}

          {done ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <p className="text-xs text-muted-foreground">
                {done.result
                  ? done.correct
                    ? `Comes back ${whenText(done.result.dueAt)}.`
                    : "Comes back later in this session, and again tomorrow."
                  : null}
              </p>
              <div className="flex items-center gap-3">
                {item.source ? (
                  <a
                    href={item.source.href}
                    {...(item.source.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                  >
                    {item.source.external ? item.source.title : `Revisit: ${item.source.title}`}
                    {item.source.external ? <ExternalLink className="size-3.5" aria-hidden /> : null}
                  </a>
                ) : null}
                <Button onClick={next} disabled={pending} autoFocus>
                  {index + 1 < queue.length ? "Next" : "Finish"} <ArrowRight />
                </Button>
              </div>
            </div>
          ) : null}
        </article>
      ) : (
        <Finished session={session} tally={tally} answered={answered} streak={streak} profileHref={profileHref} />
      )}
    </div>
  );
}

function whenText(iso: string) {
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (days <= 1) return "tomorrow";
  if (days < 14) return `in ${days} days`;
  return `in about ${Math.round(days / 7)} weeks`;
}

function Finished({
  session,
  tally,
  answered,
  streak,
  profileHref,
}: {
  session: Session;
  tally: { right: number; total: number };
  answered: number;
  streak: number;
  profileHref: string;
}) {
  if (session.emptyPool) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center">
        <p className="text-lg font-medium">Nothing to review yet</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-pretty text-muted-foreground">
          Your daily review is built from what you read and solve. Answer the questions under an article, tick problems you&apos;ve
          solved on a DSA sheet, or try predict mode in a visualizer. They&apos;ll show up here.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/learn/design-a-url-shortener" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Read: Design a URL shortener
          </Link>
          <Link href="/practice" className={buttonVariants({ variant: "outline", size: "sm" })}>
            DSA sheets
          </Link>
          <Link href="/learn/dsa/sorting/bubble-sort" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Predict mode
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border p-8 text-center">
      <p className="text-lg font-medium">{tally.total ? "Done for now" : answered >= session.goal ? "Today’s review is done" : "All caught up"}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-pretty text-muted-foreground">
        {tally.total ? `${tally.right} of ${tally.total} right this round. ` : ""}
        {streak > 0 ? `${streak}-day streak. ` : ""}
        {session.nextDueAt && !session.dueLater ? `Next card is due ${dueFormat.format(new Date(session.nextDueAt))}.` : null}
        {session.dueLater ? `${session.dueLater} more ${session.dueLater === 1 ? "card is" : "cards are"} due. Reload for another round.` : null}
        {!session.nextDueAt && !session.dueLater ? "Read or solve something new to add cards." : null}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link href={`${profileHref}#mastery`} className={buttonVariants({ size: "sm" })}>
          See your mastery
        </Link>
        <Link href="/learn" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Learn something new
        </Link>
      </div>
    </div>
  );
}
