import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowUpRight, BadgeCheck, CalendarDays, CircleSlash, MapPin, Star } from "lucide-react";
import { JobDescription } from "@/components/jobs/job-description";
import { CompanyTile, ExperienceChip, JobListSkeleton, JobRow, levelTone } from "@/components/jobs/job-row";
import { JsonLd } from "@/components/seo/json-ld";
import { TrackView } from "@/components/track-view";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { plainExcerpt } from "@/lib/jobs/description";
import {
  companyPath,
  jobIdFromSlug,
  jobPath,
  jobPlace,
  landingPath,
  levelFacetKey,
  levelLabel,
  roleLabel,
} from "@/lib/jobs/pages";
import { getJob, getJobs, JOB_MAX_AGE_DAYS, type JobDetail } from "@/lib/jobs/queries";
import { jobPostingSchema } from "@/lib/jobs/schema";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbs } from "@/lib/seo/schema";
import { cn } from "@/lib/utils";

async function load(slug: string) {
  const id = jobIdFromSlug(slug);
  return id ? getJob(id) : null;
}

/** "in Bengaluru", "Remote", or the location as the company wrote it. */
function placeText(job: JobDetail) {
  if (job.location) return job.location;
  return job.remote ? "Remote" : "India";
}

export async function generateMetadata({ params }: PageProps<"/jobs/[slug]">): Promise<Metadata> {
  const job = await load((await params).slug);
  if (!job) return notFoundMetadata("Job not found");
  const where = jobPlace(job).label;
  const intro = `${job.company} is hiring: ${job.title} (${where}, ${levelLabel[job.level]}).`;
  const meta = pageMetadata({
    title: [`${job.title} at ${job.company}, ${where}`, `${job.title} at ${job.company}`, job.title],
    socialTitle: `${job.title} at ${job.company}`,
    description: job.description ? `${intro} ${plainExcerpt(job.description, 200)}` : `${intro} See the role and apply on ${job.company}'s site.`,
    path: jobPath(job),
  });
  // Closed jobs and ones without a description stay reachable but out of search results.
  return job.listed && job.description ? meta : { ...meta, robots: { index: false, follow: true } };
}

