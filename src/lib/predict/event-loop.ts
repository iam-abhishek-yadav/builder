/**
 * "Predict the next step" for the event loop visualizer. Pure and client-safe.
 *
 * Checkpoints sit where the event loop is about to move a callback from a queue onto the
 * empty stack, plus the very start. The question is what prints next, or, when the remaining
 * output can't tell the choices apart, which callback runs next.
 */

import type { Area, Step } from "@/lib/internals/event-loop/engine";
import { hash } from "@/lib/review/srs";
import type { PredictPuzzle } from "./types";

const QUEUES: Area[] = ["microtasks", "tasks", "raf"];
const SPACING = 3;
const MAX_CHECKPOINTS = 6;

const queueName: Partial<Record<Area, string>> = { microtasks: "microtask queue", tasks: "task queue", raf: "animation-frame queue" };

export function eventLoopCheckpoints(steps: Step[]): number[] {
  const out: number[] = [];
  let last = -SPACING;
  let lastQuestion = "";
  for (let k = 0; k < steps.length - 1 && out.length < MAX_CHECKPOINTS; k++) {
    const move = steps[k + 1].move;
    const picksCallback = move?.to === "stack" && QUEUES.includes(move.from);
    if ((k !== 0 && !picksCallback) || k - last < SPACING) continue;
    const puzzle = eventLoopPuzzle(steps, k);
    // Skip a checkpoint that would ask the same thing as the one before (nothing printed between).
    const question = puzzle && `${puzzle.answer}|${steps[k].console.length}`;
    if (!puzzle || question === lastQuestion) continue;
    out.push(k);
    last = k;
    lastQuestion = question!;
  }
  return out;
}

function rotate<T>(items: T[], seed: string) {
  const shift = hash(seed) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

export function eventLoopPuzzle(steps: Step[], k: number): PredictPuzzle | null {
  const output = steps[steps.length - 1].console.map((l) => l.text);
  const printed = steps[k].console.length;
  const remaining = [...new Set(output.slice(printed))];
  const nextLog = output[printed];
  const at = steps.findIndex((s, i) => i > k && s.console.length > printed);

  if (nextLog !== undefined && remaining.length >= 2) {
    const options = remaining.slice(0, 4);
    if (!options.includes(nextLog)) options[options.length - 1] = nextLog;
    return {
      prompt:
        printed > 0 ? "What does the console print next?"
        : k === 0 ? "The script is about to run. What does the console print first?"
        : "Nothing has printed yet. What does the console print first?",
      options: rotate(options, `${k}:${nextLog}`).map((t) => ({ value: t, label: `"${t}"` })),
      answer: nextLog,
      explanation: at > 0 ? steps[at].message : `It prints "${nextLog}".`,
    };
  }

  // Which callback does the loop pick? Only when there is a real choice between queued chips.
  const move = steps[k + 1].move;
  if (!move || move.to !== "stack" || !QUEUES.includes(move.from)) return null;
  const s = steps[k];
  const queued = [...s.microtasks, ...s.tasks, ...s.rafs];
  const labels = [...new Set(queued.map((c) => c.label))];
  if (labels.length < 2 || !labels.includes(move.chip.label)) return null;
  const options = labels.slice(0, 4);
  if (!options.includes(move.chip.label)) options[options.length - 1] = move.chip.label;
  return {
    prompt: "The call stack is empty. Which callback does the event loop run next?",
    options: rotate(options, `${k}:${move.chip.label}`).map((t) => ({ value: t, label: t })),
    answer: move.chip.label,
    explanation: `It takes ${move.chip.label} from the ${queueName[move.from] ?? move.from}. ${steps[k + 1].message}`,
  };
}

/** A short text picture of the runtime at a step, for the review page (which has no diagram). */
export function describeState(s: Step) {
  const list = (chips: { label: string }[]) => (chips.length ? chips.map((c) => c.label).join(", ") : "empty");
  return [
    { label: "Console so far", value: s.console.length ? s.console.map((l) => `"${l.text}"`).join(", ") : "nothing yet" },
    { label: "Call stack", value: list(s.stack) },
    { label: "Microtask queue", value: list(s.microtasks) },
    { label: "Task queue", value: list(s.tasks) },
    { label: "Web APIs", value: list(s.webApis) },
  ];
}
