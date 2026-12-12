import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { article, question, roadmap, topic, type PlanTask } from "@/db/schema";
import { learnTags } from "@/lib/learn/tags";
import { getSheetProblemIndex } from "@/lib/practice/queries";
import { practiceTags } from "@/lib/practice/tags";
import { predictExplainers } from "@/lib/questions/predict-explainers";
import { questionTags } from "@/lib/questions/tags";
import { patternOf } from "@/lib/review/patterns";
import { getTrack, type TrackSlug } from "@/lib/review/tracks";
import { parseOutline } from "@/lib/roadmaps/outline";
import { roadmapTags } from "@/lib/roadmaps/tags";
import type { Stage } from "@/lib/stage";
import { minutesFor } from "./build";

/** Roadmaps that give each track its foundations, in order. Later careers start with design. */
function trackRoadmaps(track: TrackSlug, stage: Stage): string[] {
  const senior = stage === "mid" || stage === "senior";
  switch (track) {
    case "dsa":
      return ["data-structures-and-algorithms"];
    case "backend":
      return senior ? ["system-design", "backend-developer"] : ["backend-developer", "system-design"];
    case "frontend":
      return ["frontend-developer"];
  }
}

/** Article tags and topics that name a readiness skill. Unmapped articles stay out of plans. */
const tagSkill: Record<string, string> = {
  caching: "Caching",
  databases: "Databases",
  sharding: "Databases",
  storage: "Databases",
  "id-generation": "Distributed systems",
  realtime: "Distributed systems",
  payments: "Distributed systems",
  messaging: "Messaging",
  notifications: "Messaging",
  "rate-limiting": "Scalability",
  redirects: "APIs",
  api: "APIs",
  apis: "APIs",
  javascript: "JavaScript",
  "event-loop": "Event loop",
  browser: "Browser",
  performance: "Web performance",
};
const topicSkill: Record<string, string> = { "system-design": "System design" };

const leetcodeUrl = (key: string) => (key.startsWith("lc:") ? `https://leetcode.com/problems/${key.slice(3)}/` : null);

/**
 * Everything a plan for this track can schedule: articles, explainers and sheet problems tagged
 * with a track skill, and the track's roadmap steps. The same for every builder, so cached.
 */
export async function getTrackContent(track: TrackSlug, stage: Stage) {
  "use cache";
  cacheTag(learnTags.articles, roadmapTags.roadmaps, practiceTags.sheets, questionTags.questions);
  cacheLife("hours");

  const def = getTrack(track)!;
  const skillName = new Map(def.skills.map((s) => [s.toLowerCase(), s as string]));
  const inTrack = (skill: string | undefined) => (skill ? skillName.get(skill.toLowerCase()) : undefined);

  const [articles, articleSkills, roadmaps, sheets] = await Promise.all([
    db
      .select({ id: article.id, slug: article.slug, title: article.title, tags: article.tags, minutes: article.readingMinutes, topic: topic.slug })
      .from(article)
      .innerJoin(topic, eq(topic.id, article.topicId))
      .where(and(eq(article.status, "published"), ne(article.body, ""))),
    db
      .selectDistinct({ id: question.targetKey, skill: question.skill })
      .from(question)
      .where(and(eq(question.status, "published"), eq(question.targetType, "article"))),
    db.select({ id: roadmap.id, slug: roadmap.slug, outline: roadmap.outline }).from(roadmap).where(eq(roadmap.status, "published")),
    getSheetProblemIndex(),
  ]);

  const pool: PlanTask[] = [];

  for (const a of articles) {
    // The skill its questions test is the surest; then its tags, then its topic.
    const skill =
      articleSkills.filter((q) => q.id === a.id).map((q) => inTrack(q.skill)).find(Boolean) ??
      a.tags.map((t) => inTrack(tagSkill[t])).find(Boolean) ??
      inTrack(topicSkill[a.topic]);
    if (skill) pool.push({ id: `article:${a.slug}`, kind: "article", title: a.title, href: `/learn/${a.slug}`, skill, minutes: minutesFor.article(a.minutes) });
  }

  for (const [key, e] of Object.entries(predictExplainers)) {
    const skill = inTrack(e.skill);
    if (skill) pool.push({ id: `explainer:${key}`, kind: "explainer", title: e.title, href: `/learn/${key}`, skill, minutes: minutesFor.explainer });
  }

  const seen = new Set<string>();
  for (const s of sheets) {
    for (const p of s.problems) {
      const skill = inTrack(patternOf(p.key) ?? undefined);
      const url = leetcodeUrl(p.key);
      if (!skill || !url || seen.has(p.key)) continue;
      seen.add(p.key);
      pool.push({
        id: `problem:${p.key}`,
        kind: "problem",
        title: p.title,
        href: url,
        external: true,
        skill,
        minutes: minutesFor[p.difficulty],
        difficulty: p.difficulty,
      });
    }
  }

  const steps: PlanTask[] = [];
  const senior = stage === "mid" || stage === "senior";
  for (const slug of trackRoadmaps(track, stage)) {
    const r = roadmaps.find((x) => x.slug === slug);
    if (!r) continue;
    // Later careers skip each roadmap's opening stage (setup and basics).
    const stages = parseOutline(r.outline).stages.slice(senior ? 1 : 0);
    for (const st of stages) {
      for (const step of st.steps) {
        if (step.kind !== "core") continue;
        steps.push({
          id: `step:${r.id}:${step.key}`,
          kind: "step",
          title: step.title,
          href: `/roadmaps/${r.slug}#${st.key}`,
          skill: st.title,
          minutes: minutesFor.step,
        });
      }
    }
  }

  return { pool, steps };
}
