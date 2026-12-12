/**
 * "Predict the next step" for the searching visualizers. Pure and client-safe.
 *
 * Binary search: a checkpoint is the step that picks mid. The question: after comparing a[mid]
 * with the target, which half survives, or does the search stop?
 * Linear search: a checkpoint is a probe. The question: stop here, or keep scanning?
 */

import type { SearchMode, SearchStep } from "@/lib/dsa/searching/engine";
import { rotate, spread } from "./shared";
import type { PredictPuzzle } from "./types";

const modeText: Record<SearchMode, string> = {
  exact: "find",
  first: "find the first",
  last: "find the last",
  "lower-bound": "find the lower bound of",
};

type Outcome = "left" | "right" | "found" | "missing" | "next";

/** What the search does after step k, read from the steps that follow. */
function outcome(steps: SearchStep[], k: number, binary: boolean): { kind: Outcome; at: number } | null {
  const cur = steps[k];
  for (let j = k + 1; j < steps.length; j++) {
    const s = steps[j];
    if (s.done) return { kind: s.done.found ? "found" : "missing", at: j };
    if (!binary) {
      if (s.probe !== undefined && s.probe !== cur.probe) return { kind: "next", at: j };
      continue;
    }
    if (!cur.range || !s.range) continue;
    if (s.range[1] < cur.range[1]) return { kind: "left", at: j };
    if (s.range[0] > cur.range[0]) return { kind: "right", at: j };
  }
  return null;
}

const midOf = (s: SearchStep) => s.pointers.find((p) => p.label === "mid")?.index;

export function searchCheckpoints(steps: SearchStep[], binary: boolean): number[] {
  return spread(
    steps.length - 1,
    (k) => {
      const s = steps[k];
      const at = binary ? midOf(s) : s.probe;
      // Binary: the step that picks mid, before it is compared (no probe yet).
      if (at === undefined || (binary && s.probe !== undefined)) return false;
      return outcome(steps, k, binary) !== null;
    },
    { spacing: binary ? 2 : 3 },
  );
}

export function searchPuzzle(steps: SearchStep[], k: number, a: number[], target: number, mode: SearchMode, binary: boolean): PredictPuzzle | null {
  const s = steps[k];
  const res = outcome(steps, k, binary);
  if (!res) return null;

  if (binary) {
    const mid = midOf(s);
    if (mid === undefined || !s.range) return null;
    // A done step that isn't at mid means the range emptied: that's still a "which half" answer.
    const after = steps[res.at];
    let kind = res.kind;
    if ((kind === "found" || kind === "missing") && after.done && after.done.index !== mid) {
      const before = steps.slice(k + 1, res.at + 1).find((x) => x.range && s.range && (x.range[1] < s.range[1] || x.range[0] > s.range[0]));
      kind = before?.range && before.range[1] < s.range[1] ? "left" : before?.range ? "right" : kind;
    }
    if (kind === "missing") return null;
    const options = [
      { value: "left", label: `Keep the left part (${s.range[0]}…${mode === "lower-bound" ? mid : mid - 1})` },
      { value: "right", label: `Keep the right part (${mid + 1}…${s.range[1]})` },
      { value: "found", label: `Stop: index ${mid} is the answer` },
    ];
    return {
      prompt: `Trying to ${modeText[mode]} ${target}. mid = ${mid}, and a[${mid}] = ${a[mid]}. What happens next?`,
      options: rotate(options, `${k}:${mid}`),
      answer: kind,
      explanation: steps
        .slice(k + 1, res.at + 1)
        .map((x) => x.note)
        .slice(0, 2)
        .join(" "),
    };
  }

  const i = s.probe!;
  const stop = res.kind === "found" && steps[res.at].done?.index === i;
  return {
    prompt: `Looking for ${target}. The scan is at index ${i}, which holds ${a[i]}. What happens next?`,
    options: rotate(
      [
        { value: "stop", label: `Stop: return ${i}` },
        { value: "next", label: "Keep scanning" },
      ],
      `${k}:${i}`,
    ),
    answer: stop ? "stop" : "next",
    explanation: steps[k + 1]?.note ?? "",
  };
}
