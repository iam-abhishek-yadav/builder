import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { LearnTabs } from "@/components/learn-tabs";
import { LeetCodeCard, LeetCodeCardSkeleton, LeetCodeUnavailable } from "@/components/practice/leetcode-card";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { buttonVariants } from "@/components/ui/button";
import { getLeetCodeStats } from "@/lib/leetcode/stats";
import { getProblemStates, getPublishedSheets } from "@/lib/practice/queries";
import { getCurrentUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "DSA Sheets: Blind 75, Grind 75 & More with Progress Tracking",
  socialTitle: "DSA sheets",
  description: "Curated DSA problem sheets like Blind 75 and Grind 75. Track what you've solved, star problems to revisit, and watch solutions visualized step by step.",
  path: "/practice",
});

export default function PracticePage() {
  return (
    <Container className="py-12">
      <LearnTabs active="/practice" />
      <header className="mt-8 border-b pb-8">
        <div className="max-w-2xl space-y-2">
          <Eyebrow>Learn</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">DSA sheets</h1>
          <p className="text-muted-foreground">
            Curated problem lists for interview prep. Solve them on LeetCode, tick them off here, and star the ones to
            revisit.
          </p>
        </div>
      </header>
      <Suspense fallback={null}>
        <MyLeetCode />
      </Suspense>
      <Suspense fallback={<SheetListSkeleton />}>
        <SheetList />
      </Suspense>
    </Container>
  );
}

/** The signed-in builder's own LeetCode stats, or a prompt to link them. Nothing for visitors. */
async function MyLeetCode() {
  const user = await getCurrentUser();
  if (!user) return null;
  if (!user.leetcodeUsername) {
    return (
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-5 text-sm">
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">See your LeetCode stats here.</span> Link your LeetCode username to
          show problems solved, ranking and contest rating.
        </p>
        <Link href="/settings/profile#leetcode" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Link LeetCode
        </Link>
      </div>
    );
  }
  // The LeetCode API is slow: hold the card's exact space while it answers.
  return (
    <section aria-label="Your LeetCode stats" className="mt-8">
      <Suspense fallback={<LeetCodeCardSkeleton wide />}>
        <MyLeetCodeCard username={user.leetcodeUsername} />
      </Suspense>
    </section>
  );
}

async function MyLeetCodeCard({ username }: { username: string }) {
  const stats = await getLeetCodeStats(username).catch(() => undefined);
  return stats ? <LeetCodeCard stats={stats} wide /> : <LeetCodeUnavailable username={username} />;
}

/** Mirrors SheetList's cards. */
function SheetListSkeleton() {
  return (
    <div className="space-y-4 pt-8" aria-busy>
      {[0, 1].map((i) => (
        <div
          key={i}
          aria-hidden
          className="grid gap-6 rounded-2xl border bg-card p-6 sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] lg:gap-12"
        >
          <div className="flex flex-col">
            <SkeletonText className="font-mono text-[11px]" width="12rem" />
            <SkeletonText className="mt-3 text-2xl font-semibold" width="40%" />
            <SkeletonText className="mt-3" lines={3} lastWidth="55%" />
            <SkeletonText className="mt-auto pt-6 text-sm" width="6rem" />
          </div>
          <div className="space-y-4">
            <div className="flex gap-2 text-center text-xs font-medium">
              {[0, 1, 2].map((j) => (
                <span key={j} className="flex-1 animate-pulse rounded-lg bg-muted py-2">
                  <span className="invisible">Easy 0</span>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["3rem", "3.5rem", "7rem", "3rem", "4rem", "4.5rem", "3rem"].map((w, j) => (
                <span key={j} className="rounded-full border px-2.5 py-0.5 text-xs">
                  <span className="invisible inline-block" style={{ width: w }}>
                    x
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

async function SheetList() {
  const user = await getCurrentUser();
  const sheets = await getPublishedSheets();
  if (sheets.length === 0) {
    return <div className="mt-8 rounded-xl border border-dashed p-12 text-center text-muted-foreground">The first sheets are on their way.</div>;
  }
  const states = user ? await getProblemStates(user.id) : {};
  return (
    <div className="space-y-4 pt-8">
      {sheets.map((s) => {
        const solved = s.keys.filter((k) => states[k]?.solvedAt).length;
        return (
          <article
            key={s.id}
            className="group relative grid gap-6 rounded-2xl border bg-card p-6 transition-colors hover:border-foreground/25 sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] lg:gap-12"
          >
            <div className="flex flex-col">
              <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                <span className="text-brand">Sheet</span> · {s.total} problems · {s.topicNames.length} topics
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight">
                <Link href={`/practice/${s.slug}`} prefetch className="after:absolute after:inset-0">
                  {s.title}
                </Link>
              </h2>
              <p className="mt-3 text-pretty text-muted-foreground">{s.summary}</p>
              <div className="mt-auto flex flex-wrap items-center gap-4 pt-6 text-sm">
                <span className="inline-flex items-center gap-1 font-medium group-hover:text-brand">
                  Open sheet <ArrowUpRight className="size-4" />
                </span>
                {user ? (
                  <span className="flex flex-1 items-center gap-2 text-xs text-muted-foreground">
                    <span className="h-1.5 max-w-40 flex-1 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${(solved / s.total) * 100}%` }} />
                    </span>
                    <span className="font-mono tabular-nums">
                      {solved}/{s.total} solved
                    </span>
                  </span>
                ) : null}
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex gap-2 text-center text-xs font-medium">
                <span className="flex-1 rounded-lg bg-emerald-600/10 py-2 text-emerald-700 dark:text-emerald-400">
                  Easy <span className="ml-1 font-mono">{s.byDifficulty.easy}</span>
                </span>
                <span className="flex-1 rounded-lg bg-amber-500/15 py-2 text-amber-800 dark:text-amber-400">
                  Medium <span className="ml-1 font-mono">{s.byDifficulty.medium}</span>
                </span>
                <span className="flex-1 rounded-lg bg-rose-600/10 py-2 text-rose-700 dark:text-rose-400">
                  Hard <span className="ml-1 font-mono">{s.byDifficulty.hard}</span>
                </span>
              </div>
              <ul className="flex flex-wrap gap-1.5">
                {s.topicNames.map((t) => (
                  <li key={t} className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        );
      })}
    </div>
  );
}
