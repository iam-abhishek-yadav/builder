/** One "predict the next step" question, built from a recorded run. */
export type PredictPuzzle = {
  prompt: string;
  /** `value` is compared with `answer`; `label` is what the reader sees. */
  options: { value: string; label: string }[];
  answer: string;
  /** What actually happens, shown after answering. */
  explanation: string;
};
