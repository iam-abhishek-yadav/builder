import type { Metadata } from "next";
import { TrackView } from "@/components/track-view";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { DetailSkeleton } from "@/components/detail-skeleton";
import { SkeletonText } from "@/components/ui/skeleton-text";
import { WasThisUseful } from "@/components/feedback/was-this-useful";
import { Markdown } from "@/components/learn/markdown";
import { QuestionSet } from "@/components/questions/question-set";
import { TableOfContents } from "@/components/learn/table-of-contents";
import { Badge } from "@/components/ui/badge";
import { extractToc } from "@/lib/learn/markdown";
import { JsonLd } from "@/components/seo/json-ld";
import { getPublishedArticle } from "@/lib/learn/queries";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { abs, breadcrumbs, ORG_ID } from "@/lib/seo/schema";

export async function generateMetadata({ params }: PageProps<"/learn/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) return notFoundMetadata("Article not found");
  return pageMetadata({
    title: article.title,
    description: article.summary,
    path: `/learn/${article.slug}`,
    type: "article",
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt,
    tags: article.tags,
  });
}

export default function ArticlePage({ params }: PageProps<"/learn/[slug]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <ArticleView params={params} />
    </Suspense>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

async function ArticleView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) notFound();
  // Link-only entries (e.g. case studies from other teams) have no page of their own.
  if (article.isLink && article.sourceUrl) redirect(article.sourceUrl);
  const toc = extractToc(article.body);
  const path = `/learn/${article.slug}`;

  return (
    <Container className="py-12">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "TechArticle",
            "@id": `${abs(path)}#article`,
            headline: article.title,
            description: article.summary,
            url: abs(path),
            mainEntityOfPage: abs(path),
            image: `${abs(path)}/opengraph-image`,
            ...(article.publishedAt ? { datePublished: new Date(article.publishedAt).toISOString() } : {}),
            dateModified: new Date(article.updatedAt).toISOString(),
            articleSection: article.topic.name,
            keywords: article.tags.join(", "),
            timeRequired: `PT${article.readingMinutes}M`,
            inLanguage: "en",
            author: { "@id": ORG_ID },
            publisher: { "@id": ORG_ID },
            ...(article.sourceUrl ? { isBasedOn: article.sourceUrl } : {}),
          },
          breadcrumbs([
            ["Learn", "/learn"],
            [article.title, path],
          ]),
        ]}
      />
      <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All articles
      </Link>

      <header className="mt-8 max-w-3xl space-y-5">
        <Eyebrow>
          <Link href={`/learn?topic=${article.topic.slug}`}>{article.topic.name}</Link>
        </Eyebrow>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">{article.title}</h1>
        <p className="text-lg text-pretty text-muted-foreground">{article.summary}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          {article.publishedAt ? <span>{dateFormat.format(article.publishedAt)}</span> : null}
          <span>{article.readingMinutes} min read</span>
        </div>
        {article.tags.length ? (
          <div className="flex flex-wrap gap-1.5">
            {article.tags.map((t) => (
              <Badge key={t} variant="secondary" className="font-mono text-xs font-normal">
                {t}
              </Badge>
            ))}
          </div>
        ) : null}
      </header>

      <div className="mt-12 grid gap-12 border-t pt-10 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="max-w-3xl min-w-0">
          <Markdown>{article.body}</Markdown>
          {article.sourceUrl ? (
            <a
              href={article.sourceUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-12 flex items-center justify-between gap-4 rounded-xl border bg-muted/40 p-4 text-sm hover:border-foreground/30"
            >
              <span>
                <span className="text-muted-foreground">Read the original on </span>
                <span className="font-medium">{article.sourceName ?? new URL(article.sourceUrl).hostname}</span>
              </span>
              <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
            </a>
          ) : null}
          <QuestionSet targetType="article" targetKey={article.id} />
          <WasThisUseful path={path} kind="article" />
          <TrackView kind="article_read" path={path} />
        </div>
        {toc.length > 1 ? (
          <aside className="hidden lg:block">
            {/* Long tables of contents scroll on their own instead of running off-screen. */}
            <div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto overscroll-contain pr-2 [scrollbar-width:thin]">
              <TableOfContents items={toc} />
            </div>
          </aside>
        ) : null}
      </div>
    </Container>
  );
}

function ArticleSkeleton() {
  return (
    <DetailSkeleton backLabel="All articles" headerGap="space-y-5">
      <div className="max-w-3xl space-y-4">
        <SkeletonText className="leading-7" lines={4} lastWidth="70%" />
        <SkeletonText className="leading-7" lines={3} lastWidth="40%" />
      </div>
    </DetailSkeleton>
  );
}
