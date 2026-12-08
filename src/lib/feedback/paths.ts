import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { article, roadmap, sheet } from "@/db/schema";
import { getMazeInfo } from "@/lib/dsa/maze/content";
import { getPathfindingInfo } from "@/lib/dsa/pathfinding/content";
import { getProblemCategory } from "@/lib/dsa/problems/content";
import { getSearchingInfo } from "@/lib/dsa/searching/content";
import { getSortingInfo } from "@/lib/dsa/sorting/content";
import { getConcept } from "@/lib/internals/content";

export const feedbackKinds = ["article", "roadmap", "sheet", "dsa", "internals"] as const;
export type FeedbackKind = (typeof feedbackKinds)[number];

const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";
const articlePath = new RegExp(`^/learn/(${SLUG})$`);
const roadmapPath = new RegExp(`^/roadmaps/(${SLUG})$`);
const sheetPath = new RegExp(`^/practice/(${SLUG})$`);
const dsaPath = new RegExp(`^/learn/dsa/(${SLUG})/(${SLUG})$`);
const internalsPath = new RegExp(`^/learn/how-it-works/(${SLUG})$`);

/** Learn routes that are sections, not articles. */
const RESERVED_ARTICLES = new Set(["dsa", "how-it-works"]);

/**
 * True when `path` is a real published lesson of `kind`. Rejects query strings,
 * drafts, and catalog pages.
 */
export async function isFeedbackTarget(path: string, kind: FeedbackKind): Promise<boolean> {
  if (kind === "article") {
    const slug = articlePath.exec(path)?.[1];
    if (!slug || RESERVED_ARTICLES.has(slug)) return false;
    const [row] = await db
      .select({ id: article.id })
      .from(article)
      .where(and(eq(article.slug, slug), eq(article.status, "published")))
      .limit(1);
    return Boolean(row);
  }

  if (kind === "roadmap") {
    const slug = roadmapPath.exec(path)?.[1];
    if (!slug) return false;
    const [row] = await db
      .select({ id: roadmap.id })
      .from(roadmap)
      .where(and(eq(roadmap.slug, slug), eq(roadmap.status, "published")))
      .limit(1);
    return Boolean(row);
  }

  if (kind === "sheet") {
    const slug = sheetPath.exec(path)?.[1];
    if (!slug) return false;
    const [row] = await db
      .select({ id: sheet.id })
      .from(sheet)
      .where(and(eq(sheet.slug, slug), eq(sheet.status, "published")))
      .limit(1);
    return Boolean(row);
  }

  if (kind === "dsa") {
    const match = dsaPath.exec(path);
    if (!match) return false;
    const [, category, slug] = match;
    if (category === "sorting") return Boolean(getSortingInfo(slug));
    if (category === "searching") return Boolean(getSearchingInfo(slug));
    if (category === "pathfinding") return Boolean(getPathfindingInfo(slug));
    if (category === "maze-generation") return Boolean(getMazeInfo(slug));
    const problems = getProblemCategory(category);
    return Boolean(problems?.problems.some((p) => p.slug === slug));
  }

  const slug = internalsPath.exec(path)?.[1];
  return Boolean(slug && getConcept(slug));
}
