import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Container, Eyebrow } from "@/components/container";
import { EmptyWeek } from "@/components/launchpad/empty-week";
import { ProjectListSkeleton, ProjectRow } from "@/components/launchpad/project-row";
import { WeekNav } from "@/components/launchpad/week-nav";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { getEarliestWeekKey, getLeaderboard, getRecentPastLaunches, getViewerState, type ProjectSummary } from "@/lib/launchpad/queries";
import { currentWeek, formatLaunchDay, isoDate, launchpadHref, weekDays, weekFromKey } from "@/lib/launchpad/weeks";
import { pageMetadata } from "@/lib/seo/metadata";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = pageMetadata({
  title: "Launchpad: Weekly Launches by Indie Builders",
  socialTitle: "Launchpad",
  description:
    "Projects launched each week, Sunday through Saturday, ranked by the builder community. Browse past weeks or launch yours.",
  path: "/launchpad",
});

export default function LaunchpadPage({ searchParams }: PageProps<"/launchpad">) {
  return (
    <Container narrow className="py-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Eyebrow>Launchpad</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Weekly launches</h1>
          <p className="max-w-xl text-pretty text-muted-foreground">
            A week runs Sunday through Saturday. Browse any week and upvote what builders shipped.
          </p>
        </div>
        <Link href="/launch" className={buttonVariants({ variant: "outline" })}>
          Launch yours
        </Link>
      </header>
      <Suspense fallback={<BoardFallback />}>
        <Board searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Board({ searchParams }: { searchParams: PageProps<"/launchpad">["searchParams"] }) {
  const { week: rawWeek } = await searchParams;
  const raw = (Array.isArray(rawWeek) ? rawWeek[0] : rawWeek)?.trim() || undefined;
  if (raw) {
    const parsed = weekFromKey(raw);
    // Mid-week dates snap to Sunday; anything else is not a week.
    if (!parsed || parsed.key !== raw) redirect(parsed ? `/launchpad?week=${parsed.key}` : "/launchpad");
  }

  const [board, earliestKey, user] = await Promise.all([
    getLeaderboard(raw),
    getEarliestWeekKey(),
    getCurrentUser(),
  ]);

  // The current week is the bare /launchpad URL. A future week resolves to that too.
  if (raw && board.weekKey === board.currentKey) redirect("/launchpad");
  if (raw && board.weekKey !== raw) redirect(launchpadHref(board.weekKey, board.currentKey));

  const dates = weekDays(board.weekKey);
  const countByDay = new Map(board.days.map((d) => [d.day, d.projects.length]));
  const counts = dates.map((day) => countByDay.get(day) ?? 0);
  const ids = board.days.flatMap((d) => d.projects.map((p) => p.id));
  const isCurrent = board.weekKey === board.currentKey;
  const past = ids.length === 0 && isCurrent ? await getRecentPastLaunches() : [];
  const viewer = user ? await getViewerState(user.id, [...ids, ...past.map((p) => p.id)]) : { voted: [], bookmarked: [] };
  const voted = new Set(viewer.voted);

  return (
    <div className="space-y-8">
      <WeekNav
        selectedKey={board.weekKey}
        currentKey={board.currentKey}
        earliestKey={earliestKey}
        todayKey={board.todayKey}
        counts={counts}
      />
      {ids.length === 0 ? (
        <>
          <EmptyWeek weekKey={board.weekKey} currentKey={board.currentKey} todayKey={board.todayKey} />
          {past.length > 0 ? (
            <RecentLaunches projects={past} currentKey={board.currentKey} voted={voted} signedIn={Boolean(user)} />
          ) : null}
        </>
      ) : (
        <div className="space-y-10">
          {board.days.map(({ day, label, projects }) => (
            <section key={day} id={`day-${day}`} className="scroll-mt-20 space-y-2">
              <h2 className="px-3 font-mono text-xs font-medium tracking-widest text-muted-foreground uppercase">
                {label}
              </h2>
              <ol className="space-y-1">
                {projects.map((p, i) => (
                  <ProjectRow key={p.id} project={p} rank={i + 1} voted={voted.has(p.id)} signedIn={Boolean(user)} />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/** Past launches under an empty current week, newest day first. Each day links to its week. */
function RecentLaunches({
  projects,
  currentKey,
  voted,
  signedIn,
}: {
  projects: ProjectSummary[];
  currentKey: string;
  voted: Set<string>;
  signedIn: boolean;
}) {
  const days = new Map<string, { label: string; weekKey: string; projects: ProjectSummary[] }>();
  for (const project of projects) {
    const day = isoDate(project.launchedAt);
    const group = days.get(day);
    if (group) group.projects.push(project);
    else {
      days.set(day, {
        label: formatLaunchDay(project.launchedAt),
        weekKey: currentWeek(project.launchedAt).key,
        projects: [project],
      });
    }
  }

  return (
    <section className="space-y-8">
      <h2 className="px-3 font-mono text-xs font-medium tracking-widest text-muted-foreground uppercase">Recent launches</h2>
      {[...days.values()].map((group) => (
        <div key={group.weekKey + group.label} className="space-y-2">
          <h3 className="px-3 font-mono text-xs font-medium tracking-widest text-muted-foreground uppercase">
            <Link
              href={launchpadHref(group.weekKey, currentKey)}
              prefetch={true}
              className="hover:text-foreground"
            >
              {group.label}
            </Link>
          </h3>
          <ol className="space-y-1">
            {group.projects.map((project) => (
              <ProjectRow key={project.id} project={project} voted={voted.has(project.id)} signedIn={signedIn} />
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}

function BoardFallback() {
  return (
    <div className="space-y-8" aria-busy>
      <div className="rounded-2xl border p-4">
        <div className="flex items-center gap-3">
          <Skeleton className="size-8 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2 text-center">
            <SkeletonText className="text-center font-mono text-[11px]" width="5rem" />
            <SkeletonText as="div" className="text-center text-sm font-semibold" width="14rem" />
          </div>
          <Skeleton className="size-8 shrink-0 rounded-lg" />
        </div>
      </div>
      <ProjectListSkeleton ranked />
    </div>
  );
}
