import "server-only";
import { and, count, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { article, question, roadmap } from "@/db/schema";
import { getSheetProblemIndex } from "@/lib/practice/queries";
import { predictExplainers } from "@/lib/questions/predict-explainers";
import { patternOf } from "@/lib/review/patterns";
import { tracks } from "@/lib/review/tracks";
import { parseOutline } from "@/lib/roadmaps/outline";

export type SkillCoverage = {
  skill: string;
  articles: number;
  steps: number;
  explainers: number;
  problems: number;
  /** Bank questions; pattern and predict cards come with problems and explainers. */
  questions: number;
};

/**
 * Published content per readiness skill, by track, plus what's still untagged. For Studio only
 * (callers must check requireAdmin first). Uncached: editors want to see their change at once.
 */
export async function getCoverage() {
  const [articles, roadmaps, sheets, questions] = await Promise.all([
    db
      .select({ slug: article.slug, title: article.title, skills: article.skills, id: article.id })
      .from(article)
      .where(and(eq(article.status, "published"), ne(article.body, ""))),
    db.select({ id: roadmap.id, title: roadmap.title, outline: roadmap.outline }).from(roadmap).where(eq(roadmap.status, "published")),
    getSheetProblemIndex(),
    db
      .select({ skill: question.skill, n: count() })
      .from(question)
      .where(eq(question.status, "published"))
      .groupBy(question.skill),
  ]);

  const tally = new Map<string, Omit<SkillCoverage, "skill">>();
  const bump = (skill: string | null | undefined, field: keyof Omit<SkillCoverage, "skill">, n = 1) => {
    if (!skill) return;
    const k = skill.toLowerCase();
    const row = tally.get(k) ?? { articles: 0, steps: 0, explainers: 0, problems: 0, questions: 0 };
    row[field] += n;
    tally.set(k, row);
  };

  for (const a of articles) for (const s of a.skills) bump(s, "articles");
  for (const e of Object.values(predictExplainers)) bump(e.skill, "explainers");
  for (const q of questions) bump(q.skill, "questions", q.n);
  const seen = new Set<string>();
  for (const s of sheets) {
    for (const p of s.problems) {
      if (seen.has(p.key)) continue;
      seen.add(p.key);
      bump(patternOf(p.key), "problems");
    }
  }

  const untaggedSteps: { roadmap: string; count: number; total: number }[] = [];
  for (const r of roadmaps) {
    const steps = parseOutline(r.outline).stages.flatMap((s) => s.steps).filter((s) => s.kind === "core");
    for (const s of steps) bump(s.skill, "steps");
    const untagged = steps.filter((s) => !s.skill).length;
    if (untagged) untaggedSteps.push({ roadmap: r.title, count: untagged, total: steps.length });
  }

  return {
    tracks: tracks.map((t) => ({
      slug: t.slug,
      name: t.name,
      skills: t.skills.map((skill) => ({
        skill,
        ...(tally.get(skill.toLowerCase()) ?? { articles: 0, steps: 0, explainers: 0, problems: 0, questions: 0 }),
      })),
    })),
    untaggedArticles: articles.filter((a) => a.skills.length === 0).map((a) => ({ id: a.id, title: a.title })),
    untaggedSteps,
  };
}
