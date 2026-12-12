import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Container } from "@/components/container";
import { ArticleLink, articleByline } from "@/components/learn/article-card";
import { compact } from "@/components/contribute/issue-row";
import { JobList, JobListSkeleton, JobRow } from "@/components/jobs/job-row";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { StagePicker } from "@/components/stage-picker";
import { buttonVariants } from "@/components/ui/button";
import { contributeHref } from "@/lib/contribute/params";
import { getContributeStats, getIssues } from "@/lib/contribute/queries";
import { jobsHref } from "@/lib/jobs/params";
import { programs } from "@/lib/contribute/programs";
import { getJobs, getJobStats } from "@/lib/jobs/queries";
import { getLeaderboard, getRecentPastLaunches } from "@/lib/launchpad/queries";
import { formatLaunchDate } from "@/lib/launchpad/weeks";
import { getHighlightedArticles, getPublicTopics } from "@/lib/learn/queries";
import { mazeAlgorithms } from "@/lib/dsa/maze/content";
import { pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { problemCategories } from "@/lib/dsa/problems/content";
import { searchingAlgorithms } from "@/lib/dsa/searching/content";
import { sortingAlgorithms } from "@/lib/dsa/sorting/content";
import { recordSort } from "@/lib/dsa/sorting/engine";
import { concepts, HOW_IT_WORKS_PATH } from "@/lib/internals/content";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/site";
import { getStage, homeSections, type HomeSection, type Stage } from "@/lib/stage";
import { cn } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  ...pageMetadata({ title: SITE_NAME, description: SITE_DESCRIPTION, path: "/" }),
  // 61 characters: fits the ~70 search engines show.
  title: { absolute: `${SITE_NAME}: DSA Visualizer, DSA Sheets, Case Studies & Jobs` },
};

// Public landing page: no sign-in required. The hero, the visualizer still and the feature grid
// prerender into the static shell; live counts and lists stream in from cached queries.

/** Every interactive DSA page: algorithm visualizers plus visualized interview problems. */
const VISUALIZER_COUNT =
  sortingAlgorithms.length +
  searchingAlgorithms.length +
  pathfindingAlgorithms.length +
  mazeAlgorithms.length +
  problemCategories.reduce((n, c) => n + c.problems.length, 0);

export default function LandingPage() {
  return (
    <>
      <Hero />
      <VisualizerStill />
      <Features />

      {/* Ordered by the reader's stage (a cookie), so this part renders per request. */}
      <Suspense fallback={<HomeSectionsFallback />}>
        <PersonalizedSections />
      </Suspense>
    </>
  );
}

/* ---------- Hero ---------- */

function Hero() {
  return (
    <section className="border-b">
      <Container className="grid gap-8 pt-14 pb-12 sm:pt-24 sm:pb-16 lg:grid-cols-12 lg:gap-6">
        <h1 className="text-hero-sm sm:text-display lg:col-span-7">Watch algorithms run, then land the job.</h1>
        <div className="lg:col-span-5 lg:pt-1">
          <p className="text-lede text-muted-foreground sm:text-lede-lg">
            Step through {VISUALIZER_COUNT} interactive DSA visualizers, work through Blind 75, make your first open source pull
            request, and apply to tech roles in India and remote. Free, and no account needed to start.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/learn/dsa" className={buttonVariants({ size: "pill" })}>
              Open the DSA visualizer
            </Link>
            <Link href="/practice" className={buttonVariants({ size: "pill", variant: "outline" })}>
              Practise a DSA sheet
            </Link>
          </div>
        </div>
      </Container>
      <Container>
        <Suspense fallback={<ProofSkeleton />}>
          <Proof />
        </Suspense>
      </Container>
    </section>
  );
}

const proofGrid = "grid grid-cols-3 border-t";
const proofCell = "py-5 pr-4 sm:py-6";