export default function JobPage({ params }: PageProps<"/jobs/[slug]">) {
  return (
    <Suspense fallback={<JobSkeleton />}>
      <JobView params={params} />
    </Suspense>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

async function JobView({ params }: { params: PageProps<"/jobs/[slug]">["params"] }) {
  const { slug } = await params;
  // Everything here comes from cached data, so <Link prefetch> on the board loads it before the click.
  const job = await load(slug);
  if (!job) notFound();
  const path = jobPath(job);
  if (`/jobs/${slug}` !== path) permanentRedirect(path);

  const posting = jobPostingSchema(job);
  const place = jobPlace(job);

  return (
    <article className="mx-auto w-full max-w-3xl space-y-8 px-4 py-12 sm:px-6">
      <TrackView kind="job_opened" path={path} />
      <JsonLd
        data={[
          breadcrumbs([
            ["Jobs", "/jobs"],
            [job.company, companyPath(job.company)],
            [job.title, path],
          ]),
          ...(posting ? [posting] : []),
        ]}
      />

      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/jobs" className="hover:text-foreground">
          Jobs
        </Link>
        <span aria-hidden> / </span>
        <Link href={companyPath(job.company)} className="hover:text-foreground">
          {job.company}
        </Link>
      </nav>

      <header className="flex items-start gap-4">
        <CompanyTile name={job.company} className="size-14 text-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{job.title}</h1>
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
            <Link href={companyPath(job.company)} className="font-medium text-foreground hover:text-brand">
              {job.company}
            </Link>
            <span aria-hidden>·</span>
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span>{placeText(job)}</span>
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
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
          </div>
        </div>
      </header>

      <StatusPanel job={job} />

      {job.note ? <p className="rounded-xl bg-muted/50 px-4 py-3 text-sm text-pretty">{job.note}</p> : null}

      {job.description ? (
        <section aria-label="Job description">
          <JobDescription markdown={job.description} />
        </section>
      ) : (
        <p className="text-muted-foreground">
          {job.company} hasn&apos;t shared the full description with us. Read it on their careers site.
        </p>
      )}

      {job.listed ? (
        <div className="flex flex-wrap items-center gap-3 border-t pt-6">
          <ApplyButton job={job} />
          <span className="text-sm text-muted-foreground">You&apos;ll apply on {job.company}&apos;s own site.</span>
        </div>
      ) : null}

      <section className="space-y-4 border-t pt-8">
        <h2 className="text-lg font-semibold">{job.listed ? "Similar roles" : "Open roles like this one"}</h2>
        <Suspense fallback={<JobListSkeleton rows={4} />}>
          <SimilarJobs job={job} where={place.where} />
        </Suspense>
        <ul className="flex flex-wrap gap-2 text-sm">
          {[
            { href: companyPath(job.company), label: `All jobs at ${job.company}` },
            { href: landingPath(place.key, job.role), label: `${roleLabel[job.role]} jobs${place.key === "india" ? "" : place.key === "remote" ? ", remote" : ` in ${place.label}`}` },
            { href: landingPath(place.key, levelFacetKey(job.level)), label: `${levelLabel[job.level]} roles${place.key === "india" ? "" : place.key === "remote" ? ", remote" : ` in ${place.label}`}` },
          ].map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="inline-flex rounded-full border px-3 py-1 transition-colors hover:border-foreground/40">
                {l.label} →
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

function ApplyButton({ job }: { job: JobDetail }) {
  return (
    <a href={job.applyUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
      Apply on {job.company}&apos;s site <ArrowUpRight aria-hidden />
    </a>
  );
}

/** Whether the job is still open, and how we know. */
function StatusPanel({ job }: { job: JobDetail }) {
  const posted = (
    <span className="inline-flex items-center gap-1.5">
      <CalendarDays className="size-4" aria-hidden /> Posted {dateFormat.format(new Date(job.postedAt))}
    </span>
  );

  if (!job.listed) {
    const takenDown = job.status === "closed" && job.sourceId;
    return (
      <div className="rounded-2xl border border-dashed p-5">
        <p className="flex items-center gap-2 font-medium">
          <CircleSlash className="size-5 text-muted-foreground" aria-hidden /> This role is no longer open
        </p>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          {takenDown
            ? `It was taken down from ${job.company}'s careers site${job.lastSeenAt ? ` after ${dateFormat.format(new Date(job.lastSeenAt))}` : ""}.`
            : job.status === "closed"
              ? "It's closed to new applications."
              : `It was posted over ${JOB_MAX_AGE_DAYS} days ago, so it has most likely been filled.`}{" "}
          Similar open roles are below.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">{posted}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1.5 text-sm">
        <p className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
          <BadgeCheck className="size-5" aria-hidden />
          {job.sourceId && job.lastSeenAt
            ? `Still open: checked on ${job.company}'s careers site on ${dateFormat.format(new Date(job.lastSeenAt))}`
            : "Hand-picked and checked by the Builder One Stop team"}
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
          {posted}
          {job.deadline ? <span className="font-medium text-amber-800 dark:text-amber-400">Apply by {dateFormat.format(new Date(job.deadline))}</span> : null}
        </p>
      </div>
      <ApplyButton job={job} />
    </div>
  );
}

async function SimilarJobs({ job, where }: { job: JobDetail; where: string | undefined }) {
  // Rows show relative times ("3d ago"), so they render per request, after the cached page.
  await connection();
  const { jobs } = await getJobs({ role: job.role, level: job.level, where, page: 1 });
  const similar = jobs.filter((j) => j.id !== job.id).slice(0, 5);
  if (similar.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No similar open roles right now.{" "}
        <Link href="/jobs" className="text-foreground underline underline-offset-4">
          Browse all jobs
        </Link>
      </p>
    );
  }
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border">
      {similar.map((j) => (
        <JobRow key={j.id} job={j} />
      ))}
    </ul>
  );
}

/** Mirrors JobView's layout, so nothing moves when it loads. */
function JobSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-12 sm:px-6" aria-busy>
      <SkeletonText className="text-sm" width="9rem" />
      <div className="flex items-start gap-4">
        <Skeleton className="size-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <SkeletonText as="h1" className="text-2xl font-semibold sm:text-3xl" width="75%" />
          <SkeletonText width="45%" />
          <div className="flex gap-1.5 pt-1">
            <Skeleton className="h-5 w-24 rounded-md" />
            <Skeleton className="h-5 w-20 rounded-md" />
          </div>
        </div>
      </div>
      <Skeleton className="h-24 rounded-2xl" />
      <SkeletonText className="leading-7" lines={8} />
    </div>
  );
}
