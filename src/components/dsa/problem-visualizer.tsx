"use client";

import { useId, useMemo, useState } from "react";
import {
  CodePanel,
  LaneHeader,
  LaneProgress,
  Legend,
  PlaybackControls,
  placeOf,
  RacePicker,
  raceStatus,
  selectClass,
  SpeedSlider,
  Stats,
  usePlayback,
} from "@/components/dsa/player";
import { StepView } from "@/components/dsa/views";
import { PredictPanel, PredictToggle } from "@/components/predict/predict-toggle";
import { usePredictMode } from "@/components/predict/use-predict-mode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { problemRegistries as registries } from "@/lib/dsa/problems/registry";
import type { Run } from "@/lib/dsa/problems/types";
import { stepAtTick } from "@/lib/dsa/shared";
import { problemCheckpoints, problemPuzzle, problemSuccessors } from "@/lib/predict/problems";
import { cn } from "@/lib/utils";

type Lane = { id: string; name: string; run: Run; ops: number[]; total: number; code: string[] };

function makeLane(id: string, name: string, code: string[], run: Run): Lane {
  const ops = run.steps.map((s) => s.ops);
  return { id, name, run, ops, total: ops[ops.length - 1] ?? 0, code };
}

/**
 * Plays a problem's solution step by step, on a preset or custom input. Race mode runs a rival
 * (brute force, no pruning, plain recursion…) on the same input against a shared operation clock.
 */