/** Live counts: the strongest proof that the lists are real and current. */
async function Proof() {
  const [jobs, contribute] = await Promise.all([getJobStats(), getContributeStats()]);
  const items = [
    { href: "/learn/dsa", value: VISUALIZER_COUNT, label: "interactive visualizers" },
    { href: "/jobs", value: jobs.open, label: "open tech roles, checked daily" },
    { href: "/contribute", value: contribute.open, label: "open beginner issues" },
  ];
  return (
    <dl className={proofGrid}>
      {items.map((i) => (
        <div key={i.href} className={proofCell}>
          <dt className="sr-only">{i.label}</dt>
          <dd>
            <Link href={i.href} className="group block outline-none">
              <span className="block text-title-sm tracking-[-0.04em] tabular-nums sm:text-title">
                {i.value ? i.value.toLocaleString("en-IN") : "–"}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground group-hover:text-foreground group-hover:underline group-hover:underline-offset-4 group-focus-visible:underline">
                {i.label}
              </span>
            </Link>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ProofSkeleton() {
  return (
    <div className={proofGrid} aria-hidden>
      {["3rem", "4rem", "4rem"].map((w, i) => (
        <div key={i} className={proofCell}>
          <SkeletonText className="text-title-sm sm:text-title" width={w} />
          <SkeletonText className="mt-1 text-sm" width="70%" />
        </div>
      ))}
    </div>
  );
}

/* ---------- The visualizer, frozen mid-run ---------- */

// A real recording from the sorting engine, paused where it is comparing two values, so the
// picture on the landing page is exactly what the visualizer shows at that step.
const STILL_INPUT = [42, 17, 88, 63, 8, 71, 35, 94, 23, 56, 12, 79, 48, 30, 66, 5];
const stillSteps = recordSort("quick-sort", STILL_INPUT);
const stillIndex = Math.max(
  0,
  stillSteps.findIndex((s) => s.compare?.length === 1 && s.marker !== undefined && s.sorted.length >= 6 && s.note.includes("Yes")),
);
const still = stillSteps[stillIndex];

const barState = (i: number) =>
  still.compare?.includes(i)
    ? "compare"
    : still.marker === i
      ? "marker"
      : still.sorted.includes(i)
        ? "sorted"
        : still.range && (i < still.range[0] || i > still.range[1])
          ? "outside"
          : "idle";
const barClass = {
  compare: "bg-amber-400",
  marker: "bg-sky-500",
  sorted: "bg-emerald-500",
  outside: "bg-foreground/10",
  idle: "bg-foreground/30",
} as const;
const legend = [
  { state: "compare", label: "Being compared" },
  { state: "marker", label: "Pivot" },
  { state: "sorted", label: "In its final place" },
  { state: "outside", label: "Outside this partition" },
] as const;

/** Popular visualizer pages, linked straight from the landing page. */
const visualizerPicks = [
  { href: "/learn/dsa/pathfinding/a-star", label: "A* vs Dijkstra on a maze you draw" },
  { href: "/learn/dsa/sorting/merge-sort", label: "Merge sort" },
  { href: "/learn/dsa/searching/binary-search", label: "Binary search, including lower bound" },
  { href: "/learn/dsa/arrays-hashing/two-sum", label: "Two Sum" },
  { href: "/learn/dsa/grid-graphs/number-of-islands", label: "Number of Islands" },
  { href: "/learn/dsa/dynamic-programming/coin-change", label: "Coin Change: DP vs plain recursion" },
];

function VisualizerStill() {
  const max = Math.max(...STILL_INPUT);
  return (
    <section>
      <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-4">
          <h2 className="text-title-sm sm:text-section">See every comparison and swap</h2>
          <p className="mt-4 text-muted-foreground">
            Each step highlights the line of pseudocode that ran. Race two algorithms on the same input, or a solution against brute
            force, and count the work each one does.
          </p>
          <ul className="mt-8 divide-y border-y text-sm">
            {visualizerPicks.map((v) => (
              <li key={v.href}>
                <Link href={v.href} className="flex items-center justify-between gap-3 py-2.5 hover:underline hover:underline-offset-4">
                  {v.label} <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/learn/dsa" className="mt-4 inline-flex items-center gap-1 text-sm font-medium hover:underline hover:underline-offset-4">
            All {VISUALIZER_COUNT} visualizers <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>

        <figure className="lg:col-span-8">
          <div className="rounded-lg border p-4 sm:p-6">
            <div className="flex h-56 items-end gap-1 sm:h-80 sm:gap-1.5" role="img" aria-label={`Bars for the values ${still.array.join(", ")}`}>
              {still.array.map((v, i) => (
                <span key={i} className={cn("mark flex-1", barClass[barState(i)])} style={{ height: `${(v / max) * 100}%` }} />
              ))}
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-label text-muted-foreground">
              {legend.map((l) => (
                <li key={l.state} className="inline-flex items-center gap-2">
                  <span className={cn("mark size-2.5", barClass[l.state])} aria-hidden /> {l.label}
                </li>
              ))}
            </ul>
          </div>
          <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm">
            <span className="text-muted-foreground">
              Quick sort on 16 values, step {stillIndex + 1} of {stillSteps.length}: {still.note}
            </span>
            <Link href="/learn/dsa/sorting/quick-sort" className="inline-flex items-center gap-1 font-medium hover:underline hover:underline-offset-4">
              Run it yourself <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </figcaption>
        </figure>
      </Container>
    </section>
  );
}

/* ---------- Everything else ---------- */

const features: { href: string; title: string; body: string }[] = [
  {
    href: HOW_IT_WORKS_PATH,
    title: "How it works",
    body: `Interactive explainers of ${concepts.map((c) => c.name.split(":")[0]).join(" and ")}: watch each message and task move.`,
  },
  { href: "/practice", title: "DSA sheets", body: "Blind 75, Grind 75 and more, with progress you tick off and problems you star to revisit." },
  { href: "/learn", title: "Articles", body: "Write-ups and case studies on how real software is designed, built and scaled." },
  {
    href: "/contribute",
    title: "Good first issues",
    body: "Beginner issues from projects that merged code in the last 90 days. Claimed issues are hidden.",
  },
  { href: "/jobs", title: "Jobs", body: "Tech roles in India and remote, checked daily on company career sites. You apply on the company's site." },
  { href: "/launchpad", title: "Launchpad", body: "Launch what you built to a weekly board and get upvotes and feedback from other engineers." },
];

function Features() {
  return (
    <section className="border-t">
      <Container className="py-16 sm:py-24">
        <h2 className="max-w-2xl text-title-sm sm:text-section">Everything else, free to browse without an account</h2>
        <ul className="mt-10 grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <li key={f.href} className="bg-background">
              <Link href={f.href} className="group flex h-full flex-col p-6 outline-none hover:bg-secondary focus-visible:bg-secondary">
                <h3 className="text-subheading group-hover:underline group-hover:underline-offset-4">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/* ---------- Live sections, ordered by stage ---------- */

/** The stage picker, then every live section in the order that fits the reader's stage. */
async function PersonalizedSections() {
  const stage = await getStage();
  return (
    <>
      <section className="border-t">
        <Container className="py-6">
          <StagePicker stage={stage} />
        </Container>
      </section>
      {homeSections(stage)
        .filter((key) => key !== "visualize")
        .map((key) => (
          <section key={key} className="border-t">
            <Container className="py-16 sm:py-20">
              <HomeSectionContent section={key} stage={stage} />
            </Container>
          </section>
        ))}
    </>
  );
}

const stageRoles: Record<Stage, string> = {
  intern: "internships",
  entry: "fresher roles",
  mid: "mid-level roles",
  senior: "senior roles",
};

function HomeSectionContent({ section, stage }: { section: Exclude<HomeSection, "visualize">; stage: Stage | null }) {
  switch (section) {
    case "learn":
      return (
        <>
          <SectionHeading
            title={stage === "mid" || stage === "senior" ? "How real systems are built" : "Worth reading this week"}
            description="Write-ups on how real software is designed, built and scaled."
            href="/learn"
            linkLabel="All articles"
          />
          <Suspense fallback={<LearnSkeleton />}>
            <LearnHighlights />
          </Suspense>
        </>
      );
    case "contribute": {
      // Experienced readers get issues where maintainers want real help, not first-timer tasks.
      const help = stage === "mid" || stage === "senior";
      return (
        <>
          <SectionHeading
            title={help ? "Open source that needs real help" : "Make your first open source pull request"}
            description={`${help ? "Help-wanted" : "Beginner"} issues from projects where someone merged code in the last 90 days. Issues already claimed are hidden.`}
            href={contributeHref({ kind: help ? "help" : "first" })}
            linkLabel={help ? "All help-wanted issues" : "All good first issues"}
          />
          <Suspense fallback={<ContributeSkeleton />}>
            <ContributeHighlights kind={help ? "help" : "first"} />
          </Suspense>
        </>
      );
    }
    case "jobs": {
      const roles = stage ? stageRoles[stage] : "roles";
      return (
        <>
          <SectionHeading
            title={`${stage ? roles[0].toUpperCase() + roles.slice(1) : "New roles"}, updated daily`}
            description="Engineering, data, design and product roles in India and remote. Apply directly on each company's site."
            href={stage ? jobsHref({ level: stage }) : "/jobs"}
            linkLabel={stage ? `All ${roles}` : "All jobs"}
          />
          <Suspense fallback={<JobListSkeleton rows={5} />}>
            <LatestJobs level={stage ?? undefined} />
          </Suspense>
        </>
      );
    }
    case "launchpad":
      return (
        <>
          <SectionHeading title="Launched by builders this week" href="/launchpad" linkLabel="All launches" />
          <Suspense fallback={<TrendingSkeleton />}>
            <TrendingLaunches />
          </Suspense>
        </>
      );
  }
}

/** Shown for the instant it takes to read the stage cookie. */
function HomeSectionsFallback() {
  return (
    <>
      <section className="border-t" aria-busy>
        <Container className="py-6">
          <div className="h-[4.5rem] sm:h-9" />
        </Container>
      </section>
      <section className="border-t" aria-hidden>
        <Container className="py-16 sm:py-20">
          <SkeletonText className="text-heading sm:text-title-sm" width="18rem" />
          <SkeletonText className="mt-2 text-base" width="28rem" />
          <div className="mt-8">
            <JobListSkeleton rows={4} />
          </div>
        </Container>
      </section>
    </>
  );
}

function SectionHeading({ title, description, href, linkLabel }: { title: string; description?: string; href: string; linkLabel: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="max-w-2xl">
        <h2 className="text-heading sm:text-title-sm">{title}</h2>
        {description ? <p className="mt-2 text-muted-foreground">{description}</p> : null}
      </div>
      <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium hover:underline hover:underline-offset-4">
        {linkLabel} <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}

function SplitList({ children }: { children: ReactNode }) {
  return <div className="grid gap-10 lg:grid-cols-12 lg:gap-6">{children}</div>;
}

/* Learn */

async function LearnHighlights() {
  await connection();
  const [articles, topics] = await Promise.all([getHighlightedArticles(6), getPublicTopics()]);

  if (articles.length === 0) {
    return <p className="text-sm text-muted-foreground">No articles are published yet. The DSA visualizer and sheets are open now.</p>;
  }

  const [spotlight, ...rest] = articles;
  return (
    <SplitList>
      <article className="group relative lg:col-span-7">
        <p className="text-label text-muted-foreground">
          <span className="font-medium text-foreground">{spotlight.topic.name}</span> · {articleByline(spotlight)}
        </p>
        <h3 className="mt-2 text-heading sm:text-title-sm">
          <ArticleLink article={spotlight} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
            {spotlight.title}
          </ArticleLink>
        </h3>
        {spotlight.summary ? <p className="mt-3 line-clamp-3 max-w-prose text-muted-foreground">{spotlight.summary}</p> : null}
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium">
          {spotlight.isLink ? "Read the original" : "Read the article"} <ArrowUpRight className="size-3.5" aria-hidden />
        </span>
      </article>
      <div className="lg:col-span-5">
        {rest.length ? (
          <ul className="divide-y border-y">
            {rest.map((a) => (
              <li key={a.id} className="group relative py-3">
                <p className="text-label text-muted-foreground">
                  {a.topic.name} · {articleByline(a)}
                </p>
                <h4 className="mt-0.5 leading-snug font-medium">
                  <ArticleLink article={a} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
                    {a.title}
                  </ArticleLink>
                </h4>
              </li>
            ))}
          </ul>
        ) : null}
        {topics.length > 1 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Browse by topic:{" "}
            {topics.map((t, i) => (
              <span key={t.slug}>
                {i > 0 ? ", " : null}
                <Link href={`/learn?topic=${t.slug}`} className="text-foreground underline underline-offset-4 hover:no-underline">
                  {t.name}
                </Link>{" "}
                <span className="tabular-nums">({t.articles})</span>
              </span>
            ))}
          </p>
        ) : null}
      </div>
    </SplitList>
  );
}

function LearnSkeleton() {
  return (
    <SplitList>
      <div className="lg:col-span-7" aria-hidden>
        <SkeletonText className="text-label" width="12rem" />
        <SkeletonText className="mt-2 text-heading sm:text-title-sm" lines={2} lastWidth="55%" />
        <SkeletonText className="mt-3" lines={2} lastWidth="70%" />
      </div>
      <div className="divide-y border-y lg:col-span-5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div key={i} className="py-3">
            <SkeletonText className="text-label" width="8rem" />
            <SkeletonText className="mt-0.5 leading-snug font-medium" width="85%" />
          </div>
        ))}
      </div>
    </SplitList>
  );
}

/* Contribute */

/** A handful of issues, one per repo so a single busy project can't fill the section. */
async function ContributeHighlights({ kind }: { kind: "first" | "help" }) {
  await connection();
  const { issues } = await getIssues({ kind, page: 1 });
  const seen = new Set<string>();
  const picks = issues.filter((i) => !seen.has(i.repoId) && seen.add(i.repoId)).slice(0, 5);
  const month = new Date().getMonth() + 1;
  const soon = programs.filter((p) => p.applyMonths.includes(month) || p.applyMonths.includes((month % 12) + 1)).slice(0, 4);
  const shownPrograms = soon.length ? soon : programs.slice(0, 4);

  return (
    <SplitList>
      <div className="lg:col-span-8">
        {picks.length ? (
          <ul className="divide-y border-y">
            {picks.map((i) => (
              <li key={i.id} className="group relative flex items-baseline gap-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-label text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {i.owner}/{i.repo}
                    </span>{" "}
                    · {compact.format(i.stars)} stars{i.language ? <> · {i.language}</> : null}
                  </p>
                  <h3 className="mt-0.5 leading-snug font-medium">
                    <a
                      href={i.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4"
                    >
                      {i.title}
                      <span className="sr-only"> (opens on GitHub)</span>
                    </a>
                  </h3>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No open issues right now. The list refreshes daily from GitHub.</p>
        )}
      </div>
      <div className="lg:col-span-4">
        <h3 className="text-label font-medium text-muted-foreground">{soon.length ? "Programs taking applications soon" : "Paid programs to know"}</h3>
        <ul className="mt-2 divide-y border-y">
          {shownPrograms.map((p) => (
            <li key={p.name} className="group relative py-3">
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-medium after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
                {p.name}
                <span className="sr-only"> (opens the official site)</span>
              </a>
              <p className="text-sm text-muted-foreground">{p.paid}</p>
            </li>
          ))}
        </ul>
        <Link href="/contribute/programs" className="mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline hover:underline-offset-4">
          All programs <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </SplitList>
  );
}

function ContributeSkeleton() {
  return (
    <SplitList>
      <div className="divide-y border-y lg:col-span-8" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="py-3">
            <SkeletonText className="text-label" width="14rem" />
            <SkeletonText className="mt-0.5 leading-snug font-medium" width={`${80 - (i % 3) * 15}%`} />
          </div>
        ))}
      </div>
      <div className="lg:col-span-4" aria-hidden>
        <SkeletonText className="text-label" width="12rem" />
        <div className="mt-2 divide-y border-y">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="py-3">
              <SkeletonText className="font-medium" width="55%" />
              <SkeletonText className="text-sm" width="40%" />
            </div>
          ))}
        </div>
      </div>
    </SplitList>
  );
}

/* Jobs */

/** The newest roles (featured first), same rows as /jobs. */
async function LatestJobs({ level }: { level?: Stage }) {
  // Rows show relative times ("3d ago"), so render per request.
  await connection();
  const atLevel = level ? (await getJobs({ page: 1, level })).jobs : [];
  // Never an empty preview: fall back to every level.
  const jobs = atLevel.length ? atLevel : (await getJobs({ page: 1 })).jobs;
  if (!jobs.length) return <p className="text-sm text-muted-foreground">No open roles right now. The list refreshes daily.</p>;
  return (
    <JobList>
      {jobs.slice(0, 5).map((j) => (
        <JobRow key={j.id} job={j} />
      ))}
    </JobList>
  );
}

/* Launchpad */

const launchRow = "group relative flex items-baseline gap-4 py-3";

async function TrendingLaunches() {
  await connection();
  const board = await getLeaderboard();
  const top = board.days
    .flatMap((d) => d.projects)
    .sort((a, b) => b.voteCount - a.voteCount)
    .slice(0, 6);
  const past = top.length ? [] : await getRecentPastLaunches();
  const shown = top.length ? top : past;

  return (
    <SplitList>
      <div className="lg:col-span-8">
        {top.length === 0 ? (
          <p className="mb-4 text-sm text-muted-foreground">
            Nothing launched this week yet.{shown.length ? " Recent launches:" : null}
          </p>
        ) : null}
        {shown.length ? (
          <ol className="divide-y border-y">
            {shown.map((p, i) => (
              <li key={p.id} className={launchRow}>
                {top.length ? <span className="w-5 shrink-0 text-sm text-muted-foreground tabular-nums">{i + 1}</span> : null}
                <div className="min-w-0 flex-1">
                  <Link href={`/p/${p.slug}`} prefetch className="font-medium after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
                    {p.name}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">
                    {top.length ? null : <>{formatLaunchDate(p.launchedAt)} · </>}
                    {p.tagline}
                  </p>
                </div>
                {p.voteCount >= 2 ? (
                  <span className="shrink-0 text-sm tabular-nums">
                    {p.voteCount} <span className="text-muted-foreground">upvotes</span>
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        ) : null}
      </div>
      <div className="lg:col-span-4">
        <h3 className="text-subheading">Shipped something?</h3>
        <p className="mt-2 text-sm text-muted-foreground">Launch it in two minutes and get feedback from other engineers.</p>
        <Link href="/launch" className={cn(buttonVariants({ size: "pill-sm", variant: "outline" }), "mt-4")}>
          Launch a project
        </Link>
      </div>
    </SplitList>
  );
}

function TrendingSkeleton() {
  return (
    <SplitList>
      <div className="divide-y border-y lg:col-span-8" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div key={i} className="py-3">
            <SkeletonText className="font-medium" width="30%" />
            <SkeletonText className="text-sm" width="65%" />
          </div>
        ))}
      </div>
      <div className="lg:col-span-4" aria-hidden>
        <SkeletonText className="text-subheading" width="12rem" />
        <SkeletonText className="mt-2 text-sm" lines={2} lastWidth="60%" />
      </div>
    </SplitList>
  );
}
