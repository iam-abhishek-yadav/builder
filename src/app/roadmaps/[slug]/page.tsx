import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { RoadmapBodySkeleton, DetailSkeleton } from "@/components/detail-skeleton";
import { WasThisUseful } from "@/components/feedback/was-this-useful";
import { RoadmapNextSteps, RoadmapNextStepsSkeleton, hasNextSteps } from "@/components/roadmaps/roadmap-next-steps";
import { RoadmapView } from "@/components/roadmaps/roadmap-view";
import { JsonLd } from "@/components/seo/json-ld";
import { getPublishedRoadmap, getRoadmapProgress } from "@/lib/roadmaps/queries";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, learningResource } from "@/lib/seo/schema";
import { getCurrentUser } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/roadmaps/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const roadmap = await getPublishedRoadmap(slug);
  if (!roadmap) return notFoundMetadata("Roadmap not found");
  const { stages, stepCount } = roadmap.parsed;
  return pageMetadata({
    title: [`${roadmap.title} Roadmap: Step-by-Step Learning Path`, `${roadmap.title} Learning Roadmap`, `${roadmap.title} Roadmap`],
    socialTitle: `${roadmap.title} roadmap`,
    description: `${roadmap.summary} ${stages.length} stages, ${stepCount} steps, with progress tracking.`,
    path: `/roadmaps/${roadmap.slug}`,
  });
}

export default function RoadmapPage({ params }: PageProps<"/roadmaps/[slug]">) {
  return (
    <Suspense
      fallback={
        <DetailSkeleton backLabel="All roadmaps">
          <RoadmapBodySkeleton />
        </DetailSkeleton>
      }
    >
      <RoadmapDetail params={params} />
    </Suspense>
  );
}

type PublishedRoadmap = NonNullable<Awaited<ReturnType<typeof getPublishedRoadmap>>>;

// Content comes only from cached data, so <Link prefetch> can load it before the click;
// the viewer's progress streams in separately (RoadmapProgress).
async function RoadmapDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const roadmap = await getPublishedRoadmap(slug);
  if (!roadmap) notFound();
  const { stages, stepCount } = roadmap.parsed;
  const path = `/roadmaps/${roadmap.slug}`;

  return (
    <Container className="py-12">
      <JsonLd
        data={[
          learningResource({
            name: `${roadmap.title} roadmap`,
            description: roadmap.summary,
            path,
            resourceType: "Learning path",
            teaches: stages.map((s) => s.title),
            about: [roadmap.title],
            dateModified: roadmap.updatedAt,
            extra: { numberOfItems: stepCount },
          }),
          breadcrumbs([
            ["Roadmaps", "/roadmaps"],
            [roadmap.title, path],
          ]),
        ]}
      />
      <Link href="/roadmaps" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All roadmaps
      </Link>
      <header className="mt-8 max-w-3xl space-y-4">
        <Eyebrow>Roadmap</Eyebrow>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">{roadmap.title}</h1>
        <p className="text-lg text-pretty text-muted-foreground">{roadmap.summary}</p>
        <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
          {stages.length} stages · {stepCount} steps
        </p>
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_200px]">
        <Suspense fallback={<RoadmapView stages={stages} articles={roadmap.articles} roadmapId={roadmap.id} pending />}>
          <RoadmapProgress roadmap={roadmap} />
        </Suspense>
        <aside className="hidden lg:block">
          <nav aria-label="Stages" className="sticky top-24 space-y-3 text-sm">
            <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">Stages</p>
            <ol className="space-y-2">
              {stages.map((s, i) => (
                <li key={s.key}>
                  <a href={`#${s.key}`} className="flex gap-2 text-muted-foreground hover:text-foreground">
                    <span className="font-mono text-xs leading-5">{i + 1}.</span> {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
      </div>
      {hasNextSteps(roadmap.slug) ? (
        <Suspense fallback={<RoadmapNextStepsSkeleton />}>
          <RoadmapNextSteps slug={roadmap.slug} title={roadmap.title} />
        </Suspense>
      ) : null}
      <WasThisUseful path={path} kind="roadmap" />
    </Container>
  );
}

async function RoadmapProgress({ roadmap }: { roadmap: PublishedRoadmap }) {
  const user = await getCurrentUser();
  const doneKeys = user ? await getRoadmapProgress(user.id, roadmap.id) : [];
  return (
    <RoadmapView
      stages={roadmap.parsed.stages}
      articles={roadmap.articles}
      roadmapId={roadmap.id}
      doneKeys={doneKeys}
      serverSignedIn={Boolean(user)}
    />
  );
}
