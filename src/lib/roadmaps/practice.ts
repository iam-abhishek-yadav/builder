import "server-only";
import { and, arrayOverlaps, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { article } from "@/db/schema";
import { getSheetProblemIndex } from "@/lib/practice/queries";
import { predictExplainers } from "@/lib/questions/predict-explainers";
import { patternOf } from "@/lib/review/patterns";

export type PracticeLink = {
  kind: "article" | "explainer" | "problem";
  title: string;
  href: string;
  external?: boolean;
  difficulty?: "easy" | "medium" | "hard";
};

/** Most links of each kind under one step: enough to start, not a second roadmap. */
const PER_KIND = 3;
const difficultyRank = { easy: 0, medium: 1, hard: 2 } as const;

/**
 * What the site already has for each skill: articles tagged with it, visualizers whose predict
 * mode practises it, and sheet problems with that pattern (easiest first). Keyed by skill name.
 * Call it from a cached function that tags learn articles and practice sheets.
 */
export async function getSkillPractice(skills: string[]): Promise<Record<string, PracticeLink[]>> {
  const wanted = [...new Set(skills)];
  if (wanted.length === 0) return {};

  const [articles, sheets] = await Promise.all([
    db
      .select({ slug: article.slug, title: article.title, skills: article.skills, readingMinutes: article.readingMinutes })
      .from(article)
      .where(and(eq(article.status, "published"), ne(article.body, ""), arrayOverlaps(article.skills, wanted))),
    getSheetProblemIndex(),
  ]);

  const seenProblems = new Set<string>();
  const problems = sheets
    .flatMap((s) => s.problems)
    .filter((p) => p.key.startsWith("lc:") && !seenProblems.has(p.key) && seenProblems.add(p.key));

  const out: Record<string, PracticeLink[]> = {};
  for (const skill of wanted) {
    const k = skill.toLowerCase();
    const links: PracticeLink[] = [
      ...Object.entries(predictExplainers)
        .filter(([, e]) => e.skill.toLowerCase() === k)
        .slice(0, PER_KIND)
        .map(([key, e]): PracticeLink => ({ kind: "explainer", title: e.title, href: `/learn/${key}` })),
      ...articles
        .filter((a) => a.skills.some((s) => s.toLowerCase() === k))
        .slice(0, PER_KIND)
        .map((a): PracticeLink => ({ kind: "article", title: a.title, href: `/learn/${a.slug}` })),
      ...problems
        .filter((p) => patternOf(p.key)?.toLowerCase() === k)
        .sort((a, b) => difficultyRank[a.difficulty] - difficultyRank[b.difficulty])
        .slice(0, PER_KIND)
        .map(
          (p): PracticeLink => ({
            kind: "problem",
            title: p.title,
            href: `https://leetcode.com/problems/${p.key.slice(3)}/`,
            external: true,
            difficulty: p.difficulty,
          }),
        ),
    ];
    if (links.length) out[skill] = links;
  }
  return out;
}
