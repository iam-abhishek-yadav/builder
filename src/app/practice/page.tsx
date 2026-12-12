import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/container";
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
          <h1 className="text-title-sm sm:text-title">DSA sheets</h1>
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
    <ul className="mt-8 divide-y border-y" aria-busy>
      {[0, 1].map((i) => (
        <li key={i} aria-hidden className="grid gap-6 py-8 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-7">
            <SkeletonText className="text-heading" width="30%" />
            <SkeletonText className="mt-1 text-label" width="10rem" />
            <SkeletonText className="mt-3" lines={3} lastWidth="55%" />
            <SkeletonText className="mt-3 text-sm" width="80%" />
          </div>
          <div className="lg:col-span-5 lg:pt-2">
            <SkeletonText className="text-label" width="6rem" />
            <div className="mt-2 h-3 animate-pulse bg-muted" />
            <SkeletonText className="mt-2 text-sm" width="12rem" />
            <SkeletonText className="mt-4 text-sm" width="6rem" />
          </div>
        </li>
      ))}
    </ul>
  );
}

async function SheetList() {
  const user = await getCurrentUser();
  const sheets = await getPublishedSheets();
  if (sheets.length === 0) {
    return <p className="mt-8 text-muted-foreground">No sheets are published yet.</p>;
  }
  const states = user ? await getProblemStates(user.id) : {};
  return (
    <ul className="mt-8 divide-y border-y">
      {sheets.map((s) => {
        const solved = s.keys.filter((k) => states[k]?.solvedAt).length;
        const mix = [
          { label: "easy", n: s.byDifficulty.easy, className: "bg-foreground/20" },
          { label: "medium", n: s.byDifficulty.medium, className: "bg-foreground/50" },
          { label: "hard", n: s.byDifficulty.hard, className: "bg-foreground" },
        ];
        return (
          <li key={s.id} className="group relative grid gap-6 py-8 lg:grid-cols-12 lg:gap-6">
            <div className="lg:col-span-7">
              <h2 className="text-heading">
                <Link href={`/practice/${s.slug}`} prefetch className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
                  {s.title}
                </Link>
              </h2>
              <p className="mt-1 text-label text-muted-foreground">
                {s.total} problems · {s.topicNames.length} topics
              </p>
              <p className="mt-3 max-w-prose text-muted-foreground">{s.summary}</p>
              <p className="mt-3 text-sm text-muted-foreground">{s.topicNames.join(", ")}</p>
            </div>
            <div className="lg:col-span-5 lg:pt-2">
              <p className="text-label font-medium text-muted-foreground">Difficulty mix</p>
              {/* One bar per sheet on the same scale (share of the sheet's problems). */}
              <div className="mt-2 flex h-3 gap-px" role="img" aria-label={mix.map((m) => `${m.n} ${m.label}`).join(", ")}>
                {mix.map((m) => (
                  <span key={m.label} className={`mark ${m.className}`} style={{ width: `${(m.n / s.total) * 100}%` }} />
                ))}
              </div>
              <p className="mt-2 text-sm tabular-nums">
                {mix.map((m, i) => (
                  <span key={m.label}>
                    {i > 0 ? <span className="text-muted-foreground"> · </span> : null}
                    {m.n} <span className="text-muted-foreground">{m.label}</span>
                  </span>
                ))}
              </p>
              {user ? (
                <p className="mt-4 text-sm tabular-nums">
                  {solved} of {s.total} <span className="text-muted-foreground">solved by you</span>
                </p>
              ) : null}
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium">
                Open sheet <ArrowRight className="size-3.5" aria-hidden />
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