export function ProblemVisualizer({ category, slug }: { category: string; slug: string }) {
  const problem = registries[category][slug];
  const [input, setInput] = useState<unknown>(problem.presets[0].input);
  const [presetIdx, setPresetIdx] = useState(0);
  const [text, setText] = useState(() => problem.format(problem.presets[0].input));
  const [error, setError] = useState<string | null>(null);
  const [rivalId, setRivalId] = useState<string | null>(null);
  const [predicting, setPredicting] = useState(false);

  const rival = problem.rivals?.find((r) => r.id === rivalId) ?? null;
  const rivalBlocked = rival?.unavailable?.(input) ?? null;
  const activeRival = rival && !rivalBlocked ? rival : null;

  const main = useMemo(() => makeLane("main", problem.name, problem.code, problem.solve(input)), [problem, input]);
  const other = useMemo(
    () => (activeRival ? makeLane(activeRival.id, activeRival.label, activeRival.code, activeRival.run(input)) : null),
    [activeRival, input],
  );

  const pb = usePlayback(other ? Math.max(main.total, other.total) : main.run.steps.length - 1);
  const { at, end } = pb;
  const stepOf = (lane: Lane) => (other ? lane.run.steps[stepAtTick(lane.ops, at)] : lane.run.steps[at]);
  const step = stepOf(main);
  const [one, many] = problem.opsLabel;

  // Where each line can go next, learned from every example, so short runs still have branches to ask about.
  const examples = useMemo(() => problem.presets.map((p) => problem.solve(p.input)), [problem]);
  const next = useMemo(() => problemSuccessors([main.run, ...examples]), [main.run, examples]);
  const checkpoints = useMemo(() => (other ? [] : problemCheckpoints(main.run, problem.code, next)), [other, main.run, problem.code, next]);
  const predict = usePredictMode({ pb, checkpoints, explainerKey: `dsa/${category}/${slug}`, enabled: predicting && !other });
  const puzzle = predict.pending !== null ? problemPuzzle(main.run, predict.pending, problem.code, next) : null;

  function restart() {
    pb.reset();
    predict.reset();
  }

  function load(next: unknown) {
    setInput(next);
    restart();
  }

  const presetId = useId();
  const customId = useId();
  const errorId = useId();

  const lanes = other ? [main, other] : [main];
  const statusText = other
    ? raceStatus(main, other, at, many, "on the same input")
    : puzzle
      ? "Paused. What happens next? Pick your answer below."
      : step.note;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <div className="min-w-0 space-y-4">
        <section aria-label="Visualization" className="rounded-xl border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">{other ? "Race" : problem.name}</p>
            <div className="flex flex-wrap items-center gap-3">
              <PredictToggle
                on={predicting && !other}
                onChange={(on) => {
                  setPredicting(on);
                  if (on) setRivalId(null);
                  restart();
                }}
              />
              {problem.rivals?.length ? (
                <RacePicker
                  value={rivalId}
                  options={problem.rivals.map((r) => ({ value: r.id, label: r.label }))}
                  onChange={(v) => {
                    setRivalId(v);
                    if (v) setPredicting(false);
                    restart();
                  }}
                />
              ) : null}
            </div>
          </div>
          {rivalBlocked ? (
            <p className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">{rivalBlocked}</p>
          ) : null}

          {other ? (
            <div className="space-y-5">
              {lanes.map((lane) => {
                const s = stepOf(lane);
                return (
                  <div key={lane.id} className="space-y-2">
                    <LaneHeader
                      name={lane.name}
                      isMain={lane === main}
                      done={at >= lane.total}
                      place={placeOf(lane, lanes)}
                      total={lane.total}
                      unit={lane.total === 1 ? one : many}
                      stats={`${s.ops} ${s.ops === 1 ? one : many}`}
                    />
                    <StepView view={s.view} tree={lane.run.tree} compact />
                    <LaneProgress tick={at} total={lane.total} />
                  </div>
                );
              })}
            </div>
          ) : (
            <StepView view={step.view} tree={main.run.tree} />
          )}

          <p className="mt-4 min-h-10 text-sm text-pretty" aria-live={pb.running ? "off" : "polite"}>
            {statusText}
          </p>
          <PlaybackControls pb={pb} racing={other !== null} hint={other ? (problem.raceHint ?? `Each tick is one ${one} for both.`) : undefined} />
          {predicting && !other ? (
            <PredictPanel
              mode={predict}
              puzzle={puzzle}
              onContinue={pb.togglePlay}
              mono
              emptyText="No questions on this input. Try another example."
              idleText={at === 0 ? `Press Play. The run stops at ${predict.score.total} moments for you to guess the next step.` : undefined}
            />
          ) : null}
        </section>

        <section aria-label="Settings" className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2 sm:p-5">
          <div className="space-y-1.5">
            <label htmlFor={presetId} className="text-sm font-medium">
              Example
            </label>
            <select
              id={presetId}
              value={presetIdx}
              onChange={(e) => {
                const i = Number(e.target.value);
                setPresetIdx(i);
                if (i < 0) return;
                const next = problem.presets[i].input;
                setText(problem.format(next));
                setError(null);
                load(next);
              }}
              className={cn(selectClass, "w-full")}
            >
              {problem.presets.map((p, i) => (
                <option key={p.label} value={i}>
                  {p.label}
                </option>
              ))}
              <option value={-1}>Your own input</option>
            </select>
          </div>
          <SpeedSlider pb={pb} />
          <form
            className="space-y-1.5 sm:col-span-2"
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = problem.parse(text);
              if (typeof parsed === "string") return setError(parsed);
              setError(null);
              setPresetIdx(-1);
              load(parsed);
            }}
          >
            <label htmlFor={customId} className="text-sm font-medium">
              Your own input
            </label>
            <div className="flex gap-2">
              <Input
                id={customId}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={problem.inputHint}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className="font-mono"
              />
              <Button type="submit" variant="outline">
                Run
              </Button>
            </div>
            <p id={error ? errorId : undefined} className={cn("text-xs", error ? "text-sm text-destructive" : "text-muted-foreground")}>
              {error ?? `Format: ${problem.inputHint}`}
            </p>
          </form>
        </section>
      </div>

      <div className="min-w-0 space-y-4">
        <Stats
          items={[
            { label: other ? "Tick" : "Step", value: other ? `${at}/${end}` : `${at + 1}/${end + 1}` },
            { label: many[0].toUpperCase() + many.slice(1), value: step.ops },
          ]}
        />
        <CodePanel code={problem.code} line={step.line} title={other ? problem.name : undefined} />
        {other ? <CodePanel code={other.code} line={stepOf(other).line} title={other.name} /> : null}
        <Legend items={problem.legend} />
      </div>
    </div>
  );
}
