import "server-only";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { article, question, roadmap, type QuestionTarget } from "@/db/schema";
import { getSheetProblemIndex } from "@/lib/practice/queries";
import { patternCounts } from "@/lib/review/patterns";
import { parseOutline } from "@/lib/roadmaps/outline";
import { explainers, getExplainer, predictExplainers } from "./explainers";
import { questionTags } from "./tags";

/** What a reader sees before answering: no answer, no explanation. */
export type PublicQuestion = { id: string; kind: Question["kind"]; prompt: string; choices: string[] };
type Question = typeof question.$inferSelect;

/** Published questions attached to one target, in order. Answers stay on the server. */
export async function getPublishedQuestions(targetType: QuestionTarget, targetKey: string): Promise<PublicQuestion[]> {
  "use cache";
  cacheTag(questionTags.questions, questionTags.target(targetType, targetKey));
  cacheLife("hours");

  return db
    .select({ id: question.id, kind: question.kind, prompt: question.prompt, choices: question.choices })
    .from(question)
    .where(and(eq(question.targetType, targetType), eq(question.targetKey, targetKey), eq(question.status, "published")))
    .orderBy(asc(question.position), asc(question.createdAt));
}

/** One published question with its answer, for checking. Uncached: answers must be current. */
export async function getQuestionForCheck(id: string) {
  const [row] = await db
    .select()
    .from(question)
    .where(and(eq(question.id, id), eq(question.status, "published")))
    .limit(1);
  return row ?? null;
}

/**
 * Every skill that can be practised, keyed by lowercase name, with how many cards it can hold:
 * published questions, pattern cards for sheet problems, and visualizer predictions.
 */
export async function getSkillCatalog(): Promise<Record<string, { name: string; available: number }>> {
  "use cache";
  cacheTag(questionTags.questions);
  cacheLife("hours");

  const rows = await db
    .select({ skill: question.skill, n: count() })
    .from(question)
    .where(eq(question.status, "published"))
    .groupBy(question.skill);
  const catalog: Record<string, { name: string; available: number }> = {};
  const add = (name: string, n: number) => {
    const k = name.toLowerCase();
    catalog[k] = { name: catalog[k]?.name ?? name, available: (catalog[k]?.available ?? 0) + n };
  };
  for (const r of rows) add(r.skill, r.n);
  for (const [name, n] of patternCounts()) add(name, n);
  for (const e of Object.values(predictExplainers)) add(e.skill, 1);
  return catalog;
}

// ---- Studio (admin only; callers must check requireAdmin first). Uncached. ----

export type TargetOption = { key: string; label: string; group: string; skill?: string };

/** Everything a question can be attached to, grouped for the editor's picker. */
export async function getTargetOptions(): Promise<Record<QuestionTarget, TargetOption[]>> {
  const [articles, roadmaps, sheets] = await Promise.all([
    db
      .select({ id: article.id, title: article.title, status: article.status, skills: article.skills })
      .from(article)
      .orderBy(desc(article.updatedAt)),
    db.select({ id: roadmap.id, title: roadmap.title, outline: roadmap.outline }).from(roadmap).orderBy(desc(roadmap.updatedAt)),
    getSheetProblemIndex(),
  ]);
  const seen = new Set<string>();
  return {
    article: articles.map((a) => ({
      key: a.id,
      label: a.status === "draft" ? `${a.title} (draft)` : a.title,
      group: "Articles",
      skill: a.skills[0],
    })),
    roadmap_step: roadmaps.flatMap((r) =>
      parseOutline(r.outline).stages.flatMap((s) =>
        s.steps.map((step) => ({ key: `${r.id}:${step.key}`, label: step.title, group: `${r.title} · ${s.title}`, skill: step.skill ?? undefined })),
      ),
    ),
    problem: sheets.flatMap((s) =>
      s.problems
        .filter((p) => !seen.has(p.key) && seen.add(p.key))
        .map((p) => ({ key: p.key, label: p.title, group: s.title })),
    ),
    explainer: explainers.map((e) => ({ key: e.key, label: e.title, group: e.group, skill: e.skill })),
  };
}

export async function listAllQuestions(filter?: { targetType: QuestionTarget; targetKey: string }) {
  return db
    .select({
      id: question.id,
      kind: question.kind,
      targetType: question.targetType,
      targetKey: question.targetKey,
      prompt: question.prompt,
      skill: question.skill,
      status: question.status,
      updatedAt: question.updatedAt,
    })
    .from(question)
    .where(filter ? and(eq(question.targetType, filter.targetType), eq(question.targetKey, filter.targetKey)) : undefined)
    .orderBy(filter ? asc(question.position) : desc(question.updatedAt), desc(question.createdAt))
    .limit(500);
}

export async function getQuestionForEdit(id: string) {
  const [row] = await db.select().from(question).where(eq(question.id, id)).limit(1);
  return row ?? null;
}

/** Distinct skills already used, for the editor's suggestions. */
export async function listSkills() {
  const rows = await db.selectDistinct({ skill: question.skill }).from(question).orderBy(asc(question.skill));
  return rows.map((r) => r.skill);
}

/** Next position at the end of a target's list. */
export async function nextPosition(targetType: QuestionTarget, targetKey: string) {
  const [row] = await db
    .select({ max: sql<number | null>`max(${question.position})` })
    .from(question)
    .where(and(eq(question.targetType, targetType), eq(question.targetKey, targetKey)));
  return (row?.max ?? -1) + 1;
}

/** Human-readable name for a target, for Studio lists. */
export function describeTarget(options: Record<QuestionTarget, TargetOption[]>, type: QuestionTarget, key: string) {
  if (type === "explainer") return getExplainer(key)?.title ?? key;
  return options[type].find((o) => o.key === key)?.label ?? key;
}

/** The public page a target lives on, for "View page" in the editor. */
export async function targetHref(type: QuestionTarget, key: string): Promise<string | undefined> {
  switch (type) {
    case "article": {
      if (!/^[0-9a-f-]{36}$/i.test(key)) return undefined;
      const [a] = await db.select({ slug: article.slug, status: article.status }).from(article).where(eq(article.id, key)).limit(1);
      return a?.status === "published" ? `/learn/${a.slug}` : undefined;
    }
    case "roadmap_step": {
      const id = key.split(":")[0];
      if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
      const [r] = await db.select({ slug: roadmap.slug }).from(roadmap).where(eq(roadmap.id, id)).limit(1);
      return r ? `/roadmaps/${r.slug}` : undefined;
    }
    case "problem":
      return key.startsWith("lc:") ? `https://leetcode.com/problems/${key.slice(3)}/` : undefined;
    case "explainer":
      return getExplainer(key) ? `/learn/${key}` : undefined;
  }
}
