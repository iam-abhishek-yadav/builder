/**
 * What a question can be attached to, and how each target's key is spelled. Client-safe.
 *
 *  - article:      the article's id (survives a slug change)
 *  - roadmap_step: `<roadmap id>:<step key>`
 *  - problem:      the sheet problem key, e.g. `lc:two-sum`
 *  - explainer:    the page path under /learn, e.g. `dsa/sorting/bubble-sort`
 */

import type { QuestionKind, QuestionTarget } from "@/db/schema";

export const kindLabel: Record<QuestionKind, string> = {
  mcq: "Multiple choice",
  spot_pattern: "Spot the pattern",
  scale_break: "What breaks at scale?",
};

export const kindHint: Record<QuestionKind, string> = {
  mcq: "A plain question with one right answer.",
  spot_pattern: "Describe a problem or situation; the choices are approaches or patterns.",
  scale_break: "Describe a design and a load; the choices are what fails first.",
};

export const targetLabel: Record<QuestionTarget, string> = {
  article: "Article",
  roadmap_step: "Roadmap step",
  problem: "Practice problem",
  explainer: "Explainer",
};

/** Card keys: `q:<question id>`, `pattern:<problem key>`, `predict:<explainer key>`. */
export const cardKey = {
  question: (id: string) => `q:${id}`,
  pattern: (problemKey: string) => `pattern:${problemKey}`,
  predict: (explainerKey: string) => `predict:${explainerKey}`,
};

export function parseCardKey(key: string): { type: "q" | "pattern" | "predict"; id: string } | null {
  const i = key.indexOf(":");
  if (i < 1) return null;
  const type = key.slice(0, i);
  const id = key.slice(i + 1);
  if (!id || (type !== "q" && type !== "pattern" && type !== "predict")) return null;
  return { type, id };
}
