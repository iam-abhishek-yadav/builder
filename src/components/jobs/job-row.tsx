import Link from "next/link";
import { ArrowUpRight, MapPin, Star } from "lucide-react";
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

/** A stable hue per company, so each logo tile gets its own color. */
function hue(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export function CompanyTile({ name, className }: { name: string; className?: string }) {
  const h = hue(name);
  return (
    <span
      aria-hidden
      className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-base font-semibold uppercase", className)}
      style={{ backgroundColor: `oklch(0.75 0.12 ${h} / 0.16)`, color: `oklch(0.55 0.15 ${h})` }}
    >
      {name.trim().slice(0, 1)}
    </span>
  );
}

export const levelTone: Record<string, string> = {
  intern: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  entry: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  mid: "bg-muted text-foreground/80",
  senior: "bg-muted text-foreground/80",
};

/**
 * An "Asks for N+ yrs" chip. It turns amber when an internship or entry-level role asks for 3+
 * years, which usually means the title undersells the bar.
 */
export function ExperienceChip({ years, level }: { years: number | null; level: string }) {
  if (years === null) return null;
  const mismatch = (level === "intern" || level === "entry") && years >= 3;
  return (
    <span
      className={cn(
        "rounded-md px-2 py-0.5",
        mismatch ? "bg-amber-500/15 font-medium text-amber-800 dark:text-amber-400" : "border text-muted-foreground",
      )}
      title={mismatch ? "Listed as early-career, but the description asks for this much experience" : "Experience the description asks for"}
    >
      {years === 0 ? "No experience needed" : `Asks for ${years}+ yrs`}
    </span>
  );
}

/** One listing. The row opens the job's page; Apply goes straight to the company's posting. */
export function JobRow({ job }: { job: JobListItem }) {
  const days = daysSince(job.postedAt);
  return (
    <li
      className={cn(
        "group relative flex gap-4 px-4 py-4 transition-colors hover:bg-muted/50 sm:px-5",
        job.featured && "bg-brand/[0.04]",
      )}
    >
      <CompanyTile name={job.company} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-medium leading-snug text-pretty">
            <Link
              href={jobPath(job)}
              prefetch
              className="outline-none after:absolute after:inset-0 group-hover:text-brand focus-visible:underline"
            >
              {job.title}
              <span className="sr-only"> at {job.company}</span>
            </Link>
          </h2>
          <span className="flex shrink-0 items-center gap-2 pt-0.5 text-xs text-muted-foreground">
            {days <= 3 ? (
              <span className="rounded-full bg-emerald-600/10 px-1.5 py-px font-medium text-emerald-700 dark:text-emerald-400">New</span>
            ) : null}
            <time dateTime={job.postedAt}>{ago(days)}</time>
          </span>
        </div>
        <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
          <span className="shrink-0 font-medium text-foreground/90">{job.company}</span>
          {job.location ? (
            <>
              <span aria-hidden>·</span>
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{job.location}</span>
            </>
          ) : null}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          {job.featured ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-brand/10 px-2 py-0.5 font-medium text-brand">
              <Star className="size-3 fill-current" aria-hidden /> Featured
            </span>
          ) : null}
          {job.remote ? (
            <span className="rounded-md bg-emerald-600/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">Remote</span>
          ) : null}
          <span className={cn("rounded-md px-2 py-0.5 font-medium", levelTone[job.level])}>{levelLabel[job.level]}</span>
          <span className="rounded-md border px-2 py-0.5 text-muted-foreground">{roleLabel[job.role]}</span>
          <ExperienceChip years={job.experienceYears} level={job.level} />
          {job.salary ? <span className="rounded-md border px-2 py-0.5 text-muted-foreground">{job.salary}</span> : null}
          {job.deadline ? (
            <span className="rounded-md bg-amber-500/10 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-400">
              Apply by {deadlineFormat.format(new Date(job.deadline))}
            </span>
          ) : null}
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 ml-auto hidden items-center gap-1 rounded-md border px-2.5 py-1 font-medium transition-colors hover:border-foreground hover:bg-foreground hover:text-background focus-visible:border-foreground sm:inline-flex"
          >
            Apply <ArrowUpRight className="size-3.5" aria-hidden />
            <span className="sr-only"> for {job.title} at {job.company} (opens the company&apos;s site)</span>
          </a>
        </div>
        {job.note ? <p className="mt-2 text-sm text-pretty text-muted-foreground">{job.note}</p> : null}
      </div>
    </li>
  );
}

/** Same structure and line heights as JobRow, so rows don't resize when they load. */
export function JobListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex gap-4 px-4 py-4 sm:px-5">
          <Skeleton className="size-11 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <SkeletonText as="span" className="block flex-1 leading-snug font-medium" width={`${70 - (i % 3) * 12}%`} />
              <SkeletonText as="span" className="block pt-0.5 text-xs" width="3rem" />
            </div>
            <SkeletonText className="mt-1 text-sm" width={`${45 - (i % 2) * 10}%`} />
            <div className="mt-2.5 flex items-center gap-1.5 text-xs">
              <span className="rounded-md bg-muted px-2 py-0.5">
                <span className="invisible">Senior &amp; lead</span>
              </span>
              <span className="rounded-md border px-2 py-0.5">
                <span className="invisible">Software</span>
              </span>
              <span className="ml-auto hidden rounded-md border px-2.5 py-1 sm:inline-flex">
                <span className="invisible">Apply ↗</span>
              </span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
