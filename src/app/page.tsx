import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, Briefcase, ChartNoAxesColumnIncreasing, ChevronUp, Code2, Cog, GitPullRequest, Rocket, Route, Star } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { ArticleLink, ArticleTags, articleByline } from "@/components/learn/article-card";
import { RoadmapCard, RoadmapCardSkeleton } from "@/components/roadmaps/roadmap-card";
import { compact } from "@/components/contribute/issue-row";
import { CompanyTile, JobListSkeleton, JobRow } from "@/components/jobs/job-row";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { StagePicker } from "@/components/stage-picker";
import { buttonVariants } from "@/components/ui/button";
import { contributeHref } from "@/lib/contribute/params";
import { getContributeStats, getIssues } from "@/lib/contribute/queries";
import { jobsHref } from "@/lib/jobs/params";
import { programs } from "@/lib/contribute/programs";
import { getJobs, getJobStats } from "@/lib/jobs/queries";
import { getLeaderboard, getRecentPastLaunches } from "@/lib/launchpad/queries";
import { currentWeek, formatLaunchDate, launchpadHref } from "@/lib/launchpad/weeks";
import { getHighlightedArticles, getPublicTopics, type ArticleSummary } from "@/lib/learn/queries";
import { getPublishedRoadmaps } from "@/lib/roadmaps/queries";
import { mazeAlgorithms } from "@/lib/dsa/maze/content";
import { pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { problemCategories } from "@/lib/dsa/problems/content";
import { searchingAlgorithms } from "@/lib/dsa/searching/content";
import { sortingAlgorithms } from "@/lib/dsa/sorting/content";
import { concepts, HOW_IT_WORKS_PATH } from "@/lib/internals/content";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/site";
import { getStage, homeSections, type HomeSection, type Stage } from "@/lib/stage";
import { cn } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  ...pageMetadata({ title: SITE_NAME, description: SITE_DESCRIPTION, path: "/" }),
  // 61 characters: fits the ~70 search engines show.
  title: { absolute: `${SITE_NAME}: DSA Visualizer, DSA Sheets, Roadmaps & Jobs` },
};

// Public landing page: no sign-in required. Static parts prerender into the shell;
// live sections stream in from cached queries. Only shows what is live today, and
// each section adapts its layout to how much content exists (no half-empty grids).

export default function LandingPage() {
  return (
    <>
      <Hero />

      <Container>
        <Eyebrow>What&apos;s here</Eyebrow>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Pillar
            icon={ChartNoAxesColumnIncreasing}
            title="DSA visualizer"
            body={`${VISUALIZER_COUNT} algorithms and interview problems you can watch run step by step, with synced pseudocode and race mode.`}
            href="/learn/dsa"
            cta="Watch an algorithm run"
          />
          <Pillar
            icon={Cog}
            title="How it works"
            body="Interactive explainers of what runs under the hood: the JavaScript event loop and Kafka. Step through them or build your own."
            href={HOW_IT_WORKS_PATH}
            cta="See it under the hood"
          />
          <Pillar
            icon={BookOpen}
            title="Learn"
            body="Fundamentals and production case studies, written for engineers who want the details."
            href="/learn"
            cta="Browse articles"
          />
          <Pillar
            icon={Route}
            title="Roadmaps"
            body="DSA, backend, frontend, system design and AI engineering paths, step by step, with progress you can tick off."
            href="/roadmaps"
            cta="Pick a roadmap"
          />
          <Pillar
            icon={Code2}
            title="Practice"
            body="Curated DSA sheets like Blind 75. Tick off what you've solved and star problems to revisit."
            href="/practice"
            cta="Start practising"
          />
          <Pillar
            icon={GitPullRequest}
            title="Contribute"
            body="Good first issues from open source projects that are actually maintained, plus GSoC, Outreachy and more."
            href="/contribute"
            cta="Find your first issue"
          />
          <Pillar
            icon={Rocket}
            title="Launchpad"
            body="Ship a project and get upvotes and real feedback from other engineers. Each week, Sunday through Saturday, has its own board."
            href="/launchpad"
            cta="See this week's launches"
          />
          <Pillar
            icon={Briefcase}
            title="Jobs"
            body="Tech roles in India and remote from top companies and startups, from internships to senior. Updated daily."
            href="/jobs"
            cta="Browse open roles"
          />
        </div>
      </Container>

      {/* Ordered by the reader's stage (a cookie), so this part renders per request. */}
      <Suspense fallback={<HomeSectionsFallback />}>
        <PersonalizedSections />
      </Suspense>

      <Container className="pt-20">
        <div className="relative overflow-hidden rounded-2xl border bg-foreground px-6 py-14 text-background sm:px-12">
          <div className="bg-dot-grid absolute inset-0 opacity-20" aria-hidden />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Shipped something?</h2>
              <p className="max-w-xl text-background/70">
                Launch it today. It takes two minutes, builders are waiting to try it, and open source projects can list their
                good first issues to find contributors.
              </p>
            </div>
            <Link href="/launch" className={cn(buttonVariants({ size: "lg" }), "bg-background text-foreground hover:bg-background/90")}>
              Launch a project <ArrowRight />
            </Link>
          </div>
        </div>
      </Container>
    </>
  );
}

