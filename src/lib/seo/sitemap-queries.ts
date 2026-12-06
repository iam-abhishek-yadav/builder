import "server-only";
import { and, eq, isNull, ne, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { article, project, roadmap, sheet } from "@/db/schema";
import { tags as launchpadTags } from "@/lib/launchpad/tags";
import { learnTags } from "@/lib/learn/tags";
import { practiceTags } from "@/lib/practice/tags";
import { roadmapTags } from "@/lib/roadmaps/tags";

/** Slugs and last-changed dates of every public, indexable content page. */
export async function getSitemapEntries() {
  "use cache";
  cacheTag(learnTags.articles, roadmapTags.roadmaps, practiceTags.sheets, launchpadTags.projects);
  cacheLife("hours");

  const [articles, roadmaps, sheets, projects] = await Promise.all([
    db
      .select({ slug: article.slug, updatedAt: article.updatedAt })
      .from(article)
      // Link-only entries (no body) redirect to another site, so they have no page to index.
      .where(and(eq(article.status, "published"), or(ne(article.body, ""), isNull(article.sourceUrl)))),
    db.select({ slug: roadmap.slug, updatedAt: roadmap.updatedAt }).from(roadmap).where(eq(roadmap.status, "published")),
    db.select({ slug: sheet.slug, updatedAt: sheet.updatedAt }).from(sheet).where(eq(sheet.status, "published")),
    db.select({ slug: project.slug, updatedAt: project.updatedAt }).from(project),
  ]);
  return { articles, roadmaps, sheets, projects };
}
