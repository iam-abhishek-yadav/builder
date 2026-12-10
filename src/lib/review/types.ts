/** Shapes shared by the review page's server and client parts. */

export type ReviewItem = {
  key: string;
  type: "q" | "pattern" | "predict";
  /** "Spot the pattern", "Predict the next step", … */
  label: string;
  skill: string;
  /** Empty for predict cards: the puzzle is generated in the browser. */
  prompt: string;
  choices: string[];
  /** Where the question comes from, linked. */
  source?: { title: string; href: string; external?: boolean };
  /** For predict cards: which visualizer to build the puzzle from. */
  explainerKey?: string;
  /** For predict cards: picks the array or example, so the puzzle differs on each visit. */
  seed?: number;
  isNew: boolean;
};

export type ReviewSession = {
  items: ReviewItem[];
  answeredToday: number;
  goal: number;
  streak: number;
  /** Cards waiting now, beyond what this session holds. */
  dueLater: number;
  /** When the next card comes due, if nothing is due now. */
  nextDueAt: string | null;
  /** True when the builder hasn't read or solved anything that has questions yet. */
  emptyPool: boolean;
};

export type ReviewAnswerInput = { choice: number } | { choiceText: string } | { correct: boolean };

export type ReviewResult =
  | { ok: true; correct: boolean; answer?: string; answerIndex?: number; explanation?: string; box: number; dueAt: string }
  | { ok: false; error: string };
