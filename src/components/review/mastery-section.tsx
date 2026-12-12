import Link from "next/link";
import { Flame, Gauge, Lock } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Mastery } from "@/lib/review/queries";
import { ShareReadinessButton } from "./share-readiness";
import { cn } from "@/lib/utils";

const TOP_SKILLS = 8;

/**
 * Topic mastery and track readiness, from the daily review. The owner always sees it (with
 * their private streak); visitors see it only when the builder opted in.
 */
export function MasterySection({
  mastery,
  isOwner,
  isPublic,
  streak,
}: {
  mastery: Mastery;
  isOwner: boolean;
  isPublic: boolean;
  /** Owner only. */
  streak?: number;
}) {
  const hasData = mastery.skills.length > 0;
  if (!hasData && !isOwner) return null;

  return (
    <section aria-labelledby="mastery" className="scroll-mt-24">
      <h2 id="mastery" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Gauge className="size-4 text-muted-foreground" />
        Mastery
      </h2>
      {isOwner ? (
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {!isPublic ? (
            <span className="inline-flex items-center gap-1">
              <Lock className="size-3" aria-hidden /> Only you can see this.{" "}
              <Link href="/settings/profile#visibility" className="underline underline-offset-4 hover:text-foreground">
                Show it on your profile
              </Link>
            </span>
          ) : null}
          {streak !== undefined ? (
            <span className="inline-flex items-center gap-1" title="Your streak is never shown to anyone else">
              <Flame className={cn("size-3", streak > 0 ? "text-orange-500" : "")} aria-hidden /> {streak}-day review streak (private)
            </span>
          ) : null}
        </p>
      ) : null}

      {hasData ? (
        <>
          {mastery.tracks.length ? (
            <ul className="mt-4 space-y-3">
              {mastery.tracks.map((t) => (
                <li key={t.slug} className="rounded-xl border p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{t.name} ready</span>
                    <span className="font-mono text-lg font-semibold tabular-nums">{t.percent}%</span>
                  </div>
                  <Bar percent={t.percent} label={`${t.name} readiness`} className="mt-2 h-2" />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {t.practised}/{t.skills} skills practised
                    </p>
                    {isOwner && t.practised > 0 ? <ShareReadinessButton track={t.slug} goal={t.goal} percent={t.percent} /> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          <ul className="mt-4 space-y-2.5">
            {mastery.skills.slice(0, TOP_SKILLS).map((s) => (
              <li key={s.skill}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span>{s.skill}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">{s.percent}%</span>
                </div>
                <Bar percent={s.percent} label={`${s.skill} mastery`} className="mt-1 h-1.5" />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            From {mastery.answers} {mastery.answers === 1 ? "answer" : "answers"} in daily review. Scores rise as answers stick over days.
          </p>
          {isOwner ? (
            <Link href="/review" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}>
              Today&apos;s review
            </Link>
          ) : null}
        </>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed p-6 text-center text-sm">
          <p className="text-muted-foreground">
            Answer questions in your daily review and you&apos;ll see scores like “Two pointers 72%” and how ready you are for interviews.
          </p>
          <Link href="/review" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}>
            Start your daily review
          </Link>
        </div>
      )}
    </section>
  );
}

function Bar({ percent, label, className }: { percent: number; label: string; className?: string }) {
  return (
    <div
      className={cn("overflow-hidden rounded-full bg-muted", className)}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
    </div>
  );
}
