/**
 * Builds a day-by-day study plan from a goal date. Pure and client-safe: the caller passes in
 * the content pool and the builder's progress, so the same function runs on every visit and the
 * plan reshapes itself. Missed days spread the leftover work over the days that remain. Skills
 * the builder scores low on move to the front, and skills they've mastered drop to a short recap.
 */

import type { PlanTask } from "@/db/schema";
import type { Stage } from "@/lib/stage";

/** Daily time choices. Capped at two hours on purpose: the rest of the day is for building. */
export const MINUTES_PER_DAY = [30, 45, 60, 90, 120] as const;
export const MAX_PLAN_DAYS = 180;

export const REVIEW_MINUTES = 10;
export const minutesFor = {
  easy: 20,
  medium: 35,
  hard: 50,
  explainer: 15,
  step: 30,
  article: (readingMinutes: number) => Math.max(3, readingMinutes) + 5,
};

/** Mastery at or above this counts as strong: the skill gets a short recap, last. */
export const STRONG_PERCENT = 70;
/** Practised skills below this count as weak and go first. */
export const WEAK_PERCENT = 40;
/** Tasks a strong skill keeps. */
const STRONG_KEEP = 2;
/** Most explainers per skill: they teach the idea, problems prove it. */
const EXPLAINERS_PER_SKILL = 2;

/** Share of the day for roadmap steps (foundations). Earlier in a career needs more of them. */
const stepShare: Record<Stage, number> = { intern: 0.35, entry: 0.25, mid: 0.2, senior: 0.15 };

/** Problem difficulties each stage practises, in order. */
const difficulties: Record<Stage, PlanTask["difficulty"][]> = {
  intern: ["easy", "medium"],
  entry: ["easy", "medium", "hard"],
  mid: ["medium", "hard"],
  senior: ["medium", "hard"],
};

export const reviewTask: PlanTask = {
  id: "review",
  kind: "review",
  title: "Daily review",
  href: "/review",
  skill: "Review",
  minutes: REVIEW_MINUTES,
};

export type PlanInput = {
  /** The track's skills, foundations first. */
  skills: readonly string[];
  stage: Stage;
  minutesPerDay: number;
  /** First day to plan, YYYY-MM-DD (UTC). */
  from: string;
  /** Interview day, YYYY-MM-DD. The plan ends the day before. */
  goalDate: string;
  /** Articles, explainers and problems, each with a skill from `skills`. */
  pool: PlanTask[];
  /** Roadmap steps, in the order to take them. */
  steps: PlanTask[];
  /** Ids already done, or already planned for a frozen day. */
  exclude: Set<string>;
  /** Mastery per skill (lowercase name), only for skills with cards. */
  mastery: Map<string, number>;
};

export type PlanDay = { day: string; tasks: PlanTask[]; final?: boolean };
export type Plan = {
  days: PlanDay[];
  /** Tasks left out because they don't fit before the goal date. */
  dropped: number;
  /** Minutes of planned work, review excluded. */
  plannedMinutes: number;
  /** Tasks on the plan, review excluded. */
  scheduled: number;
  /** Track skills that have content but got no time at all. */
  uncovered: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

const kindRank: Record<PlanTask["kind"], number> = { review: 0, step: 0, article: 0, explainer: 1, problem: 2 };
const difficultyRank = { easy: 0, medium: 1, hard: 2 } as const;

/** Skills in plan order: weak first, then untouched or middling, then strong; track order within each. */
export function orderSkills(skills: readonly string[], mastery: Map<string, number>) {
  const tier = (s: string) => {
    const p = mastery.get(s.toLowerCase());
    if (p === undefined) return 1;
    if (p < WEAK_PERCENT) return 0;
    return p >= STRONG_PERCENT ? 2 : 1;
  };
  return skills.map((s, i) => ({ s, i, t: tier(s) })).sort((a, b) => a.t - b.t || a.i - b.i).map((x) => x.s);
}

/** Each skill's tasks in the order to do them: read, watch, then solve from easy to hard. */
function skillQueues(input: PlanInput) {
  const allowed = new Set(difficulties[input.stage]);
  const bySkill = new Map<string, PlanTask[]>();
  for (const t of input.pool) {
    if (input.exclude.has(t.id)) continue;
    if (t.kind === "problem" && !allowed.has(t.difficulty)) continue;
    const k = t.skill.toLowerCase();
    bySkill.set(k, [...(bySkill.get(k) ?? []), t]);
  }

  return orderSkills(input.skills, input.mastery).map((skill) => {
    const strong = (input.mastery.get(skill.toLowerCase()) ?? 0) >= STRONG_PERCENT;
    let tasks = (bySkill.get(skill.toLowerCase()) ?? []).sort(
      (a, b) =>
        kindRank[a.kind] - kindRank[b.kind] ||
        difficultyRank[a.difficulty ?? "easy"] - difficultyRank[b.difficulty ?? "easy"],
    );
    let explainers = 0;
    tasks = tasks.filter((t) => t.kind !== "explainer" || ++explainers <= EXPLAINERS_PER_SKILL);
    // A strong skill needs a reminder, not a course: its hardest problems.
    if (strong) tasks = tasks.filter((t) => t.kind === "problem").reverse().slice(0, STRONG_KEEP);
    return tasks;
  });
}

/**
 * Picks what fits in `capacity` minutes. When everything fits, all of it in order. Otherwise
 * round-robin across skills, so a short runway still touches every skill instead of finishing
 * the first few.
 */
function fitQueues(queues: PlanTask[][], capacity: number) {
  const total = queues.flat().reduce((n, t) => n + t.minutes, 0);
  if (total <= capacity) return { picked: queues.flat(), dropped: 0 };

  const keep = new Set<PlanTask>();
  let used = 0;
  const cursors = queues.map(() => 0);
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (let q = 0; q < queues.length; q++) {
      const t = queues[q][cursors[q]];
      if (!t || used + t.minutes > capacity) continue;
      keep.add(t);
      used += t.minutes;
      cursors[q]++;
      progressed = true;
    }
  }
  const all = queues.flat();
  return { picked: all.filter((t) => keep.has(t)), dropped: all.length - keep.size };
}

