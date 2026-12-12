import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronDown, PenLine, SlidersHorizontal, X } from "lucide-react";
import { Container } from "@/components/container";
import { JobListSkeleton, JobRow } from "@/components/jobs/job-row";
import { JobSearch } from "@/components/jobs/job-search";
import { SortToggle } from "@/components/sort-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { isAdmin } from "@/lib/admin";
import { jobCities, jobExperience, jobLevels, jobRoles } from "@/lib/jobs/classify";
import { jobsHref, parseJobFilters } from "@/lib/jobs/params";
import { landingCount, MIN_INDEXED_JOBS } from "@/lib/jobs/landing";
import { companyPath, landingFacets, landingPath, landingPlaces, parseLanding } from "@/lib/jobs/pages";
import { getCompanies, getJobFacets, getJobs, getJobStats, getLandingCounts, JOBS_PAGE_SIZE, type JobFilters } from "@/lib/jobs/queries";
import { cn } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo/metadata";

// Filters and pagination are views of this page, not separate documents, so the canonical drops them.
export const metadata: Metadata = pageMetadata({
  title: "Tech Jobs & Internships in India and Remote",
  socialTitle: "Tech jobs in India & remote",
  description: "Tech jobs and internships in India and remote, from top companies and startups. Updated daily.",
  path: "/jobs",
});

export default function JobsPage({ searchParams }: PageProps<"/jobs">) {
  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <h1 className="text-title-sm sm:text-title">Tech jobs in India &amp; remote</h1>
          <p className="text-pretty text-muted-foreground">
            Engineering, data, design and product roles from top companies and startups, from internships to senior.
            Apply directly on each company&apos;s site.
          </p>
          <Suspense fallback={<StatsSkeleton />}>
            <Stats />
          </Suspense>
        </div>
        <Suspense>
          <StudioButton />
        </Suspense>
      </header>

      <Suspense fallback={<BoardSkeleton />}>
        <JobBoard searchParams={searchParams} />
      </Suspense>

      <Suspense>
        <PopularSearches />
      </Suspense>
    </Container>
  );
}

async function Stats() {
  const { open, companies, recent } = await getJobStats();
  if (!open) return null;
  const items = [
    { value: open.toLocaleString("en-IN"), label: "open roles" },
    { value: String(companies), label: "companies" },
    ...(recent ? [{ value: recent.toLocaleString("en-IN"), label: "new in the last 3 days" }] : []),
  ];
  return (
    <ul className="flex flex-wrap items-center gap-x-1.5 text-sm">
      {items.map((i) => (
        <li key={i.label} className="after:ml-1.5 after:text-muted-foreground after:content-['·']">
          <span className="font-medium tabular-nums">{i.value}</span> <span className="text-muted-foreground">{i.label}</span>
        </li>
      ))}
      <li className="text-muted-foreground">Checked daily on company sites
      </li>
    </ul>
  );
}

