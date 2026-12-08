import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { SheetBodySkeleton, DetailSkeleton } from "@/components/detail-skeleton";
import { WasThisUseful } from "@/components/feedback/was-this-useful";
import { SheetView } from "@/components/practice/sheet-view";
import { JsonLd } from "@/components/seo/json-ld";
import { getProblemStates, getPublishedSheet } from "@/lib/practice/queries";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbs, learningResource } from "@/lib/seo/schema";
import { getCurrentUser } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/practice/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const s = await getPublishedSheet(slug);
  if (!s) return notFoundMetadata("Sheet not found");
  const { total, byDifficulty } = s.stats;
  return pageMetadata({
    title: [`${s.title} Sheet: ${total} LeetCode Problems with Progress Tracker`, `${s.title} Sheet: ${total} LeetCode Problems`, `${s.title} Sheet`],
    socialTitle: `${s.title} sheet`,
    description: `${s.summary} ${total} problems (${byDifficulty.easy} easy, ${byDifficulty.medium} medium, ${byDifficulty.hard} hard), grouped by topic, with progress tracking.`,
    path: `/practice/${s.slug}`,
  });
}

export default function SheetPage({ params }: PageProps<"/practice/[slug]">) {
  return (
    <Suspense
      fallback={
        <DetailSkeleton backLabel="All sheets" summaryLines={3}><SheetBodySkeleton /></DetailSkeleton>
      }
    >
      <Sheet params={params} />
    </Suspense>
  );
}

type PublishedSheet = NonNullable<Awaited<ReturnType<typeof getPublishedSheet>>>;

// Content comes only from cached data, so <Link prefetch> can load it before the click;
// the viewer's progress streams in separately (SheetProgress).
async function Sheet({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await getPublishedSheet(slug);
  if (!s) notFound();
  const path = `/practice/${s.slug}`;

  return (
    <Container className="py-12">
      <JsonLd
        data={[
          learningResource({
            name: `${s.title} sheet`,
            description: s.summary,
            path,
            resourceType: "Problem set",
            teaches: s.topics.map((t) => t.name),
            about: ["Data structures", "Algorithms", "Coding interviews"],
            extra: { numberOfItems: s.stats.total },
          }),
          breadcrumbs([
            ["DSA sheets", "/practice"],
            [s.title, path],
          ]),
        ]}
      />
      <Link href="/practice" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All sheets
      </Link>
      <header className="mt-8 max-w-3xl space-y-4">
        <Eyebrow>DSA sheet</Eyebrow>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-5xl">{s.title}</h1>
        <p className="text-lg text-pretty text-muted-foreground">{s.summary}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tracking-wider text-muted-foreground uppercase">
          <span>
            {s.stats.total} problems · {s.topics.length} topics
          </span>
          {s.stats.premium ? <span>· {s.stats.premium} need LeetCode Premium</span> : null}
          {s.sourceUrl ? (
            <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 normal-case hover:text-foreground">
              · List by {s.sourceName ?? new URL(s.sourceUrl).hostname} <ExternalLink className="size-3" />
            </a>
          ) : null}
        </p>
      </header>
      <div className="mt-10">
        <Suspense fallback={<SheetView topics={s.topics} states={{}} serverSignedIn={false} pending />}>
          <SheetProgress sheet={s} />
        </Suspense>
      </div>
      <WasThisUseful path={path} kind="sheet" />
    </Container>
  );
}

async function SheetProgress({ sheet }: { sheet: PublishedSheet }) {
  const user = await getCurrentUser();
  const states = user ? await getProblemStates(user.id) : {};
  return <SheetView topics={sheet.topics} states={states} serverSignedIn={Boolean(user)} />;
}
