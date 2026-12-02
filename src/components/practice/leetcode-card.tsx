import { ArrowUpRight } from "lucide-react";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { leetcodeProfileUrl, type Difficulty, type LeetCodeStats } from "@/lib/leetcode/stats";
import { cn } from "@/lib/utils";

const number = new Intl.NumberFormat("en-US");

const difficulties: { key: Difficulty; label: string; text: string; bar: string }[] = [
  { key: "easy", label: "Easy", text: "text-emerald-700 dark:text-emerald-400", bar: "bg-emerald-600" },
  { key: "medium", label: "Medium", text: "text-amber-800 dark:text-amber-400", bar: "bg-amber-500" },
  { key: "hard", label: "Hard", text: "text-rose-700 dark:text-rose-400", bar: "bg-rose-600" },
];

/**
 * Public LeetCode stats, LeetCode-style: solved / total, then per difficulty.
 * `wide` puts the extras beside the counts (full-width pages); the default stacks (sidebars).
 */
export function LeetCodeCard({ stats, wide = false }: { stats: LeetCodeStats; wide?: boolean }) {
  const extras = [
    stats.ranking ? { label: "Global rank", value: `#${number.format(stats.ranking)}` } : null,
    stats.contest
      ? {
          label: "Contest rating",
          value: number.format(stats.contest.rating),
          note: stats.contest.topPercentage != null ? `Top ${stats.contest.topPercentage}%` : `${stats.contest.attended} contests`,
        }
      : null,
    stats.calendar ? { label: "Max streak", value: `${stats.calendar.maxStreak}`, note: stats.calendar.maxStreak === 1 ? "day" : "days" } : null,
    stats.calendar ? { label: "Active days", value: number.format(stats.calendar.activeDays), note: "past year" } : null,
  ].filter((x) => x !== null);

  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate font-mono text-sm text-muted-foreground">@{stats.username}</p>
        <a
          href={leetcodeProfileUrl(stats.username)}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex shrink-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          View on LeetCode <ArrowUpRight className="size-3.5" />
        </a>
      </div>

      <div className={cn("mt-4 grid gap-6", wide && extras.length > 0 && "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10")}>
        <div>
          <p className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold tabular-nums">{number.format(stats.solved.all)}</span>
            <span className="font-mono text-sm text-muted-foreground tabular-nums">/ {number.format(stats.total.all)} solved</span>
          </p>
          <ul className="mt-4 space-y-3">
            {difficulties.map((d) => {
              const solved = stats.solved[d.key];
              const total = stats.total[d.key];
              const percent = total ? Math.min(100, (solved / total) * 100) : 0;
              return (
                <li key={d.key}>
                  <div className="flex items-center justify-between text-sm">
                    <span className={cn("font-medium", d.text)}>{d.label}</span>
                    <span className="font-mono text-xs tabular-nums">
                      {number.format(solved)}
                      <span className="text-muted-foreground"> / {number.format(total)}</span>
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-valuenow={Math.round(percent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${d.label} problems solved`}
                  >
                    <div className={cn("h-full rounded-full", d.bar)} style={{ width: `${percent}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {extras.length ? (
          <dl className="grid grid-cols-2 content-start gap-px overflow-hidden rounded-lg border bg-border">
            {extras.map((x) => (
              <div key={x.label} className="bg-card px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">{x.label}</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">
                  {x.value}
                  {"note" in x && x.note ? <span className="ml-1 text-xs font-normal text-muted-foreground">{x.note}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </div>
  );
}

/** Mirrors LeetCodeCard (header, total, three difficulty bars, stats grid). */
export function LeetCodeCardSkeleton({ wide = false }: { wide?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-5" aria-hidden>
      <div className="flex items-center justify-between gap-3">
        <SkeletonText className="font-mono text-sm" width="7rem" />
        <SkeletonText className="text-sm" width="7.5rem" />
      </div>
      <div className={cn("mt-4 grid gap-6", wide && "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10")}>
        <div>
          <SkeletonText className="text-3xl font-semibold" width="9rem" />
          <div className="mt-4 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i}>
                <div className="flex items-center justify-between text-sm">
                  <SkeletonText as="span" className="block" width="3.5rem" />
                  <SkeletonText as="span" className="block text-xs" width="4rem" />
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-muted" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 content-start gap-px overflow-hidden rounded-lg border bg-border">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-card px-3 py-2.5">
              <SkeletonText className="font-mono text-[10px]" width="4rem" />
              <SkeletonText className="mt-0.5 font-semibold" width="3rem" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LeetCodeUnavailable({ username }: { username: string }) {
  return (
    <div className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
      Couldn&apos;t load LeetCode stats right now.{" "}
      <a href={leetcodeProfileUrl(username)} target="_blank" rel="noopener noreferrer nofollow" className="text-foreground underline underline-offset-4">
        View @{username} on LeetCode
      </a>
    </div>
  );
}
