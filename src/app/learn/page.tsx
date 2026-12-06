import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PenLine, X } from "lucide-react";
import { Container, Eyebrow } from "@/components/container";
import { LearnTabs } from "@/components/learn-tabs";
import { ArticleRow, ArticleRowSkeleton } from "@/components/learn/article-card";
import { buttonVariants } from "@/components/ui/button";
import { isAdmin } from "@/lib/admin";
import { getPublicTopics, getPublishedArticles } from "@/lib/learn/queries";
import { cn } from "@/lib/utils";
import { pageMetadata } from "@/lib/seo/metadata";

// Topic and tag filters are views of this list, not separate documents, so the canonical drops them.
export const metadata: Metadata = pageMetadata({
  title: "Learn: Engineering Articles & Case Studies",
  socialTitle: "Learn",
  description: "In-depth engineering articles and case studies for software engineers, grouped by topic.",
  path: "/learn",
});

export default function LearnPage({ searchParams }: PageProps<"/learn">) {
  return (
    <Container className="py-12">
      <LearnTabs active="/learn" />
      <header className="mt-8 flex flex-wrap items-end justify-between gap-6 border-b pb-8">
        <div className="max-w-2xl space-y-2">
          <Eyebrow>Learn</Eyebrow>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Learn from real engineering</h1>
          <p className="text-muted-foreground">
            In-depth write-ups on how software is designed, built and scaled, from fundamentals to production case
            studies.
          </p>
        </div>
        <Suspense>
          <StudioButton />
        </Suspense>
      </header>
      <Suspense fallback={<ListSkeleton />}>
        <ArticleList searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function StudioButton() {
  if (!(await isAdmin())) return null;
  return (
    <Link href="/studio" className={buttonVariants({ variant: "outline" })}>
      <PenLine /> Studio
    </Link>
  );
}

async function ArticleList({ searchParams }: { searchParams: PageProps<"/learn">["searchParams"] }) {
  const { topic, tag: rawTag } = await searchParams;
  const tag = typeof rawTag === "string" && rawTag.trim() ? rawTag.trim().toLowerCase().slice(0, 24) : undefined;
  const topics = await getPublicTopics();
  const active = topics.find((t) => t.slug === topic);
  const articles = await getPublishedArticles({ topicSlug: active?.slug, tag });
  const withTag = (href: string) => (tag ? `${href}${href.includes("?") ? "&" : "?"}tag=${encodeURIComponent(tag)}` : href);

  return (
    <div className="space-y-8 pt-6">
      {topics.length > 1 ? (
        <nav className="flex flex-wrap gap-2" aria-label="Topics">
          <TopicTab href={withTag("/learn")} active={!active} label="All" />
          {topics.map((t) => (
            <TopicTab
              key={t.slug}
              href={withTag(`/learn?topic=${t.slug}`)}
              active={active?.slug === t.slug}
              label={t.name}
              count={tag ? undefined : t.articles}
            />
          ))}
        </nav>
      ) : null}
      {tag ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Tagged
          <Link
            href={active ? `/learn?topic=${active.slug}` : "/learn"}
            className="inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-0.5 font-mono text-xs text-background"
            aria-label={`Clear the ${tag} tag filter`}
          >
            {tag} <X className="size-3" />
          </Link>
          <span className="font-mono text-xs">{articles.length}</span>
        </p>
      ) : null}
      {active?.description ? <p className="text-sm text-muted-foreground">{active.description}</p> : null}
      {articles.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">
          Nothing published here yet. Check back soon.
        </div>
      ) : (
        <div className="divide-y border-b">
          {articles.map((a) => (
            <ArticleRow key={a.id} article={a} />
          ))}
        </div>
      )}
    </div>
  );
}

function TopicTab({ href, active, label, count }: { href: string; active: boolean; label: string; count?: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
        active ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40",
      )}
    >
      {label}
      {count !== undefined ? (
        <span className={cn("font-mono text-xs", active ? "text-background/70" : "text-muted-foreground")}>{count}</span>
      ) : null}
    </Link>
  );
}

/** Mirrors ArticleList's rows (topic chips only show once there are several topics). */
function ListSkeleton() {
  return (
    <div className="space-y-8 pt-6" aria-busy>
      <div className="divide-y border-b">
        {Array.from({ length: 4 }, (_, i) => (
          <ArticleRowSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
