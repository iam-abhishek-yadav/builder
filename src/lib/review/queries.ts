import "server-only";
import { and, asc, eq, gte, inArray, isNotNull, lte, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { article, problemProgress, question, reviewAnswer, reviewCard, roadmap, roadmapProgress, usageEvent } from "@/db/schema";
import { getSheetProblemIndex } from "@/lib/practice/queries";
import { practiceTags } from "@/lib/practice/tags";
import { getExplainer, predictExplainers } from "@/lib/questions/explainers";
import { getSkillCatalog } from "@/lib/questions/queries";
import { reviewTags } from "@/lib/questions/tags";
import { cardKey, kindLabel, parseCardKey } from "@/lib/questions/targets";
import { parseOutline } from "@/lib/roadmaps/outline";
import { hash, isoDay, masteryPercent, NEW_PER_DAY, DAILY_GOAL, currentStreak, seededShuffle, utcDayStart } from "./srs";
import { patternChoices, patternOf } from "./patterns";
import { trackReadiness, type SkillScore } from "./tracks";
import type { ReviewItem, ReviewSession } from "./types";

/** Most cards one session loads; answering more just reloads. */
const SESSION_SIZE = 15;

const leetcodeUrl = (problemKey: string) =>
  problemKey.startsWith("lc:") ? `https://leetcode.com/problems/${problemKey.slice(3)}/` : null;

/**
 * Card keys the builder could start learning: questions on articles they read, problems they
 * solved, roadmap steps they ticked and explainers they practised on, plus a pattern card for
 * every solved problem with a known pattern.
 */
async function candidateKeys(userId: string): Promise<string[]> {
  const [reads, solved, steps, predicts] = await Promise.all([
    db
      .selectDistinct({ target: usageEvent.target })
      .from(usageEvent)
      .where(and(eq(usageEvent.userId, userId), eq(usageEvent.kind, "article_read"), isNotNull(usageEvent.target))),
    db
      .select({ key: problemProgress.problemKey })
      .from(problemProgress)
      .where(and(eq(problemProgress.userId, userId), isNotNull(problemProgress.solvedAt))),
    db
      .select({ roadmapId: roadmapProgress.roadmapId, itemKey: roadmapProgress.itemKey })
      .from(roadmapProgress)
      .where(eq(roadmapProgress.userId, userId)),
    db
      .select({ key: reviewCard.cardKey })
      .from(reviewCard)
      .where(and(eq(reviewCard.userId, userId), sql`${reviewCard.cardKey} like 'predict:%'`)),
  ]);

  const slugs = reads.map((r) => r.target!.replace(/^\/learn\//, "")).filter((s) => /^[a-z0-9-]+$/.test(s));
  const articleIds = slugs.length
    ? (await db.select({ id: article.id }).from(article).where(inArray(article.slug, slugs))).map((a) => a.id)
    : [];
  const problemKeys = solved.map((s) => s.key);
  const stepKeys = steps.map((s) => `${s.roadmapId}:${s.itemKey}`);
  const explainerKeys = predicts.map((p) => p.key.slice("predict:".length));

  const targets = [
    articleIds.length ? and(eq(question.targetType, "article"), inArray(question.targetKey, articleIds)) : undefined,
    problemKeys.length ? and(eq(question.targetType, "problem"), inArray(question.targetKey, problemKeys)) : undefined,
    stepKeys.length ? and(eq(question.targetType, "roadmap_step"), inArray(question.targetKey, stepKeys)) : undefined,
    explainerKeys.length ? and(eq(question.targetType, "explainer"), inArray(question.targetKey, explainerKeys)) : undefined,
  ].filter(Boolean);
  const questions = targets.length
    ? await db
        .select({ id: question.id })
        .from(question)
        .where(and(eq(question.status, "published"), or(...targets)))
    : [];

  return [
    ...questions.map((q) => cardKey.question(q.id)),
    ...problemKeys.filter((k) => patternOf(k)).map((k) => cardKey.pattern(k)),
  ];
}

/** Turns card keys into what the review page shows. Cards whose source is gone are dropped. */
async function resolveItems(userId: string, keys: { key: string; isNew: boolean }[]): Promise<ReviewItem[]> {
  const parsed = keys.map((k) => ({ ...k, p: parseCardKey(k.key) })).filter((k) => k.p);
  const questionIds = parsed.filter((k) => k.p!.type === "q").map((k) => k.p!.id);
  const questions = questionIds.length
    ? await db
        .select()
        .from(question)
        .where(and(inArray(question.id, questionIds), eq(question.status, "published")))
    : [];
  const byId = new Map(questions.map((q) => [q.id, q]));

  // Source links for bank questions.
  const articleIds = questions.filter((q) => q.targetType === "article").map((q) => q.targetKey);
  const roadmapIds = [...new Set(questions.filter((q) => q.targetType === "roadmap_step").map((q) => q.targetKey.split(":")[0]))];
  const [articles, roadmaps, sheets] = await Promise.all([
    articleIds.length
      ? db.select({ id: article.id, slug: article.slug, title: article.title }).from(article).where(inArray(article.id, articleIds))
      : [],
    roadmapIds.length
      ? db.select({ id: roadmap.id, slug: roadmap.slug, outline: roadmap.outline }).from(roadmap).where(inArray(roadmap.id, roadmapIds))
      : [],
    getSheetProblemIndex(),
  ]);
  const problemTitle = new Map(sheets.flatMap((s) => s.problems.map((p) => [p.key, p.title] as const)));
  const day = isoDay(new Date());

  function sourceOf(q: (typeof questions)[number]): ReviewItem["source"] {
    switch (q.targetType) {
      case "article": {
        const a = articles.find((x) => x.id === q.targetKey);
        return a ? { title: a.title, href: `/learn/${a.slug}` } : undefined;
      }
      case "roadmap_step": {
        const [rid, step] = q.targetKey.split(":");
        const r = roadmaps.find((x) => x.id === rid);
        const s = r && parseOutline(r.outline).stages.flatMap((x) => x.steps).find((x) => x.key === step);
        return r && s ? { title: s.title, href: `/roadmaps/${r.slug}` } : undefined;
      }
      case "problem": {
        const url = leetcodeUrl(q.targetKey);
        return url ? { title: problemTitle.get(q.targetKey) ?? q.targetKey, href: url, external: true } : undefined;
      }
      case "explainer": {
        const e = getExplainer(q.targetKey);
        return e ? { title: e.title, href: `/learn/${e.key}` } : undefined;
      }
    }
  }

  const items: ReviewItem[] = [];
  for (const { key, isNew, p } of parsed) {
    if (p!.type === "q") {
      const q = byId.get(p!.id);
      if (!q) continue;
      items.push({ key, type: "q", label: kindLabel[q.kind], skill: q.skill, prompt: q.prompt, choices: q.choices, source: sourceOf(q), isNew });
    } else if (p!.type === "pattern") {
      const pattern = patternOf(p!.id);
      const title = problemTitle.get(p!.id);
      const url = leetcodeUrl(p!.id);
      if (!pattern || !title) continue;
      items.push({
        key,
        type: "pattern",
        label: "Spot the pattern",
        skill: pattern,
        prompt: `Which pattern solves “${title}”?`,
        choices: patternChoices(pattern, hash(`${userId}:${key}:${day}`)),
        source: url ? { title: `${title} on LeetCode`, href: url, external: true } : undefined,
        isNew,
      });
    } else {
      const e = predictExplainers[p!.id];
      if (!e) continue;
      items.push({
        key,
        type: "predict",
        label: "Predict the next step",
        skill: e.skill,
        prompt: "",
        choices: [],
        explainerKey: p!.id,
        seed: Math.floor(Math.random() * 2 ** 31),
        source: { title: e.title, href: `/learn/${p!.id}` },
        isNew,
      });
    }
  }
  return items;
}

/**
 * Today's session: cards that are due (oldest first), then up to the day's allowance of new
 * cards in a shuffle that stays put all day. Answering moves a card into the future, so the
 * next load is different.
 */
export async function getDailySession(userId: string): Promise<ReviewSession> {
  const now = new Date();
  const today = utcDayStart(now);

  const [due, counts, existing, candidates, streak] = await Promise.all([
    db
      .select({ key: reviewCard.cardKey })
      .from(reviewCard)
      .where(and(eq(reviewCard.userId, userId), lte(reviewCard.dueAt, now)))
      .orderBy(asc(reviewCard.dueAt))
      .limit(SESSION_SIZE * 2),
    db.execute<{ answered_today: number; new_today: number; due_total: number; next_due_ms: number | null }>(sql`
      select
        (select count(*)::int from review_answer where user_id = ${userId} and source = 'review' and answered_at >= ${today}) as answered_today,
        (select count(*)::int from review_card where user_id = ${userId} and created_at >= ${today}) as new_today,
        (select count(*)::int from review_card where user_id = ${userId} and due_at <= ${now}) as due_total,
        (select (extract(epoch from min(due_at)) * 1000)::float8 from review_card where user_id = ${userId} and due_at > ${now}) as next_due_ms
    `),
    db.select({ key: reviewCard.cardKey }).from(reviewCard).where(eq(reviewCard.userId, userId)),
    candidateKeys(userId),
    getStreak(userId),
  ]);
  const { answered_today: answeredToday, new_today: newToday, due_total: dueTotal, next_due_ms: nextDueMs } = counts.rows[0];

  const have = new Set(existing.map((e) => e.key));
  const fresh = candidates.filter((k) => !have.has(k));
  const allowance = Math.max(0, NEW_PER_DAY - newToday);
  const picked = seededShuffle(fresh, `${userId}:${isoDay(now)}`).slice(0, allowance);

  const dueItems = await resolveItems(
    userId,
    due.map((d) => ({ key: d.key, isNew: false })),
  );
  const newItems = await resolveItems(
    userId,
    picked.map((key) => ({ key, isNew: true })),
  );
  const items = [...dueItems.slice(0, SESSION_SIZE), ...newItems].slice(0, SESSION_SIZE);

  return {
    items,
    answeredToday,
    goal: DAILY_GOAL,
    streak,
    dueLater: Math.max(0, dueTotal - items.filter((i) => !i.isNew).length),
    nextDueAt: nextDueMs ? new Date(nextDueMs).toISOString() : null,
    emptyPool: existing.length === 0 && candidates.length === 0,
  };
}

/** Days in a row with at least one daily-review answer. Private: shown only to the builder. */
export async function getStreak(userId: string) {
  const since = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000);
  const rows = await db
    .selectDistinct({ day: sql<string>`to_char(${reviewAnswer.answeredAt} at time zone 'UTC', 'YYYY-MM-DD')` })
    .from(reviewAnswer)
    .where(and(eq(reviewAnswer.userId, userId), eq(reviewAnswer.source, "review"), gte(reviewAnswer.answeredAt, since)));
  return currentStreak(rows.map((r) => r.day));
}

/** Answer to a card, for checking a review submission. */
export async function getCardAnswer(key: string) {
  const p = parseCardKey(key);
  if (!p) return null;
  if (p.type === "q") {
    const [q] = await db
      .select({ skill: question.skill, answerIndex: question.answerIndex, choices: question.choices, explanation: question.explanation })
      .from(question)
      .where(and(eq(question.id, p.id), eq(question.status, "published")))
      .limit(1);
    return q ? { type: "q" as const, ...q } : null;
  }
  if (p.type === "pattern") {
    const pattern = patternOf(p.id);
    return pattern ? { type: "pattern" as const, skill: pattern, answer: pattern } : null;
  }
  const e = predictExplainers[p.id];
  return e ? { type: "predict" as const, skill: e.skill } : null;
}

/** Whether the builder has solved this problem (pattern cards are only for solved problems). */
export async function hasSolved(userId: string, problemKey: string) {
  const [row] = await db
    .select({ key: problemProgress.problemKey })
    .from(problemProgress)
    .where(and(eq(problemProgress.userId, userId), eq(problemProgress.problemKey, problemKey), isNotNull(problemProgress.solvedAt)))
    .limit(1);
  return Boolean(row);
}

/**
 * Mastery per skill and readiness per track, from the builder's cards. Cached per builder and
 * refreshed whenever they answer.
 */
export async function getMastery(userId: string) {
  "use cache";
  cacheTag(reviewTags.user(userId), practiceTags.progress(userId));
  cacheLife("minutes");

  const [cards, catalog, answers] = await Promise.all([
    db.select({ skill: reviewCard.skill, box: reviewCard.box }).from(reviewCard).where(eq(reviewCard.userId, userId)),
    getSkillCatalog(),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(reviewAnswer)
      .where(eq(reviewAnswer.userId, userId)),
  ]);

  const groups = new Map<string, { name: string; boxes: number[] }>();
  for (const c of cards) {
    const k = c.skill.toLowerCase();
    const g = groups.get(k) ?? { name: catalog[k]?.name ?? c.skill, boxes: [] };
    g.boxes.push(c.box);
    groups.set(k, g);
  }
  const skills: SkillScore[] = [...groups.entries()]
    .map(([k, g]) => ({ skill: g.name, cards: g.boxes.length, percent: masteryPercent(g.boxes, catalog[k]?.available ?? g.boxes.length) }))
    .sort((a, b) => b.percent - a.percent || b.cards - a.cards || a.skill.localeCompare(b.skill));
  const tracks = trackReadiness(skills, new Set(Object.keys(catalog)));
  return { skills, tracks, answers: answers[0]?.n ?? 0 };
}

export type Mastery = Awaited<ReturnType<typeof getMastery>>;
