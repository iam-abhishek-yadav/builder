import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JobListSkeleton } from "@/components/jobs/job-row";
import { JobsLanding } from "@/components/jobs/jobs-landing";
import { Container } from "@/components/container";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { landingContent } from "@/lib/jobs/landing";

/** Shared by /jobs/in/[place] and /jobs/in/[place]/[facet]. */
export function LandingRoute({ params }: { params: Promise<{ place: string; facet?: string }> }) {
  return (
    <Suspense fallback={<LandingSkeleton />}>
      <Landing params={params} />
    </Suspense>
  );
}

async function Landing({ params }: { params: Promise<{ place: string; facet?: string }> }) {
  const { place, facet } = await params;
  const content = await landingContent(place, facet);
  if (!content) notFound();
  return (
    <JobsLanding
      eyebrow="Jobs"
      heading={content.landing.heading}
      intro={content.intro}
      trail={content.trail}
      filters={content.landing.filters}
      groups={content.groups}
      faqs={content.faqs}
    />
  );
}

export function LandingSkeleton() {
  return (
    <Container className="py-12" aria-busy>
      <SkeletonText className="text-sm" width="8rem" />
      <div className="mt-4 max-w-2xl space-y-3">
        <SkeletonText className="text-sm" width="4rem" />
        <SkeletonText as="h1" className="text-3xl font-semibold sm:text-4xl" width="70%" />
        <SkeletonText lines={2} />
      </div>
      <div className="mt-8">
        <JobListSkeleton rows={8} />
      </div>
    </Container>
  );
}
