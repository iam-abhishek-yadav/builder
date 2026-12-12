import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Gauge, Trash2 } from "lucide-react";
import { Container } from "@/components/container";
import { ShareLinks } from "@/components/review/share-readiness";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { profilePath } from "@/lib/profiles/handle";
import { deleteReadinessShare } from "@/lib/review/share-actions";
import { getReadinessShare, type SharedReadiness } from "@/lib/review/share-queries";
import { READY_HEADLINE_MIN, readinessHeadline, shareText } from "@/lib/review/tracks";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { getCurrentUser } from "@/lib/session";

const snapshotDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export async function generateMetadata({ params }: PageProps<"/ready/[id]">): Promise<Metadata> {
  const share = await getReadinessShare((await params).id);
  if (!share) return notFoundMetadata("Readiness card not found");
  const meta = pageMetadata({
    title: readinessHeadline(share.percent, share.goal, share.name),
    // The post is the builder's own words, so the card speaks in the first person.
    socialTitle: readinessHeadline(share.percent, share.goal),
    description: `${share.name} has practised ${share.practised} of ${share.skills} ${share.trackName.toLowerCase()} skills in spaced-repetition review on Builder One Stop. See how ready you are.`,
    path: `/ready/${share.id}`,
  });
  // A personal snapshot: shareable, but not a search result.
  return { ...meta, robots: { index: false, follow: true } };
}

export default function ReadyPage({ params }: PageProps<"/ready/[id]">) {
  return (
    <Suspense fallback={<ReadySkeleton />}>
      <Ready params={params} />
    </Suspense>
  );
}

async function Ready({ params }: { params: Promise<{ id: string }> }) {
  const share = await getReadinessShare((await params).id);
  if (!share) notFound();
  const low = share.percent < READY_HEADLINE_MIN;

  return (
    <Container narrow className="py-12">
      <article className="rounded-2xl border bg-card p-6 sm:p-8">
        <Link href={profilePath(share)} className="group inline-flex items-center gap-3">
          <UserAvatar name={share.name} image={share.image} className="size-10" px={40} />
          <span>
            <span className="block font-medium group-hover:text-brand">{share.name}</span>
            <span className="block font-mono text-xs text-muted-foreground">
              {share.handle ? `@${share.handle}` : `/u/${share.publicId}`}
            </span>
          </span>
        </Link>

        <p className="mt-8 font-mono text-xs tracking-wider text-brand uppercase">Interview readiness</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {readinessHeadline(share.percent, share.goal, share.name)}
        </h1>

        <div className="mt-6 flex items-baseline gap-3">
          <span className="font-mono text-5xl font-semibold tabular-nums">{share.percent}%</span>
          <span className="text-sm text-muted-foreground">{low ? "ready so far" : "ready"}</span>
        </div>
        <Bar percent={share.percent} label={`${share.trackName} readiness`} className="mt-3 h-2.5" />
        <p className="mt-2 font-mono text-[11px] text-muted-foreground">
          {share.practised}/{share.skills} skills practised · snapshot from {snapshotDate.format(share.createdAt)}
        </p>

        {share.topSkills.length ? (
          <section aria-labelledby="strongest" className="mt-8">
            <h2 id="strongest" className="text-sm font-medium">
              Strongest skills
            </h2>
            <ul className="mt-3 space-y-2.5">
              {share.topSkills.map((s) => (
                <li key={s.skill}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span>{s.skill}</span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">{s.percent}%</span>
                  </div>
                  <Bar percent={s.percent} label={`${s.skill} mastery`} className="mt-1 h-1.5" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="mt-8 text-xs text-muted-foreground">
          Scores come from answers in a daily spaced-repetition review: a skill counts as mastered only when answers stay right over days, not
          just once.
        </p>
      </article>

      <Suspense fallback={<VisitorCta goal={share.goal} />}>
        <ViewerPanel share={share} />
      </Suspense>
    </Container>
  );
}

/** The owner gets the share buttons and a delete; everyone else gets the invitation. */
async function ViewerPanel({ share }: { share: SharedReadiness }) {
  const viewer = await getCurrentUser();
  if (viewer?.id !== share.userId) return <VisitorCta goal={share.goal} />;

  return (
    <section aria-labelledby="owner" className="mt-6 rounded-2xl border border-dashed p-6">
      <h2 id="owner" className="font-medium">
        This is your card
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Anyone with this link can see it. It stays at today&apos;s score; share again from your profile for a fresh one.
      </p>
      <ShareLinks id={share.id} text={shareText(share.percent, share.goal)} className="mt-4" />
      <form action={deleteReadinessShare.bind(null, share.id)} className="mt-4">
        <Button type="submit" variant="destructive" size="sm">
          <Trash2 /> Delete this link
        </Button>
      </form>
    </section>
  );
}

function VisitorCta({ goal }: { goal: string }) {
  return (
    <section aria-labelledby="cta" className="mt-6 rounded-2xl border bg-muted/40 p-6 text-center">
      <Gauge className="mx-auto size-6 text-brand" aria-hidden />
      <h2 id="cta" className="mt-2 text-lg font-semibold tracking-tight">
        How ready are you for {goal}?
      </h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        Practise with interactive visualizers and a few minutes of daily review. Your readiness score grows as answers stick. Free.
      </p>
      <Link href="/review" className={buttonVariants({ className: "mt-4" })}>
        Check your readiness
      </Link>
    </section>
  );
}

function Bar({ percent, label, className }: { percent: number; label: string; className?: string }) {
  return (
    <div
      className={`overflow-hidden rounded-full bg-muted ${className ?? ""}`}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
    </div>
  );
}

function ReadySkeleton() {
  return (
    <Container narrow className="py-12" aria-busy>
      <Skeleton className="h-[28rem] rounded-2xl" />
      <Skeleton className="mt-6 h-44 rounded-2xl" />
    </Container>
  );
}