/** Links to the busiest landing and company pages, so people and crawlers can find them. */
async function PopularSearches() {
  const [counts, companies] = await Promise.all([getLandingCounts(), getCompanies()]);
  const pick = (links: { href: string; label: string; n: number }[], max: number) =>
    links.filter((l) => l.n >= MIN_INDEXED_JOBS).sort((a, b) => b.n - a.n).slice(0, max);
  const groups = [
    {
      title: "By city",
      links: pick(
        landingPlaces.filter((p) => p.key !== "india").map((p) => ({ href: landingPath(p.key), label: parseLanding(p.key)!.heading, n: landingCount(counts, p.key) })),
        9,
      ),
    },
    {
      title: "By role",
      links: pick(
        landingFacets.map((f) => ({ href: landingPath("india", f.key), label: parseLanding("india", f.key)!.heading, n: landingCount(counts, "india", f.key) })),
        15,
      ),
    },
    {
      title: "Popular in cities",
      links: pick(
        landingPlaces
          .filter((p) => p.key !== "india")
          .flatMap((p) => landingFacets.map((f) => ({ href: landingPath(p.key, f.key), label: parseLanding(p.key, f.key)!.heading, n: landingCount(counts, p.key, f.key) }))),
        15,
      ),
    },
    {
      title: "Companies hiring",
      links: pick(companies.map((c) => ({ href: companyPath(c.company), label: `Jobs at ${c.company}`, n: c.n })), 15),
    },
  ].filter((g) => g.links.length > 0);
  if (groups.length === 0) return null;
  return (
    <nav aria-label="Popular job searches" className="mt-16 grid gap-8 border-t pt-10 sm:grid-cols-2 lg:grid-cols-4">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="text-label mb-3 font-medium text-muted-foreground">{g.title}</h2>
          <ul className="space-y-1.5 text-sm">
            {g.links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-muted-foreground hover:text-foreground">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

async function StudioButton() {
  if (!(await isAdmin())) return null;
  return (
    <Link href="/studio/jobs" className={buttonVariants({ variant: "outline" })}>
      <PenLine /> Manage jobs
    </Link>
  );
}

async function JobBoard({ searchParams }: { searchParams: PageProps<"/jobs">["searchParams"] }) {
  const filters = parseJobFilters(await searchParams);
  // Rows show relative times ("3d ago"), so render per request.
  await connection();
  const [{ jobs, total }, facets] = await Promise.all([getJobs(filters), getJobFacets(filters)]);
  const pages = Math.max(1, Math.ceil(total / JOBS_PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const activeCount = [filters.level, filters.exp, filters.where, filters.role].filter(Boolean).length;
  const from = total ? (page - 1) * JOBS_PAGE_SIZE + 1 : 0;
  const to = Math.min(page * JOBS_PAGE_SIZE, total);

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
      {/* Desktop: always-visible sidebar. Mobile: the same panel in a disclosure. */}
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-1 pb-6">
          <FilterPanel filters={filters} facets={facets} />
        </div>
      </aside>

      <div className="min-w-0 space-y-4">
        <details className="group rounded-xl border lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="size-4" aria-hidden /> Filters
              {activeCount ? (
                <span className="rounded-full bg-foreground px-1.5 text-label tabular-nums text-background">{activeCount}</span>
              ) : null}
            </span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="border-t px-4 py-4">
            <FilterPanel filters={filters} facets={facets} />
          </div>
        </details>

        <JobSearch q={filters.q} hidden={{ level: filters.level, exp: filters.exp, where: filters.where, role: filters.role, sort: filters.sort }} />

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-2" role="status">
          <span className="mr-1 text-muted-foreground">
            {total ? (
              <>
                Showing <span className="text-foreground tabular-nums">{from.toLocaleString("en-IN")}–{to.toLocaleString("en-IN")}</span> of{" "}
                <span className="font-medium text-foreground tabular-nums">{total.toLocaleString("en-IN")}</span> jobs
              </>
            ) : (
              "No jobs"
            )}
          </span>
          <ActiveChips filters={filters} />
          </div>
          <SortToggle
            sort={filters.sort}
            topHref={jobsHref({ ...filters, sort: undefined, page: 1 })}
            newHref={jobsHref({ ...filters, sort: "new", page: 1 })}
            topHint="Featured first, then newest, at most 3 roles per company before the rest"
          />
        </div>

        {jobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-12 text-center">
            <p className="font-medium">No jobs match these filters</p>
            <p className="mt-1 text-sm text-muted-foreground">Try removing a filter or searching for something broader.</p>
            <Link href="/jobs" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>
              Clear all filters
            </Link>
          </div>
        ) : (
          <ul className="divide-y border-y">
            {jobs.map((j) => (
              <JobRow key={j.id} job={j} />
            ))}
          </ul>
        )}

        {pages > 1 ? (
          <nav className="flex items-center justify-between pt-2 text-sm" aria-label="Pages">
            {page > 1 ? (
              <Link href={jobsHref({ ...filters, page: page - 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {filters.sort ? "← Newer" : "← Previous"}
              </Link>
            ) : (
              <span />
            )}
            <span className="font-mono text-xs text-muted-foreground">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={jobsHref({ ...filters, page: page + 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {filters.sort ? "Older →" : "Next →"}
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </div>
    </div>
  );
}

type Facets = Awaited<ReturnType<typeof getJobFacets>>;

function FilterPanel({ filters, facets }: { filters: JobFilters; facets: Facets }) {
  const roles = jobRoles
    .filter((r) => facets.role[r.key] || filters.role === r.key)
    .sort((a, b) => (facets.role[b.key] ?? 0) - (facets.role[a.key] ?? 0));
  const cities = jobCities.filter((c) => facets.where[c.key] || filters.where === c.key);
  const allLevels = Object.values(facets.level).reduce((n, v) => n + v, 0);
  const allRoles = Object.values(facets.role).reduce((n, v) => n + v, 0);
  return (
    <div className="space-y-7">
      <FilterGroup title="Level">
        <Option href={jobsHref({ ...filters, level: undefined, page: 1 })} active={!filters.level} label="All levels" count={allLevels} />
        {jobLevels.map((l) => (
          <Option
            key={l.key}
            href={jobsHref({ ...filters, level: l.key, page: 1 })}
            active={filters.level === l.key}
            label={l.label}
            count={facets.level[l.key] ?? 0}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Experience asked" hint="The fewest years the posting asks for. Postings that don't say are left out.">
        <Option href={jobsHref({ ...filters, exp: undefined, page: 1 })} active={!filters.exp} label="Any" count={facets.anyExp} />
        {jobExperience.map((e) => (
          <Option
            key={e.key}
            href={jobsHref({ ...filters, exp: e.key, page: 1 })}
            active={filters.exp === e.key}
            label={e.label}
            count={facets.exp[e.key] ?? 0}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Location">
        <Option href={jobsHref({ ...filters, where: undefined, page: 1 })} active={!filters.where} label="India + remote" count={facets.anywhere} />
        <Option href={jobsHref({ ...filters, where: "remote", page: 1 })} active={filters.where === "remote"} label="Remote" count={facets.where.remote ?? 0} />
        {cities.map((c) => (
          <Option
            key={c.key}
            href={jobsHref({ ...filters, where: c.key, page: 1 })}
            active={filters.where === c.key}
            label={c.label}
            count={facets.where[c.key] ?? 0}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Role">
        <Option href={jobsHref({ ...filters, role: undefined, page: 1 })} active={!filters.role} label="All roles" count={allRoles} />
        {roles.map((r) => (
          <Option
            key={r.key}
            href={jobsHref({ ...filters, role: r.key, page: 1 })}
            active={filters.role === r.key}
            label={r.label}
            count={facets.role[r.key] ?? 0}
          />
        ))}
      </FilterGroup>
    </div>
  );
}

function FilterGroup({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-label mb-2 px-2.5 font-medium text-muted-foreground" title={hint}>
        {title}
      </h3>
      <ul className="space-y-0.5">{children}</ul>
    </section>
  );
}

function Option({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <li>
      <Link
        href={href}
        scroll={false}
        aria-current={active ? "true" : undefined}
        className={cn(
          "flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
          active ? "bg-foreground font-medium text-background" : count === 0 ? "text-muted-foreground/60 hover:bg-muted" : "hover:bg-muted",
        )}
      >
        <span className="truncate">{label}</span>
        <span className={cn("text-label tabular-nums", active ? "text-background/70" : "text-muted-foreground")}>
          {count.toLocaleString("en-IN")}
        </span>
      </Link>
    </li>
  );
}

/** Removable chips for the active filters. */
function ActiveChips({ filters }: { filters: JobFilters }) {
  const chips = [
    filters.q ? { label: `“${filters.q}”`, href: jobsHref({ ...filters, q: undefined, page: 1 }) } : null,
    filters.level
      ? { label: jobLevels.find((l) => l.key === filters.level)?.label ?? filters.level, href: jobsHref({ ...filters, level: undefined, page: 1 }) }
      : null,
    filters.exp
      ? {
          label: `${jobExperience.find((e) => e.key === filters.exp)?.label ?? filters.exp} experience`,
          href: jobsHref({ ...filters, exp: undefined, page: 1 }),
        }
      : null,
    filters.where
      ? {
          label: filters.where === "remote" ? "Remote" : (jobCities.find((c) => c.key === filters.where)?.label ?? filters.where),
          href: jobsHref({ ...filters, where: undefined, page: 1 }),
        }
      : null,
    filters.role
      ? { label: jobRoles.find((r) => r.key === filters.role)?.label ?? filters.role, href: jobsHref({ ...filters, role: undefined, page: 1 }) }
      : null,
  ].filter((c) => c !== null);
  if (chips.length === 0) return null;
  return (
    <>
      {chips.map((c) => (
        <Link
          key={c.label}
          href={c.href}
          scroll={false}
          className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pr-1.5 pl-2.5 text-xs transition-colors hover:border-foreground/40"
          aria-label={`Remove filter ${c.label}`}
        >
          {c.label} <X className="size-3" aria-hidden />
        </Link>
      ))}
      {chips.length > 1 ? (
        <Link href="/jobs" scroll={false} className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Clear all
        </Link>
      ) : null}
    </>
  );
}

/** Plain GET form: works without JavaScript and keeps the other filters. */
// ---- Loading states: same boxes, paddings and line heights as the real content. ----

function StatsSkeleton() {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 text-sm" aria-hidden>
      {["7rem", "6.5rem", "7rem"].map((w, i) => (
        <li key={i}>
          <SkeletonText as="span" className="block" width={w} />
        </li>
      ))}
    </ul>
  );
}

function FilterPanelSkeleton() {
  const groups = [5, 5, 6, 6];
  return (
    <div className="space-y-7" aria-hidden>
      {groups.map((n, g) => (
        <div key={g}>
          <SkeletonText className="mb-2 px-2.5 font-mono text-label" width="5rem" />
          <div className="space-y-0.5">
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-2.5 py-1.5 text-sm">
                <SkeletonText as="span" className="block flex-1" width={`${60 - (i % 3) * 12}%`} />
                <SkeletonText as="span" className="block text-xs" width="1.5rem" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10" aria-busy>
      <div className="hidden lg:block">
        <FilterPanelSkeleton />
      </div>
      <div className="min-w-0 space-y-4">
        <Skeleton className="h-[2.875rem] rounded-xl lg:hidden" />
        <Skeleton className="h-10 rounded-xl" />
        <SkeletonText className="text-sm" width="11rem" />
        <JobListSkeleton rows={8} />
      </div>
    </div>
  );
}
