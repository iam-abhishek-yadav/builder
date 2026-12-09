import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container, Eyebrow } from "@/components/container";
import { JobListSkeleton, JobRow } from "@/components/jobs/job-row";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { jobsHref } from "@/lib/jobs/params";
import { getJobs, type JobFilters } from "@/lib/jobs/queries";
import { breadcrumbs } from "@/lib/seo/schema";

export type LinkGroup = { title: string; links: { href: string; label: string; count?: number }[] };

/**
 * A search-friendly slice of the board: a city, role, level or company. The heading and links
 * are cached; the list renders per request because rows show relative times.
 */
export function JobsLanding({
  eyebrow,
  heading,
  intro,
  trail,
  filters,
  boardHref,
  groups,
}: {
  eyebrow: string;
  heading: string;
  intro: string;
  /** Breadcrumbs after Home and Jobs. */
  trail: [name: string, path: string][];
  filters: Omit<JobFilters, "page">;
  /** The full board with these filters, for "See all". */
  boardHref?: string;
  groups: LinkGroup[];
}) {
  return (
    <Container className="py-12">
      <JsonLd data={breadcrumbs([["Jobs", "/jobs"], ...trail])} />
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/jobs" className="hover:text-foreground">
          Jobs
        </Link>
        {trail.slice(0, -1).map(([name, href]) => (
          <span key={href}>
            <span aria-hidden> / </span>
            <Link href={href} className="hover:text-foreground">
              {name}
            </Link>
          </span>
        ))}
      </nav>
      <header className="mt-4 max-w-2xl space-y-3">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{heading}</h1>
        <p className="text-pretty text-muted-foreground">{intro}</p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <Suspense fallback={<JobListSkeleton rows={8} />}>
          <List filters={filters} boardHref={boardHref ?? jobsHref(filters)} />
        </Suspense>
        <aside className="space-y-7" aria-label="Related job searches">
          {groups
            .filter((g) => g.links.length > 0)
            .map((g) => (
              <section key={g.title}>
                <h2 className="mb-2 font-mono text-[11px] font-medium tracking-widest text-muted-foreground uppercase">{g.title}</h2>
                <ul className="space-y-0.5">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        className="-mx-2.5 flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm transition-colors hover:bg-muted"
                      >
                        <span className="truncate">{l.label}</span>
                        {l.count !== undefined ? (
                          <span className="font-mono text-xs text-muted-foreground tabular-nums">{l.count.toLocaleString("en-IN")}</span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </aside>
      </div>
    </Container>
  );
}

async function List({ filters, boardHref }: { filters: Omit<JobFilters, "page">; boardHref: string }) {
  await connection();
  const { jobs, total } = await getJobs({ ...filters, page: 1 });
  if (jobs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed p-12 text-center">
        <p className="font-medium">No open roles here right now</p>
        <p className="mt-1 text-sm text-muted-foreground">New jobs come in every day. Browse the full board meanwhile.</p>
        <Link href="/jobs" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>
          Browse all jobs
        </Link>
      </div>
    );
  }
  return (
    <div className="min-w-0 space-y-4">
      <p className="text-sm text-muted-foreground" role="status">
        <span className="font-medium text-foreground tabular-nums">{total.toLocaleString("en-IN")}</span> open {total === 1 ? "role" : "roles"}
        {total > jobs.length ? `, showing the top ${jobs.length}` : ""}
      </p>
      <ul className="divide-y overflow-hidden rounded-2xl border">
        {jobs.map((j) => (
          <JobRow key={j.id} job={j} />
        ))}
      </ul>
      {total > jobs.length ? (
        <Link href={boardHref} className={buttonVariants({ variant: "outline" })}>
          See all {total.toLocaleString("en-IN")} roles with filters →
        </Link>
      ) : null}
    </div>
  );
}
