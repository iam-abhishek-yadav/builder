import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SignInButton } from "@clerk/nextjs";
import { Bookmark, Star } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { ContributeTabs } from "@/components/contribute/contribute-tabs";
import { activityLabel, compact, IssueListSkeleton, IssueRow } from "@/components/contribute/issue-row";
import { MarkSeen } from "@/components/contribute/mark-seen";
import { SaveRepoButton, SavedReposProvider } from "@/components/contribute/save-repo";
import { SavedBadge } from "@/components/contribute/saved-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSavedFeed } from "@/lib/contribute/queries";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Saved repos · Contribute",
  description: "New beginner issues from the open source repos you follow.",
  robots: { index: false },
};

export default function SavedPage() {
  return (
    <Container className="py-12">
      <header className="max-w-2xl space-y-3">
        <Eyebrow>Contribute</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Your saved repos</h1>
        <p className="text-pretty text-muted-foreground">
          Follow the projects you want to contribute to. New beginner issues from them show up here, marked &ldquo;New for
          you&rdquo; until you&apos;ve seen them.
        </p>
      </header>
      <div className="mt-8">
        <ContributeTabs
          active="/contribute/saved"
          badge={
            <Suspense>
              <SavedBadge />
            </Suspense>
          }
        />
      </div>
      <Suspense fallback={<FeedSkeleton />}>
        <SavedFeed />
      </Suspense>
    </Container>
  );
}

async function SavedFeed() {
  const me = await getCurrentUser();
  if (!me) {
    return (
      <Empty title="Sign in to save repos" body="Save a repo from any issue, and its new beginner issues will collect here.">
        <SignInButton mode="modal">
          <Button className="mt-4">Sign in</Button>
        </SignInButton>
      </Empty>
    );
  }
  const { repos, issues } = await getSavedFeed(me.id);
  if (!repos.length) {
    return (
      <Empty title="No saved repos yet" body="Press “Save repo” on any issue to follow that project.">
        <Link href="/contribute" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>
          Browse issues
        </Link>
      </Empty>
    );
  }
  const ids = repos.map((r) => r.id);
  const newCount = issues.filter((i) => i.isNew).length;
  return (
    <SavedReposProvider saved={Promise.resolve(ids)}>
      <MarkSeen repoIds={ids} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <aside aria-label="Saved repos">
          <h2 className="mb-2 px-2.5 font-mono text-[11px] font-medium tracking-widest text-muted-foreground uppercase">
            {repos.length} saved {repos.length === 1 ? "repo" : "repos"}
          </h2>
          <ul className="space-y-1">
            {repos.map((r) => {
              const full = `${r.owner}/${r.name}`;
              const listed = r.enabled && r.status === "active";
              return (
                <li key={r.id} className="rounded-lg px-2.5 py-2 hover:bg-muted/50">
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={`https://github.com/${full}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-0 truncate text-sm font-medium hover:text-brand"
                    >
                      {full}
                    </a>
                    {r.newCount ? (
                      <span className="shrink-0 rounded-full bg-brand/10 px-1.5 text-xs font-medium text-brand">{r.newCount} new</span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-0.5">
                      <Star className="size-3" aria-hidden /> {compact.format(r.stars)}
                    </span>
                    <span>· {listed ? `${r.openCount} open` : "Not active right now"}</span>
                    {listed && activityLabel(r.lastHumanActivityAt) ? <span>· {activityLabel(r.lastHumanActivityAt)}</span> : null}
                  </p>
                  <div className="-ml-1.5 mt-1">
                    <SaveRepoButton repoId={r.id} repoName={full} />
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>
        <div className="min-w-0 space-y-4">
          <p className="text-sm text-muted-foreground" role="status">
            {issues.length ? (
              <>
                <span className="font-medium text-foreground tabular-nums">{issues.length}</span> open issues
                {newCount ? (
                  <>
                    , <span className="font-medium text-brand tabular-nums">{newCount}</span> new since your last visit
                  </>
                ) : null}
              </>
            ) : (
              "No open beginner issues in your saved repos right now. New ones show up here after the daily sync."
            )}
          </p>
          {issues.length ? (
            <ul className="divide-y overflow-hidden rounded-2xl border">
              {issues.map((i) => (
                <IssueRow key={i.id} issue={i} isNew={i.isNew} />
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </SavedReposProvider>
  );
}

function Empty({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 rounded-2xl border border-dashed p-12 text-center">
      <Bookmark className="mx-auto size-6 text-muted-foreground" aria-hidden />
      <p className="mt-3 font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10" aria-busy>
      <div className="space-y-2" aria-hidden>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[4.5rem] rounded-lg" />
        ))}
      </div>
      <div className="min-w-0 space-y-4">
        <Skeleton className="h-5 w-56" />
        <IssueListSkeleton rows={5} />
      </div>
    </div>
  );
}
