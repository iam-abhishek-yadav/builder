import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, BookOpen, Code2, Cog, GitPullRequest } from "lucide-react";
import type { JobRole } from "@/db/schema";
import { JobListSkeleton, JobRow } from "@/components/jobs/job-row";
import { contributeHref } from "@/lib/contribute/params";
import { landingPath } from "@/lib/jobs/pages";
import { getJobs, type JobFilters, type JobListItem } from "@/lib/jobs/queries";

type Practice = { href: string; label: string; body: string; icon: typeof Code2 };

/**
 * Where each roadmap leads once you are learning it: the jobs it prepares you for, open source
 * to practise on, and the hands-on page that goes with it. Roadmaps not listed show nothing.
 */
const nextSteps: Record<
  string,
  { jobs: Omit<JobFilters, "page">[]; jobsLink: { role: JobRole; label: string }; lang: { slug: string; label: string }; practice: Practice }
> = {
  "data-structures-and-algorithms": {
    jobs: [{ role: "software", level: "entry" }, { role: "software", level: "intern" }, { role: "software" }],
    jobsLink: { role: "software", label: "software engineer" },
    lang: { slug: "cpp", label: "C++" },
    practice: { href: "/practice", label: "DSA sheets", body: "Blind 75 and more, with progress you can tick off.", icon: Code2 },
  },
  "frontend-developer": {
    jobs: [{ role: "frontend" }, { role: "fullstack" }, { role: "software", q: "frontend" }],
    jobsLink: { role: "frontend", label: "frontend developer" },
    lang: { slug: "typescript", label: "TypeScript" },
    practice: { href: "/learn/how-it-works", label: "How it works", body: "Step through the JavaScript event loop and see why a promise beats setTimeout.", icon: Cog },
  },
  "backend-developer": {
    jobs: [{ role: "backend" }, { role: "software", q: "backend" }, { role: "fullstack" }],
    jobsLink: { role: "backend", label: "backend developer" },
    lang: { slug: "go", label: "Go" },
    practice: { href: "/learn?topic=case-study", label: "Case studies", body: "How Discord, Slack and Figma built and scaled real backends.", icon: BookOpen },
  },
  "system-design": {
    jobs: [{ role: "backend", level: "senior" }, { role: "software", level: "senior" }, { role: "software" }],
    jobsLink: { role: "backend", label: "backend developer" },
    lang: { slug: "go", label: "Go" },
    practice: { href: "/learn?topic=case-study", label: "Case studies", body: "Real designs from Discord, Slack and Figma, with the trade-offs they made.", icon: BookOpen },
  },
  "ai-engineer": {
    jobs: [{ role: "data-ml", q: "AI" }, { role: "data-ml" }, { role: "software", q: "AI" }],
    jobsLink: { role: "data-ml", label: "data science & ML" },
    lang: { slug: "python", label: "Python" },
    practice: { href: "/learn?topic=system-design", label: "System design", body: "Design write-ups for the systems around your models.", icon: BookOpen },
  },
  "forward-deployed-engineer": {
    jobs: [{ q: "forward deployed" }, { role: "data-ml", q: "AI" }, { role: "software", q: "AI" }],
    jobsLink: { role: "data-ml", label: "data science & ML" },
    lang: { slug: "python", label: "Python" },
    practice: { href: "/learn?topic=case-study", label: "Case studies", body: "How real teams shipped and scaled production systems.", icon: BookOpen },
  },
};

export function hasNextSteps(slug: string) {
  return slug in nextSteps;
}

/** "Put it to work" under a roadmap. Job rows show relative times, so this renders per request inside <Suspense>. */
export async function RoadmapNextSteps({ slug, title }: { slug: string; title: string }) {
  const config = nextSteps[slug];
  if (!config) return null;
  await connection();

  // First filters first; later ones top the list up to three, without repeats.
  const picks: JobListItem[] = [];
  for (const filters of config.jobs) {
    if (picks.length >= 3) break;
    const { jobs } = await getJobs({ ...filters, page: 1 });
    for (const j of jobs) if (picks.length < 3 && !picks.some((p) => p.id === j.id)) picks.push(j);
  }

  return (
    <section aria-labelledby="next-steps" className="mt-16 border-t pt-12">
      <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">Put it to work</p>
      <h2 id="next-steps" className="mt-2 text-2xl font-semibold tracking-tight">
        {/* Some titles already end in "Roadmap" ("System Design Roadmap"). */}
        Where the {title.replace(/\s+roadmap$/i, "")} roadmap leads
      </h2>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-medium">Jobs that need these skills</h3>
            <Link href={landingPath("india", config.jobsLink.role)} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              All {config.jobsLink.label} jobs <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          {picks.length ? (
            <ul className="mt-4 divide-y overflow-hidden rounded-2xl border">
              {picks.map((j) => (
                <JobRow key={j.id} job={j} />
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              No matching roles today. <Link href="/jobs" className="underline underline-offset-4 hover:text-foreground">Browse every open role</Link>.
            </p>
          )}
        </div>
        <ul className="space-y-3">
          <NextCard
            href={contributeHref({ lang: config.lang.slug, kind: "first" })}
            icon={GitPullRequest}
            label={`Good first issues in ${config.lang.label}`}
            body="Practise on real code in maintained projects. A merged PR is proof you can ship."
          />
          <NextCard {...config.practice} />
        </ul>
      </div>
    </section>
  );
}

function NextCard({ href, icon: Icon, label, body }: Practice) {
  return (
    <li className="relative flex gap-3 rounded-xl border p-4 transition-colors hover:border-foreground/25">
      <span className="grid size-8 shrink-0 place-items-center rounded-md border text-brand">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <Link href={href} className="font-medium after:absolute after:inset-0">
          {label}
        </Link>
        <span className="block text-sm text-muted-foreground">{body}</span>
      </span>
    </li>
  );
}

export function RoadmapNextStepsSkeleton() {
  return (
    <div className="mt-16 border-t pt-12" aria-hidden>
      <JobListSkeleton rows={3} />
    </div>
  );
}
