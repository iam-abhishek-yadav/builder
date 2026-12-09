import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import { SkeletonText } from "@/components/ui/skeleton-text";
import type { ArticleSummary } from "@/lib/learn/queries";
import { cn } from "@/lib/utils";

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

type LinkableArticle = Pick<ArticleSummary, "slug" | "isLink" | "sourceUrl">;

/** Title link: our article page, or for link-only entries the original article in a new tab. */
export function ArticleLink({
  article,
  className,
  children,
}: {
  article: LinkableArticle;
  className?: string;
  children: ReactNode;
}) {
  if (article.isLink && article.sourceUrl) {
    return (
      <a href={article.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={`/learn/${article.slug}`} prefetch className={className}>
      {children}
    </Link>
  );
}

/** "Discord · 8 min read" when we name a source. Link-only entries show the company, since they have no page. */
export function articleByline(article: Pick<ArticleSummary, "isLink" | "sourceName" | "sourceUrl" | "readingMinutes">) {
  const company = article.sourceName ?? (article.sourceUrl ? new URL(article.sourceUrl).hostname : null);
  if (article.isLink) return company ?? "External";
  if (company) return `${company} · ${article.readingMinutes} min read`;
  return `${article.readingMinutes} min read`;
}

/** Tag chips that filter Learn by tag. They sit above a card's full-size title link. */
export function ArticleTags({ tags, max = 4, className }: { tags: string[]; max?: number; className?: string }) {
  if (tags.length === 0) return null;
  return (
    <div className={cn("relative z-10 flex flex-wrap gap-1.5", className)}>
      {tags.slice(0, max).map((t) => (
        <Link
          key={t}
          href={`/learn?tag=${encodeURIComponent(t)}`}
          className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground hover:bg-foreground hover:text-background"
        >
          {t}
        </Link>
      ))}
    </div>
  );
}

export function ArticleCard({ article }: { article: ArticleSummary }) {
  const Icon = article.isLink ? ExternalLink : ArrowUpRight;
  return (
    <article className="group relative flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-foreground/25">
      <div className="flex items-center gap-2 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
        <span className="text-brand">{article.topic.name}</span>
        <span aria-hidden>·</span>
        <span>{articleByline(article)}</span>
      </div>
      <h3 className="mt-3 text-lg leading-snug font-semibold tracking-tight">
        <ArticleLink article={article} className="after:absolute after:inset-0">
          {article.title}
        </ArticleLink>
      </h3>
      {article.summary ? <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{article.summary}</p> : null}
      <div className="mt-auto flex items-center justify-between pt-5 text-xs text-muted-foreground">
        <span>{article.publishedAt ? dateFormat.format(article.publishedAt) : null}</span>
        <Icon className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
      </div>
    </article>
  );
}

export function ArticleGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-52 animate-pulse rounded-xl border bg-muted/50" />
      ))}
    </div>
  );
}

/** Editorial list row: reads well with two articles or two hundred. */
export function ArticleRow({ article }: { article: ArticleSummary }) {
  const Icon = article.isLink ? ExternalLink : ArrowUpRight;
  return (
    <article className="group relative grid gap-2 py-7 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:gap-8">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tracking-wider text-muted-foreground uppercase sm:flex-col sm:items-start sm:pt-1.5">
        <span className="text-brand">{article.topic.name}</span>
        <span className="sm:hidden" aria-hidden>
          ·
        </span>
        <span>{article.publishedAt ? dateFormat.format(article.publishedAt) : null}</span>
        <span className="sm:hidden" aria-hidden>
          ·
        </span>
        <span>{articleByline(article)}</span>
      </div>
      <div className="min-w-0">
        <h2 className="text-xl leading-snug font-semibold tracking-tight text-balance group-hover:text-brand sm:text-2xl">
          <ArticleLink article={article} className="after:absolute after:inset-0">
            {article.title}
          </ArticleLink>
        </h2>
        {article.summary ? <p className="mt-2 line-clamp-2 max-w-3xl text-muted-foreground">{article.summary}</p> : null}
        <ArticleTags tags={article.tags} className="mt-3" />
      </div>
      <Icon className="hidden size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground sm:block" />
    </article>
  );
}

/** Mirrors ArticleRow: meta column, title, two-line summary, tags. */
export function ArticleRowSkeleton() {
  return (
    <div aria-hidden className="grid gap-2 py-7 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:gap-8">
      <div className="flex gap-2 font-mono text-[11px] sm:flex-col sm:gap-1 sm:pt-1.5">
        <SkeletonText as="span" className="block" width="5rem" />
        <SkeletonText as="span" className="block" width="6rem" />
      </div>
      <div className="min-w-0">
        <SkeletonText className="text-xl leading-snug font-semibold sm:text-2xl" width="65%" />
        <SkeletonText className="mt-2 max-w-3xl" lines={2} lastWidth="50%" />
        <div className="mt-3 flex gap-1.5">
          <span className="h-5 w-14 rounded-full bg-muted" />
          <span className="h-5 w-16 rounded-full bg-muted" />
        </div>
      </div>
      <span className="hidden size-5 sm:block" />
    </div>
  );
}
