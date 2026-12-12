import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { jobPath, levelLabel, roleLabel } from "@/lib/jobs/pages";
import type { JobListItem } from "@/lib/jobs/queries";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { cn } from "@/lib/utils";

export const deadlineFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

function ago(days: number) {
  if (days <= 0) return "Today";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months}mo ago` : "1y+ ago";
}

/** A neutral initial in place of a logo: company names are data, not decoration. */
export function CompanyTile({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-10 shrink-0 place-items-center rounded-md border bg-secondary text-sm font-medium text-muted-foreground uppercase", className)}
    >
      {name.trim().slice(0, 1)}
    </span>
  );
}

/** Kept for the job page's header line; levels are plain text everywhere (design.md). */
export const levelTone: Record<string, string> = {
  intern: "text-foreground",
  entry: "text-foreground",
  mid: "text-foreground",
  senior: "text-foreground",
};

/**
 * "Asks for N+ yrs". It turns into a warning when an internship or entry-level role asks for 3+
 * years, which usually means the title undersells the bar.
 */
export function ExperienceChip({ years, level }: { years: number | null; level: string }) {
  if (years === null) return null;
  const mismatch = (level === "intern" || level === "entry") && years >= 3;
  return (
    <span
      className={mismatch ? "font-medium text-warning" : undefined}
      title={mismatch ? "Listed as early-career, but the description asks for this much experience" : "Experience the description asks for"}
    >
      {years === 0 ? "No experience needed" : `Asks for ${years}+ yrs`}
      {mismatch ? <span className="sr-only"> (more than the level suggests)</span> : null}
    </span>
  );
}

/** Metadata as one plain line, items separated by middle dots. */
function MetaLine({ items, className }: { items: React.ReactNode[]; className?: string }) {
  const shown = items.filter(Boolean);
  return (
    <p className={cn("min-w-0 text-label text-muted-foreground", className)}>
      {shown.map((item, i) => (
        <span key={i}>
          {i > 0 ? <span aria-hidden> · </span> : null}
          {item}
        </span>
      ))}
    </p>
  );
}

/** One listing. The row opens the job's page; Apply goes straight to the company's posting. */
export function JobRow({ job }: { job: JobListItem }) {
  const days = daysSince(job.postedAt);
  return (
    <li className="group relative flex gap-4 px-4 py-4 transition-colors hover:bg-muted/50 sm:px-5">
      <CompanyTile name={job.company} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 leading-snug font-medium wrap-anywhere">
            <Link
              href={jobPath(job)}
              prefetch
              className="outline-none after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4 focus-visible:underline"
            >
              {job.title}
              <span className="sr-only"> at {job.company}</span>
            </Link>
          </h2>
          <span className="shrink-0 text-label text-muted-foreground tabular-nums">
            {days <= 3 ? <span className="font-medium text-success">New · </span> : null}
            <time dateTime={job.postedAt}>{ago(days)}</time>
          </span>
        </div>
        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
          <span className="shrink-0 font-medium text-foreground">{job.company}</span>
          {job.location ? (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">{job.location}</span>
            </>
          ) : null}
        </p>
        <div className="mt-2 flex items-center gap-3">
          <MetaLine
            className="flex-1"
            items={[
              job.featured ? (
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  <Star className="size-3 fill-current" aria-hidden /> Featured
                </span>
              ) : null,
              job.remote ? <span className="font-medium text-foreground">Remote</span> : null,
              levelLabel[job.level],
              roleLabel[job.role],
              job.experienceYears !== null ? <ExperienceChip years={job.experienceYears} level={job.level} /> : null,
              job.salary,
              job.deadline ? <span className="font-medium text-warning">Apply by {deadlineFormat.format(new Date(job.deadline))}</span> : null,
            ]}
          />
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 hidden h-8 shrink-0 items-center gap-1 rounded-md border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:inline-flex"
          >
            Apply <ArrowUpRight className="size-3.5" aria-hidden />
            <span className="sr-only"> for {job.title} at {job.company} (opens the company&apos;s site)</span>
          </a>
        </div>
        {job.note ? <p className="mt-2 text-sm text-muted-foreground">{job.note}</p> : null}
      </div>
    </li>
  );
}

/** A list of job rows: hairlines between rows, no box around the list. */
export function JobList({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ul className={cn("divide-y border-y", className)}>{children}</ul>;
}

/** Same structure and line heights as JobRow, so rows don't resize when they load. */
export function JobListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ul className="divide-y border-y" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex gap-4 px-4 py-4 sm:px-5">
          <Skeleton className="size-10 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <SkeletonText as="span" className="block flex-1 leading-snug font-medium" width={`${70 - (i % 3) * 12}%`} />
              <SkeletonText as="span" className="block text-label" width="3rem" />
            </div>
            <SkeletonText className="mt-0.5 text-sm" width={`${45 - (i % 2) * 10}%`} />
            <div className="mt-2 flex items-center gap-3">
              <SkeletonText className="flex-1 text-label" width="55%" />
              <span className="hidden h-8 w-20 rounded-md border sm:block" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
