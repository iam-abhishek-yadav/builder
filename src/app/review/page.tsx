import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Container, Eyebrow } from "@/components/container";
import { ReviewSession } from "@/components/review/review-session";
import { Skeleton } from "@/components/ui/skeleton";
import { profilePath } from "@/lib/profiles/handle";
import { getDailySession } from "@/lib/review/queries";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Daily review", robots: { index: false } };

export default function ReviewPage() {
  return (
    <Container narrow className="py-12">
      <header className="space-y-2 border-b pb-8">
        <Eyebrow>Daily review</Eyebrow>
        <h1 className="text-3xl font-semibold tracking-tight">Five minutes, then go build</h1>
        <p className="text-pretty text-muted-foreground">
          Questions on what you&apos;ve read and solved. Get one right and it comes back later; miss it and it comes back sooner.
        </p>
        <p className="text-sm text-muted-foreground">
          Interview coming up?{" "}
          <Link href="/plan" className="underline underline-offset-4 hover:text-foreground">
            Make a study plan
          </Link>{" "}
          back from the date.
        </p>
      </header>
      <div className="mt-8">
        <Suspense fallback={<ReviewSkeleton />}>
          <Review />
        </Suspense>
      </div>
    </Container>
  );
}

async function Review() {
  const me = await requireUser("/review");
  const session = await getDailySession(me.id);
  return <ReviewSession session={session} profileHref={profilePath(me)} />;
}

function ReviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <Skeleton className="h-8 w-full rounded-lg" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}