/** The stage picker, then every section in the order that fits the reader's stage. */
async function PersonalizedSections() {
  const stage = await getStage();
  return (
    <>
      <Container className="pt-10">
        <StagePicker stage={stage} />
      </Container>
      {homeSections(stage).map((key, i) => (
        <Band key={key} tinted={i % 2 === 1}>
          <HomeSectionContent section={key} stage={stage} />
        </Band>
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

/** Sections alternate plain and tinted by position, so any order keeps the rhythm. */
function Band({ tinted, children }: { tinted: boolean; children: ReactNode }) {
  if (!tinted) return <Container className="pt-20">{children}</Container>;
  return (
    <section className="mt-20 border-y bg-muted/30">
      <Container className="py-20">{children}</Container>
    </section>
  );
}

function HomeSectionContent({ section, stage }: { section: HomeSection; stage: Stage | null }) {
  switch (section) {
    case "visualize":
      return <SeeItRun />;
    case "learn":
      return (
        <>
          <SectionHeading
            eyebrow="Learn"
            title={stage === "mid" || stage === "senior" ? "How real systems are built" : "Start reading"}
            description="In-depth write-ups on how real software is designed, built and scaled."
            href="/learn"
            linkLabel="All articles"
          />
          <Suspense fallback={<LearnSkeleton />}>
            <LearnHighlights />
          </Suspense>
        </>
      );
    case "roadmaps":
      return (
        <>
          <SectionHeading
            eyebrow="Roadmaps"
            title="Know what to learn next"
            description="Step-by-step paths from fundamentals to production."
            href="/roadmaps"
            linkLabel="All roadmaps"
          />
          <Suspense fallback={<RoadmapHighlightsSkeleton />}>
            <RoadmapHighlights />
          </Suspense>
        </>
      );
    case "contribute": {
      // Experienced readers get issues where maintainers want real help, not first-timer tasks.
      const help = stage === "mid" || stage === "senior";
      return (
        <>
          <SectionHeading
            eyebrow="Contribute"
            title={help ? "Open source that needs real help" : "Make your first open source PR"}
            description={
              help
                ? "Help-wanted issues from projects where someone merged code in the last 90 days. Issues already claimed are hidden."
                : "Beginner issues from projects where someone merged code in the last 90 days. Issues already claimed are hidden."
            }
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
            eyebrow="Jobs"
            title={`${stage ? roles[0].toUpperCase() + roles.slice(1) : "Fresh roles"}, updated daily`}
            description="Engineering, data, design and product roles in India and remote. Apply directly on each company's site."
            href={stage ? jobsHref({ level: stage }) : "/jobs"}
            linkLabel={stage ? `All ${roles}` : "All jobs"}
          />
          <Suspense fallback={<div className="mt-8"><JobListSkeleton rows={5} /></div>}>
            <LatestJobs level={stage ?? undefined} />
          </Suspense>
        </>
      );
    }
    case "launchpad":
      return (
        <>
          <SectionHeading eyebrow="Launchpad" title="Trending this week" href="/launchpad" linkLabel="All launches" />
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
    <Container className="pt-10" aria-busy>
      <Skeleton className="h-14 rounded-xl" />
      <div className="mt-20 space-y-4">
        <SkeletonText className="text-3xl font-semibold" width="18rem" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </Container>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="bg-dot-grid mask-fade-b absolute inset-0" aria-hidden />
      <Container className="relative pt-20 pb-14 sm:pt-28 sm:pb-16">
        <div className="max-w-3xl space-y-6">
          <Eyebrow>For engineers who ship</Eyebrow>
          <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
            Learn, build, contribute. <span className="text-brand">Get hired.</span>
          </h1>
          <p className="max-w-xl text-lg text-pretty text-muted-foreground">
            Watch algorithms run step by step, follow a roadmap, practise DSA, see how JavaScript works under the hood,
            make your first open source contribution, launch your projects and find your next role. All in one place, free.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/learn/dsa" className={buttonVariants({ size: "lg" })}>
              Explore the DSA visualizer <ArrowRight />
            </Link>
            <Link href="/roadmaps" className={buttonVariants({ size: "lg", variant: "outline" })}>
              Pick a roadmap
            </Link>
          </div>
          <Suspense fallback={<HeroStatsSkeleton />}>
            <HeroStats />
          </Suspense>
        </div>
      </Container>
    </section>
  );
}

/** Every interactive DSA page: algorithm visualizers plus visualized interview problems. */
const VISUALIZER_COUNT =
  sortingAlgorithms.length +
  searchingAlgorithms.length +
  pathfindingAlgorithms.length +
  mazeAlgorithms.length +
  problemCategories.reduce((n, c) => n + c.problems.length, 0);

/** Popular visualizer pages, linked straight from the landing page. */
const visualizerPicks = [
  { href: "/learn/dsa/pathfinding/a-star", label: "A* vs Dijkstra on a maze you draw" },
  { href: "/learn/dsa/sorting/merge-sort", label: "Merge sort" },
  { href: "/learn/dsa/searching/binary-search", label: "Binary search, including lower bound" },
  { href: "/learn/dsa/arrays-hashing/two-sum", label: "Two Sum" },
  { href: "/learn/dsa/grid-graphs/number-of-islands", label: "Number of Islands" },
  { href: "/learn/dsa/dynamic-programming/coin-change", label: "Coin Change: DP vs plain recursion" },
];

/** A frozen event-loop moment for the explainer card. */
const loopLanes: { lane: string; chips: [label: string, tone: string][] }[] = [
  { lane: "Call stack", chips: [["main()", "bg-muted text-foreground"]] },
  {
    lane: "Microtasks",
    chips: [
      [".then", "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"],
      ["await", "bg-teal-500/15 text-teal-800 dark:text-teal-300"],
    ],
  },
  {
    lane: "Tasks",
    chips: [
      ["setTimeout", "bg-amber-500/15 text-amber-800 dark:text-amber-300"],
      ["click", "bg-violet-500/15 text-violet-800 dark:text-violet-300"],
    ],
  },
];

const BAR_HEIGHTS = [38, 72, 21, 55, 30, 64, 45, 80, 26, 50, 84, 88];

/** Interactive pages: the strongest reason to visit, so they get their own section. */
function SeeItRun() {
  const eventLoop = concepts[0];
  return (
    <>
      <SectionHeading
        eyebrow="Interactive"
        title="Don't just read it. Watch it run."
        description="Step through algorithms and runtimes one action at a time, with the code highlighted as it executes."
        href="/learn/dsa"
        linkLabel="All visualizers"
      />
      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col rounded-2xl border bg-background p-6 sm:p-8">
          <div className="flex h-28 items-end gap-1.5" aria-hidden>
            {BAR_HEIGHTS.map((h, i) => (
              <span
                key={i}
                className={cn(
                  "flex-1 rounded-t-md",
                  i >= 9 ? "bg-emerald-500/80" : i === 3 || i === 4 ? "bg-amber-400" : i === 7 ? "bg-brand" : "bg-muted-foreground/20",
                )}
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
          <h3 className="mt-6 text-xl font-semibold tracking-tight">
            <Link href="/learn/dsa" className="hover:text-brand">
              DSA visualizer
            </Link>
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {VISUALIZER_COUNT} sorting, searching, pathfinding, graph, tree and DP pages. Race algorithms against each other, or against
            brute force, and see why one wins.
          </p>
          <ul className="mt-5 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {visualizerPicks.map((v) => (
              <li key={v.href}>
                <Link href={v.href} className="group inline-flex items-center gap-1.5 hover:text-brand">
                  <ArrowRight className="size-3.5 text-muted-foreground group-hover:text-brand" aria-hidden />
                  {v.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {eventLoop ? (
          <Link
            href={`${HOW_IT_WORKS_PATH}/${eventLoop.slug}`}
            className="group flex flex-col rounded-2xl border bg-background p-6 transition-colors hover:border-foreground/25 sm:p-8"
          >
            <div className="space-y-2.5 font-mono text-xs" aria-hidden>
              {loopLanes.map(({ lane, chips }) => (
                <div key={lane} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 font-sans text-muted-foreground">{lane}</span>
                  {chips.map(([label, tone]) => (
                    <span key={label} className={cn("rounded-md px-2 py-1", tone)}>
                      {label}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-6 font-mono text-[11px] tracking-wider text-brand uppercase">How it works</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight group-hover:text-brand">The {eventLoop.name}</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Why does a promise beat setTimeout(0)? Watch the call stack, Web APIs and both queues, or build your own snippet
              from blocks.
            </p>
            <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-medium group-hover:text-brand">
              Open the explainer <ArrowRight className="size-3.5" />
            </span>
          </Link>
        ) : null}
      </div>
    </>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  linkLabel,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="max-w-2xl space-y-2">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="text-3xl font-semibold tracking-tight">{title}</h2>
        {description ? <p className="text-muted-foreground">{description}</p> : null}
      </div>
      <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        {linkLabel} <ArrowRight className="size-3.5" />
      </Link>
    </div>
  );
}

function Pillar({ icon: Icon, title, body, href, cta }: { icon: typeof Rocket; title: string; body: string; href: string; cta: string }) {
  return (
    <Link href={href} className="group flex flex-col rounded-xl border bg-background p-5 transition-colors hover:border-foreground/25">
      <div className="flex items-center gap-3">
        <span className="grid size-8 place-items-center rounded-lg border">
          <Icon className="size-4" />
        </span>
        <h3 className="font-semibold">{title}</h3>
      </div>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p>
      <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium group-hover:text-brand">
        {cta} <ArrowRight className="size-3.5" />
      </span>
    </Link>
  );
}

async function LearnHighlights() {
  await connection();
  const [articles, topics] = await Promise.all([getHighlightedArticles(6), getPublicTopics()]);

  if (articles.length === 0) {
    return (
      <div className="mt-10 rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
        The first articles are on their way.
      </div>
    );
  }

  const [spotlight, ...rest] = articles;
  return (
    <div className="mt-10 space-y-6">
      {topics.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {topics.map((t) => (
            <Link
              key={t.slug}
              href={`/learn?topic=${t.slug}`}
              className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-sm hover:border-foreground/40"
            >
              {t.name}
              <span className="font-mono text-xs text-muted-foreground">{t.articles}</span>
            </Link>
          ))}
        </div>
      ) : null}
      {/* Spotlight plus a side list: fills the width whether there are 2 articles or 6. */}
      <div className={cn("grid gap-6", rest.length > 0 && "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]")}>
        <SpotlightCard article={spotlight} />
        {rest.length > 0 ? (
          <div className="flex flex-col rounded-2xl border bg-background">
            <p className="border-b px-5 py-3 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
              {rest.length === 1 ? "Also read" : "More to read"}
            </p>
            <ul className="divide-y">
              {rest.map((a) => (
                <CompactArticle key={a.id} article={a} expanded={rest.length === 1} />
              ))}
            </ul>
            <Link
              href="/learn"
              className="mt-auto inline-flex items-center gap-1 border-t px-5 py-3 text-sm text-muted-foreground hover:text-foreground"
            >
              All articles <ArrowRight className="size-3.5" />
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SpotlightCard({ article }: { article: ArticleSummary }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border bg-background p-6 transition-colors hover:border-foreground/25 sm:p-10">
      <div className="bg-dot-grid absolute inset-x-0 top-0 h-24 opacity-50 mask-[linear-gradient(to_bottom,black,transparent)]" aria-hidden />
      <div className="relative flex flex-1 flex-col">
        <div className="flex items-center gap-2 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
          <span className="text-brand">{article.topic.name}</span>
          <span aria-hidden>·</span>
          <span>{articleByline(article)}</span>
        </div>
        <h3 className="mt-4 text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          <ArticleLink article={article} className="after:absolute after:inset-0">
            {article.title}
          </ArticleLink>
        </h3>
        {article.summary ? <p className="mt-4 max-w-2xl text-pretty text-muted-foreground">{article.summary}</p> : null}
        <ArticleTags tags={article.tags} className="mt-5" />
        <span className="mt-auto inline-flex items-center gap-1 pt-8 text-sm font-medium group-hover:text-brand">
          {article.isLink ? "Read the original" : "Read the article"} <ArrowUpRight className="size-4" />
        </span>
      </div>
    </article>
  );
}

function CompactArticle({ article, expanded = false }: { article: ArticleSummary; expanded?: boolean }) {
  return (
    <li className={cn("group relative px-5 py-4 hover:bg-muted/40", expanded && "py-6")}>
      <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
        <span className="text-brand">{article.topic.name}</span> · {articleByline(article)}
      </p>
      <h4 className={cn("mt-1.5 leading-snug font-medium text-balance group-hover:text-brand", expanded && "text-xl font-semibold tracking-tight")}>
        <ArticleLink article={article} className="after:absolute after:inset-0">
          {article.title}
        </ArticleLink>
      </h4>
      {article.summary ? (
        <p className={cn("mt-1 text-sm text-muted-foreground", expanded ? "mt-3 line-clamp-6 text-base" : "line-clamp-2")}>{article.summary}</p>
      ) : null}
      {expanded ? <ArticleTags tags={article.tags} className="mt-4" /> : null}
    </li>
  );
}

/** Mirrors LearnHighlights: spotlight card plus the side list. */
function LearnSkeleton() {
  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" aria-busy>
      <div className="flex flex-col rounded-2xl border bg-background p-6 sm:p-10" aria-hidden>
        <SkeletonText className="font-mono text-[11px]" width="14rem" />
        <SkeletonText className="mt-4 text-2xl leading-tight font-semibold tracking-tight sm:text-4xl" lines={2} lastWidth="50%" />
        <SkeletonText className="mt-4 max-w-2xl" lines={2} lastWidth="70%" />
        <SkeletonText className="mt-auto pt-8 text-sm" width="8rem" />
      </div>
      <div className="flex flex-col rounded-2xl border bg-background" aria-hidden>
        <p className="border-b px-5 py-3 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">More to read</p>
        <div className="divide-y">
          {[0, 1].map((i) => (
            <div key={i} className="px-5 py-4">
              <SkeletonText className="font-mono text-[11px]" width="10rem" />
              <SkeletonText className="mt-1.5 leading-snug font-medium" width="80%" />
              <SkeletonText className="mt-1 text-sm" lines={2} lastWidth="60%" />
            </div>
          ))}
        </div>
        <SkeletonText className="mt-auto border-t px-5 py-3 text-sm" width="6rem" />
      </div>
    </div>
  );
}

function RoadmapHighlightsSkeleton() {
  return (
    <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy>
      {[0, 1, 2].map((i) => (
        <RoadmapCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Mirrors TrendingLaunches' cards. */
function TrendingSkeleton() {
  return (
    <ol className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-2" aria-busy>
      {[0, 1].map((i) => (
        <li key={i} aria-hidden className="flex items-center gap-4 rounded-xl border bg-background p-4">
          <span className="w-4" />
          <div className="min-w-0 flex-1">
            <SkeletonText className="font-medium" width="35%" />
            <SkeletonText className="text-sm" width="70%" />
          </div>
          <span className="rounded-md border px-2 py-1 font-mono text-xs">
            <span className="invisible">^ 00</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Hidden entirely until at least one roadmap is published. Featured first, at most six. */
async function RoadmapHighlights() {
  await connection();
  const roadmaps = await getPublishedRoadmaps(6);
  if (roadmaps.length === 0) return null;
  return (
    <ul className={cn("mt-10 grid gap-4 sm:grid-cols-2", roadmaps.length > 2 && "lg:grid-cols-3")}>
      {roadmaps.map((r) => (
        <li key={r.id}>
          <RoadmapCard roadmap={r} />
        </li>
      ))}
    </ul>
  );
}

async function TrendingLaunches() {
  await connection();
  const board = await getLeaderboard();
  const top = board.days
    .flatMap((d) => d.projects)
    .sort((a, b) => b.voteCount - a.voteCount)
    .slice(0, 6);

  if (top.length === 0) {
    const past = await getRecentPastLaunches();
    return (
      <div className="mt-8 space-y-8">
        <div className="rounded-xl border border-dashed p-8 text-center text-sm">
          <p className="text-muted-foreground">No launches yet this week.</p>
          <Link href="/launch" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>
            Be the first to launch
          </Link>
        </div>
        {past.length > 0 ? (
          <div>
            <h3 className="font-mono text-xs font-medium tracking-widest text-muted-foreground uppercase">Recent launches</h3>
            <ol className={cn("mt-4 grid grid-cols-1 gap-3", past.length > 1 && "md:grid-cols-2")}>
              {past.map((p) => (
                <li key={p.id} className="relative flex items-center gap-4 rounded-xl border bg-background p-4 transition-colors hover:border-foreground/25">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={launchpadHref(currentWeek(p.launchedAt).key, board.currentKey)}
                      prefetch={true}
                      className="relative z-10 text-xs text-muted-foreground hover:text-foreground"
                    >
                      {formatLaunchDate(p.launchedAt)}
                    </Link>
                    <Link href={`/p/${p.slug}`} prefetch className="block font-medium after:absolute after:inset-0">
                      {p.name}
                    </Link>
                    <p className="truncate text-sm text-muted-foreground">{p.tagline}</p>
                  </div>
                  <span className="flex items-center gap-0.5 rounded-md border px-2 py-1 font-mono text-xs tabular-nums">
                    <ChevronUp className="size-3.5" /> {p.voteCount}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <ol className={cn("mt-8 grid grid-cols-1 gap-3", top.length > 1 && "md:grid-cols-2")}>
      {top.map((p, i) => (
        <li key={p.id} className="relative flex items-center gap-4 rounded-xl border bg-background p-4 transition-colors hover:border-foreground/25">
          <span className="w-4 font-mono text-xs text-muted-foreground">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <Link href={`/p/${p.slug}`} prefetch className="font-medium after:absolute after:inset-0">
              {p.name}
            </Link>
            <p className="truncate text-sm text-muted-foreground">{p.tagline}</p>
          </div>
          <span className="flex items-center gap-0.5 rounded-md border px-2 py-1 font-mono text-xs tabular-nums">
            <ChevronUp className="size-3.5" /> {p.voteCount}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Live counts under the hero; each links to its section. Hidden until there's something to count. */
async function HeroStats() {
  const [jobs, contribute, roadmaps] = await Promise.all([getJobStats(), getContributeStats(), getPublishedRoadmaps()]);
  const items = [
    { href: "/learn/dsa", value: VISUALIZER_COUNT, label: "interactive visualizers" },
    roadmaps.length ? { href: "/roadmaps", value: roadmaps.length, label: roadmaps.length === 1 ? "roadmap" : "roadmaps" } : null,
    jobs.open ? { href: "/jobs", value: jobs.open, label: "open roles" } : null,
    contribute.open ? { href: "/contribute", value: contribute.open, label: "good first issues" } : null,
  ].filter((i) => i !== null);
  if (!items.length) return null;
  return (
    <ul className="flex flex-wrap items-center gap-2 pt-2 text-sm">
      {items.map((i) => (
        <li key={i.href}>
          <Link href={i.href} className="group inline-flex items-center gap-1.5 rounded-full border bg-background/80 px-3 py-1 hover:border-foreground/40">
            <span className="font-semibold tabular-nums">{i.value.toLocaleString("en-IN")}</span>
            <span className="text-muted-foreground group-hover:text-foreground">{i.label}</span>
            <ArrowRight className="size-3 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5 px-1 text-muted-foreground">
        <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden /> Updated daily
      </li>
    </ul>
  );
}

function HeroStatsSkeleton() {
  return (
    <ul className="flex flex-wrap items-center gap-2 pt-2 text-sm" aria-hidden>
      {["11rem", "6rem", "8rem", "10rem"].map((w) => (
        <li key={w} className="rounded-full border px-3 py-1">
          <SkeletonText as="span" className="block" width={w} />
        </li>
      ))}
    </ul>
  );
}

/** A handful of good first issues, one per repo so a single busy project can't fill the section. */
async function ContributeHighlights({ kind }: { kind: "first" | "help" }) {
  await connection();
  const { issues } = await getIssues({ kind, page: 1 });
  const seen = new Set<string>();
  const picks = issues.filter((i) => !seen.has(i.repoId) && seen.add(i.repoId)).slice(0, 4);
  const month = new Date().getMonth() + 1;
  const soon = programs.filter((p) => p.applyMonths.includes(month) || p.applyMonths.includes((month % 12) + 1)).slice(0, 3);
  const shownPrograms = soon.length ? soon : programs.slice(0, 3);

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      {picks.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {picks.map((i) => (
            <li key={i.id} className="group relative flex flex-col rounded-xl border bg-background p-4 transition-colors hover:border-foreground/25">
              <div className="flex items-center gap-3">
                <CompanyTile name={i.owner} className="size-8 rounded-lg text-sm" />
                <div className="min-w-0 text-sm">
                  <p className="truncate font-medium">
                    {i.owner}/{i.repo}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Star className="size-3" aria-hidden />
                    <span className="sr-only">Stars:</span> {compact.format(i.stars)}
                    {i.language ? <> · {i.language}</> : null}
                  </p>
                </div>
              </div>
              <h3 className="mt-3 line-clamp-2 leading-snug font-medium text-pretty group-hover:text-brand">
                <a href={i.url} target="_blank" rel="noopener noreferrer" className="after:absolute after:inset-0">
                  {i.title}
                  <span className="sr-only"> (opens on GitHub)</span>
                </a>
              </h3>
              <span className="mt-auto inline-flex items-center gap-1 pt-3 text-xs text-muted-foreground group-hover:text-foreground">
                View issue <ArrowUpRight className="size-3.5" aria-hidden />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid place-items-center rounded-xl border border-dashed bg-background p-10 text-center text-sm text-muted-foreground">
          Fresh issues are on their way.
        </div>
      )}
      <div className="flex flex-col rounded-2xl border bg-background">
        <p className="border-b px-5 py-3 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
          {soon.length ? "Programs applying soon" : "Programs to know"}
        </p>
        <ul className="divide-y">
          {shownPrograms.map((p) => (
            <li key={p.name} className="group relative px-5 py-3.5 hover:bg-muted/40">
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-medium after:absolute after:inset-0 group-hover:text-brand">
                {p.name}
                <span className="sr-only"> (opens the official site)</span>
              </a>
              <p className="text-sm text-muted-foreground">{p.paid}</p>
            </li>
          ))}
        </ul>
        <Link
          href="/contribute/programs"
          className="mt-auto inline-flex items-center gap-1 border-t px-5 py-3 text-sm text-muted-foreground hover:text-foreground"
        >
          All programs <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}

/** Mirrors ContributeHighlights' grid. */
function ContributeSkeleton() {
  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" aria-busy>
      <div className="grid gap-3 sm:grid-cols-2" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border bg-background p-4">
            <SkeletonText className="text-sm" width="60%" />
            <SkeletonText className="mt-3 leading-snug font-medium" lines={2} lastWidth="55%" />
            <SkeletonText className="pt-3 text-xs" width="5rem" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border bg-background" aria-hidden>
        <p className="border-b px-5 py-3 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">Programs</p>
        {[0, 1, 2].map((i) => (
          <div key={i} className="border-b px-5 py-3.5 last:border-b-0">
            <SkeletonText className="font-medium" width="55%" />
            <SkeletonText className="text-sm" width="40%" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The newest roles (featured first), same rows as /jobs. */
async function LatestJobs({ level }: { level?: Stage }) {
  // Rows show relative times ("3d ago"), so render per request.
  await connection();
  const atLevel = level ? (await getJobs({ page: 1, level })).jobs : [];
  // Never an empty preview: fall back to every level.
  const jobs = atLevel.length ? atLevel : (await getJobs({ page: 1 })).jobs;
  if (!jobs.length) return null;
  return (
    <ul className="mt-8 divide-y overflow-hidden rounded-2xl border">
      {jobs.slice(0, 5).map((j) => (
        <JobRow key={j.id} job={j} />
      ))}
    </ul>
  );
}
