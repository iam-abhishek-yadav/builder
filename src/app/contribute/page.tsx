import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronDown, PenLine, SlidersHorizontal, X } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { ContributeTabs } from "@/components/contribute/contribute-tabs";
import { SavedBadge } from "@/components/contribute/saved-badge";
import { IssueListSkeleton, IssueRow } from "@/components/contribute/issue-row";
import { SavedReposProvider } from "@/components/contribute/save-repo";
import { JobSearch } from "@/components/jobs/job-search";
import { SortToggle } from "@/components/sort-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { isAdmin } from "@/lib/admin";
import { issueKinds } from "@/lib/contribute/labels";
import { contributeHref, parseIssueFilters, type IssueFilters } from "@/lib/contribute/params";
import {
  getContributeStats,
  getIssueFacets,
  getIssues,
  getLanguageName,
  getSavedRepoIds,
  ISSUES_PAGE_SIZE,
} from "@/lib/contribute/queries";
import { getCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo/metadata";

const description =
  "Beginner-friendly open source issues from active projects, updated daily. Abandoned repos and issues someone's already working on are filtered out.";

/** Language filters get their own title, so "good first issues in Go" can find its page. */
export async function generateMetadata({ searchParams }: PageProps<"/contribute">): Promise<Metadata> {
  const { lang } = parseIssueFilters(await searchParams);
  const name = lang ? await getLanguageName(lang) : null;
  if (!name) return pageMetadata({ title: "Good First Issues for Open Source Beginners", socialTitle: "Good first issues", description, path: "/contribute" });
  return pageMetadata({
    title: `Good first issues in ${name}`,
    description: `Beginner-friendly ${name} open source issues from active projects, updated daily.`,
    path: `/contribute?lang=${lang}`,
  });
}

export default function ContributePage({ searchParams }: PageProps<"/contribute">) {
  return (
    <Container className="py-12">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <Eyebrow>Contribute</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Good first issues</h1>
          <p className="text-pretty text-muted-foreground">
            Your first open source contribution starts here. Every issue is from a project where someone merged code in the
            last 90 days, and issues already claimed are hidden.
          </p>
          <Suspense fallback={<StatsSkeleton />}>
            <Stats />
          </Suspense>
        </div>
        <Suspense>
          <StudioButton />
        </Suspense>
      </header>

      <div className="mt-8">
        <ContributeTabs
          active="/contribute"
          badge={
            <Suspense>
              <SavedBadge />
            </Suspense>
          }
        />
      </div>

      <Suspense fallback={<BoardSkeleton />}>
        <IssueBoard searchParams={searchParams} />
      </Suspense>

      <p className="mt-12 text-xs text-muted-foreground">
        Repos come from our own picks, projects launched on{" "}
        <Link href="/launchpad" className="underline underline-offset-4 hover:text-foreground">
          Launchpad
        </Link>
        , and{" "}
        <a href="https://goodfirstissue.dev" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
          goodfirstissue.dev
        </a>
        &apos;s curated list (MIT).
      </p>
    </Container>
  );
}

async function Stats() {
  const { open, repos } = await getContributeStats();
  if (!open) return null;
  const items = [
    { value: open.toLocaleString("en-IN"), label: "open issues" },
    { value: repos.toLocaleString("en-IN"), label: "active projects" },
  ];
  return (
    <ul className="flex flex-wrap items-center gap-2 text-sm">
      {items.map((i) => (
        <li key={i.label} className="rounded-full border px-3 py-1">
          <span className="font-semibold tabular-nums">{i.value}</span> <span className="text-muted-foreground">{i.label}</span>
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-muted-foreground">
        <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden /> Updated daily
      </li>
    </ul>
  );
}

async function StudioButton() {
  if (!(await isAdmin())) return null;
  return (
    <Link href="/studio/contribute" className={buttonVariants({ variant: "outline" })}>
      <PenLine /> Manage repos
    </Link>
  );
}

/** Saved repo ids for the save buttons; null when signed out. */
async function viewerSavedIds() {
  const me = await getCurrentUser();
  return me ? getSavedRepoIds(me.id) : null;
}

async function IssueBoard({ searchParams }: { searchParams: PageProps<"/contribute">["searchParams"] }) {
  const filters = parseIssueFilters(await searchParams);
  // Rows show relative times ("3d ago"), so render per request.
  await connection();
  const [{ issues, total }, facets] = await Promise.all([getIssues(filters), getIssueFacets(filters)]);
  const pages = Math.max(1, Math.ceil(total / ISSUES_PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const activeCount = [filters.lang, filters.kind, filters.fresh, filters.taken].filter(Boolean).length;
  const from = total ? (page - 1) * ISSUES_PAGE_SIZE + 1 : 0;
  const to = Math.min(page * ISSUES_PAGE_SIZE, total);

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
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
                <span className="rounded-full bg-foreground px-1.5 font-mono text-[11px] text-background">{activeCount}</span>
              ) : null}
            </span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="border-t px-4 py-4">
            <FilterPanel filters={filters} facets={facets} />
          </div>
        </details>

        <JobSearch
          q={filters.q}
          action="/contribute"
          placeholder="Search issues or repos, e.g. docs, react, cli"
          label="Search issues"
          hidden={{ lang: filters.lang, kind: filters.kind, fresh: filters.fresh ? "1" : undefined, taken: filters.taken ? "1" : undefined, sort: filters.sort }}
        />

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-2" role="status">
          <span className="mr-1 text-muted-foreground">
            {total ? (
              <>
                Showing <span className="text-foreground tabular-nums">{from.toLocaleString("en-IN")}–{to.toLocaleString("en-IN")}</span> of{" "}
                <span className="font-medium text-foreground tabular-nums">{total.toLocaleString("en-IN")}</span> issues
              </>
            ) : (
              "No issues"
            )}
          </span>
          <ActiveChips filters={filters} languages={facets.languages} />
          </div>
          <SortToggle
            sort={filters.sort}
            topHref={contributeHref({ ...filters, sort: undefined, page: 1 })}
            newHref={contributeHref({ ...filters, sort: "new", page: 1 })}
            topHint="Newest first, at most 2 issues per repo before the rest"
          />
        </div>

        {issues.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-12 text-center">
            <p className="font-medium">No issues match these filters</p>
            <p className="mt-1 text-sm text-muted-foreground">Try another language, or include issues someone&apos;s already on.</p>
            <Link href="/contribute" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>
              Clear all filters
            </Link>
          </div>
        ) : (
          <SavedReposProvider saved={viewerSavedIds()}>
            <ul className="divide-y overflow-hidden rounded-2xl border">
              {issues.map((i) => (
                <IssueRow key={i.id} issue={i} />
              ))}
            </ul>
          </SavedReposProvider>
        )}

        {pages > 1 ? (
          <nav className="flex items-center justify-between pt-2 text-sm" aria-label="Pages">
            {page > 1 ? (
              <Link href={contributeHref({ ...filters, page: page - 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {filters.sort ? "← Newer" : "← Previous"}
              </Link>
            ) : (
              <span />
            )}
            <span className="font-mono text-xs text-muted-foreground">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={contributeHref({ ...filters, page: page + 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>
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

type Facets = Awaited<ReturnType<typeof getIssueFacets>>;

/** Languages shown before "More languages". */
const TOP_LANGUAGES = 12;

function FilterPanel({ filters, facets }: { filters: IssueFilters; facets: Facets }) {
  const allKinds = Object.values(facets.kind).reduce((n, v) => n + v, 0);
  const allLangs = facets.languages.reduce((n, l) => n + l.count, 0);
  const top = facets.languages.slice(0, TOP_LANGUAGES);
  const rest = facets.languages.slice(TOP_LANGUAGES);
  // Keep a selected language visible even when it's not in the top list.
  const selectedInRest = rest.find((l) => l.slug === filters.lang);
  const langOption = (l: Facets["languages"][number]) => (
    <Option key={l.slug} href={contributeHref({ ...filters, lang: l.slug, page: 1 })} active={filters.lang === l.slug} label={l.name} count={l.count} />
  );
  return (
    <div className="space-y-7">
      <FilterGroup title="Type">
        <Option href={contributeHref({ ...filters, kind: undefined, page: 1 })} active={!filters.kind} label="All" count={allKinds} />
        {issueKinds.map((k) => (
          <Option
            key={k.key}
            href={contributeHref({ ...filters, kind: k.key, page: 1 })}
            active={filters.kind === k.key}
            label={k.label}
            count={facets.kind[k.key] ?? 0}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Show">
        <Option
          href={contributeHref({ ...filters, fresh: filters.fresh ? undefined : true, page: 1 })}
          active={Boolean(filters.fresh)}
          label="Opened this week"
          count={facets.fresh}
        />
        <Option
          href={contributeHref({ ...filters, taken: filters.taken ? undefined : true, page: 1 })}
          active={Boolean(filters.taken)}
          label="Include taken issues"
          count={facets.withTaken}
        />
      </FilterGroup>
      <FilterGroup title="Language">
        <Option href={contributeHref({ ...filters, lang: undefined, page: 1 })} active={!filters.lang} label="All languages" count={allLangs} />
        {top.map(langOption)}
        {selectedInRest ? langOption(selectedInRest) : null}
        {rest.length ? (
          <li>
            <details className="group/more">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
                <ChevronDown className="size-3.5 transition-transform group-open/more:rotate-180" aria-hidden />
                {rest.length} more languages
              </summary>
              <ul className="mt-0.5 space-y-0.5">{rest.filter((l) => l !== selectedInRest).map(langOption)}</ul>
            </details>
          </li>
        ) : null}
      </FilterGroup>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 px-2.5 font-mono text-[11px] font-medium tracking-widest text-muted-foreground uppercase">{title}</h3>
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
        <span className={cn("font-mono text-xs tabular-nums", active ? "text-background/70" : "text-muted-foreground")}>
          {count.toLocaleString("en-IN")}
        </span>
      </Link>
    </li>
  );
}

/** Removable chips for the active filters. */
function ActiveChips({ filters, languages }: { filters: IssueFilters; languages: Facets["languages"] }) {
  const chips = [
    filters.q ? { label: `“${filters.q}”`, href: contributeHref({ ...filters, q: undefined, page: 1 }) } : null,
    filters.lang
      ? { label: languages.find((l) => l.slug === filters.lang)?.name ?? filters.lang, href: contributeHref({ ...filters, lang: undefined, page: 1 }) }
      : null,
    filters.kind
      ? { label: issueKinds.find((k) => k.key === filters.kind)?.label ?? filters.kind, href: contributeHref({ ...filters, kind: undefined, page: 1 }) }
      : null,
    filters.fresh ? { label: "This week", href: contributeHref({ ...filters, fresh: undefined, page: 1 }) } : null,
    filters.taken ? { label: "Incl. taken", href: contributeHref({ ...filters, taken: undefined, page: 1 }) } : null,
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
        <Link href="/contribute" scroll={false} className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Clear all
        </Link>
      ) : null}
    </>
  );
}

// ---- Loading states: same boxes, paddings and line heights as the real content. ----

function StatsSkeleton() {
  return (
    <ul className="flex flex-wrap items-center gap-2 text-sm" aria-hidden>
      {["7.5rem", "8.5rem", "7rem"].map((w, i) => (
        <li key={i} className="rounded-full border px-3 py-1">
          <SkeletonText as="span" className="block" width={w} />
        </li>
      ))}
    </ul>
  );
}

function BoardSkeleton() {
  const groups = [3, 2, 8];
  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10" aria-busy>
      <div className="hidden space-y-7 lg:block" aria-hidden>
        {groups.map((n, g) => (
          <div key={g}>
            <SkeletonText className="mb-2 px-2.5 font-mono text-[11px]" width="5rem" />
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
      <div className="min-w-0 space-y-4">
        <Skeleton className="h-[2.875rem] rounded-xl lg:hidden" />
        <Skeleton className="h-10 rounded-xl" />
        <SkeletonText className="text-sm" width="11rem" />
        <IssueListSkeleton rows={8} />
      </div>
    </div>
  );
}