/**
 * Orders picked tasks a day-sized chunk of one skill at a time, cycling through the skills. Every
 * skill comes up early, and each comes back later for its harder problems: spaced, not crammed.
 */
function interleave(queues: PlanTask[][], picked: Set<PlanTask>, chunk: number) {
  const left = queues.map((q) => q.filter((t) => picked.has(t)));
  const out: PlanTask[] = [];
  while (left.some((q) => q.length)) {
    for (const q of left) {
      let used = 0;
      while (q.length && (used === 0 || used + q[0].minutes <= chunk)) {
        const t = q.shift()!;
        out.push(t);
        used += t.minutes;
      }
    }
  }
  return out;
}

export function buildPlan(input: PlanInput): Plan {
  const dayCount = Math.min(MAX_PLAN_DAYS, daysBetween(input.from, input.goalDate));
  if (dayCount <= 0) return { days: [], dropped: 0, plannedMinutes: 0, scheduled: 0, uncovered: [] };

  // With four or more days left, the last one is review only: no new material the day before.
  const hasFinal = dayCount >= 4;
  const learningDays = dayCount - (hasFinal ? 1 : 0);
  const budget = Math.max(0, input.minutesPerDay - REVIEW_MINUTES);
  const stepBudget = Math.round(budget * stepShare[input.stage]);

  const steps = input.steps.filter((s) => !input.exclude.has(s.id));
  const stepTotal = steps.reduce((n, s) => n + s.minutes, 0);
  const stepCapacity = Math.min(stepTotal, learningDays * stepBudget);
  const stepsFit = fitQueues([steps], stepCapacity);
  const queues = skillQueues(input);
  const practiceFit = fitQueues(queues, learningDays * budget - stepsFit.picked.reduce((n, s) => n + s.minutes, 0));
  const picked = new Set(practiceFit.picked);

  const stepQueue = [...stepsFit.picked];
  const practiceQueue = interleave(queues, picked, budget - stepBudget);
  const days: PlanDay[] = [];
  let plannedMinutes = 0;

  // Step time carries over, so a 30-minute step lands every few days on a short daily budget.
  let stepCredit = 0;
  for (let d = 0; d < learningDays; d++) {
    const tasks: PlanTask[] = [reviewTask];
    let used = 0;
    const take = (queue: PlanTask[], limit: number) => {
      while (queue.length && used + queue[0].minutes <= limit) {
        const t = queue.shift()!;
        tasks.push(t);
        used += t.minutes;
      }
    };
    stepCredit += stepBudget;
    while (stepQueue.length && stepQueue[0].minutes <= stepCredit && used + stepQueue[0].minutes <= budget) {
      const t = stepQueue.shift()!;
      tasks.push(t);
      used += t.minutes;
      stepCredit -= t.minutes;
    }
    if (!stepQueue.length) stepCredit = 0;
    take(practiceQueue, budget);
    take(stepQueue, budget);
    // A task longer than the whole day still has to land somewhere.
    if (tasks.length === 1) {
      const next = practiceQueue.shift() ?? stepQueue.shift();
      if (next) {
        tasks.push(next);
        used += next.minutes;
      }
    }
    plannedMinutes += used;
    days.push({ day: addDays(input.from, d), tasks });
  }
  if (hasFinal) days.push({ day: addDays(input.from, learningDays), tasks: [reviewTask], final: true });

  const scheduled = new Set(days.flatMap((d) => d.tasks));
  return {
    days,
    dropped: stepsFit.dropped + practiceFit.dropped + stepQueue.length + practiceQueue.length,
    plannedMinutes,
    scheduled: scheduled.size - (days.length ? 1 : 0),
    uncovered: orderSkills(input.skills, input.mastery).filter(
      (skill, i) =>
        queues[i].length > 0 && !queues[i].some((t) => scheduled.has(t)) && (input.mastery.get(skill.toLowerCase()) ?? 0) < STRONG_PERCENT,
    ),
  };
}
