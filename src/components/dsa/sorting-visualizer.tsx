"use client";

import { useMemo, useId, useState } from "react";
import { Shuffle } from "lucide-react";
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
import { PredictCard } from "@/components/predict/predict-card";
import { PredictScore, PredictToggle } from "@/components/predict/predict-toggle";
import { usePredictMode } from "@/components/predict/use-predict-mode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { stepAtTick } from "@/lib/dsa/shared";
import { sortingCheckpoints, sortingPuzzle } from "@/lib/predict/sorting";
import {
  getSortingCode,
  makeInput,
  MAX_SIZE,
  MIN_SIZE,
  operationsPerStep,
  parseCustomInput,
  recordSort,
  sortingNames,
  sortingSlugs,
  type InputPreset,
  type SortingSlug,
  type SortStep,
} from "@/lib/dsa/sorting/engine";
import { cn } from "@/lib/utils";

const INITIAL_SIZE = 16;
/** Fixed seed so the first render matches on server and client, and every algorithm starts on the same array. */
const INITIAL_SEED = 7;
/** Predict mode uses a short array, so the choices are easy to read. */
const PREDICT_SIZE = 8;

const presets: { value: InputPreset; label: string }[] = [
  { value: "random", label: "Random" },
  { value: "nearly-sorted", label: "Nearly sorted" },
  { value: "reversed", label: "Reversed" },
  { value: "few-unique", label: "Few unique" },
];

type Lane = {
  slug: SortingSlug;
  name: string;
  steps: SortStep[];
  ops: number[];
  /** Operations needed to finish. */
  total: number;
};

function makeLane(slug: SortingSlug, input: number[]): Lane {
  const steps = recordSort(slug, input);
  const ops = operationsPerStep(steps);
  return { slug, name: sortingNames[slug], steps, ops, total: ops[ops.length - 1] };
}

/**
 * Plays one sorting algorithm step by step. With an opponent picked ("race mode") both run on
 * the same array against a shared clock where each tick is one operation (a comparison or a
 * swap/write) for each algorithm, so the race is fair however many narrative steps each records.
 */
export function SortingVisualizer({ slug }: { slug: SortingSlug }) {
  const { code, movesLabel, usesBuffer } = getSortingCode(slug);
  const [input, setInput] = useState(() => makeInput("random", INITIAL_SIZE, INITIAL_SEED));
  const [preset, setPreset] = useState<InputPreset>("random");
  const [opponent, setOpponent] = useState<SortingSlug | null>(null);
  const [custom, setCustom] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [predicting, setPredicting] = useState(false);

  const scaleMax = Math.max(...input, 1);
  const main = useMemo(() => makeLane(slug, input), [slug, input]);
  const rival = useMemo(() => (opponent ? makeLane(opponent, input) : null), [opponent, input]);
  const racing = rival !== null;

  // Solo: one tick per recorded step. Race: one tick per operation.
  const pb = usePlayback(racing ? Math.max(main.total, rival.total) : main.steps.length - 1);
  const { at, end } = pb;
  const stepOf = (lane: Lane) => (racing ? lane.steps[stepAtTick(lane.ops, at)] : lane.steps[at]);
  const step = stepOf(main);

  const checkpoints = useMemo(() => (racing ? [] : sortingCheckpoints(main.steps)), [racing, main.steps]);
  const predict = usePredictMode({ pb, checkpoints, explainerKey: `dsa/sorting/${slug}`, enabled: predicting && !racing });
  const puzzle = predict.pending !== null ? sortingPuzzle(main.steps, predict.pending) : null;

  function load(next: number[]) {
    setInput(next);
    pb.reset();
    predict.reset();
  }

  function togglePredict(on: boolean) {
    setPredicting(on);
    if (on) {
      setOpponent(null);
      load(makeInput(preset, Math.min(input.length, PREDICT_SIZE)));
    }
  }

  const sizeId = useId();
  const presetId = useId();
  const customId = useId();
  const customErrorId = useId();

  const lanes = racing ? [main, rival] : [main];
  const statusText = racing
    ? raceStatus(main, rival, at, "operations", `on the same ${input.length} values`)
    : puzzle
      ? "Paused. What happens next? Pick your answer below."
      : step.note;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <div className="min-w-0 space-y-4">
        <section aria-label="Visualization" className="rounded-xl border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">{racing ? "Race" : sortingNames[slug]}</p>
            <div className="flex flex-wrap items-center gap-3">
              <PredictToggle on={predicting && !racing} onChange={togglePredict} />
              <RacePicker
                value={opponent}
                options={sortingSlugs.filter((s) => s !== slug).map((s) => ({ value: s, label: sortingNames[s] }))}
                onChange={(v) => {
                  setOpponent(v);
                  if (v) setPredicting(false);
                  pb.reset();
                }}
              />
            </div>
          </div>

          {racing ? (
            <div className="space-y-5">
              {lanes.map((lane) => {
                const s = stepOf(lane);
                const lc = getSortingCode(lane.slug);
                return (
                  <div key={lane.slug} className="space-y-2">
                    <LaneHeader
                      name={lane.name}
                      isMain={lane === main}
                      done={at >= lane.total}
                      place={placeOf(lane, lanes)}
                      total={lane.total}
                      unit="ops"
                      stats={`${s.comparisons} comparisons · ${s.moves} ${lc.movesLabel.toLowerCase()}`}
                    />
                    <Bars step={s} compact scaleMax={scaleMax} showBuffer={lc.usesBuffer} />
                    <LaneProgress tick={at} total={lane.total} />
                  </div>
                );
              })}
            </div>
          ) : (
            <Bars step={step} scaleMax={scaleMax} showBuffer={usesBuffer} />
          )}

          <p className="mt-4 min-h-10 text-sm text-pretty" aria-live={pb.running ? "off" : "polite"}>
            {statusText}
          </p>
          <PlaybackControls
            pb={pb}
            racing={racing}
            hint={racing ? "Each tick is one comparison or one swap/write for both algorithms." : undefined}
          />
          {predicting && !racing ? (
            <div className="mt-4 space-y-3 border-t pt-4">
              {puzzle ? (
                <PredictCard
                  key={predict.pending}
                  puzzle={puzzle}
                  mono
                  onAnswer={predict.answer}
                  onContinue={pb.togglePlay}
                  continueLabel={at >= end ? "Done" : "Keep playing"}
                />
              ) : null}
              <PredictScore
                mode={predict}
                emptyText={
                  slug === "merge-sort"
                    ? "Merge sort works through a buffer, so predict mode has nothing to ask here yet. Try it on another sort."
                    : "No questions in this run. Shuffle for a new array."
                }
              />
              {!puzzle && predict.score.total > 0 && at === 0 ? (
                <p className="text-sm text-muted-foreground">Press Play. The run stops at {predict.score.total} moments for you to guess the next step.</p>
              ) : null}
            </div>
          ) : null}
        </section>

        <section aria-label="Settings" className="grid gap-4 rounded-xl border p-4 sm:grid-cols-3 sm:p-5">
          <div className="space-y-1.5">
            <label htmlFor={presetId} className="text-sm font-medium">
              Input
            </label>
            <div className="flex gap-2">
              <select
                id={presetId}
                value={preset}
                onChange={(e) => {
                  const p = e.target.value as InputPreset;
                  setPreset(p);
                  load(makeInput(p, input.length));
                }}
                className={cn(selectClass, "min-w-0 flex-1")}
              >
                {presets.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              <Button variant="outline" size="icon" onClick={() => load(makeInput(preset, input.length))} aria-label="New array">
                <Shuffle />
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={sizeId} className="flex justify-between text-sm font-medium">
              Size <span className="font-mono text-muted-foreground">{input.length}</span>
            </label>
            <input
              id={sizeId}
              type="range"
              min={MIN_SIZE}
              max={MAX_SIZE}
              value={input.length}
              onChange={(e) => load(makeInput(preset, Number(e.target.value)))}
              className="h-8 w-full accent-brand"
            />
          </div>
          <SpeedSlider pb={pb} />
          <form
            className="space-y-1.5 sm:col-span-3"
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseCustomInput(custom);
              if (typeof parsed === "string") return setCustomError(parsed);
              setCustomError(null);
              load(parsed);
            }}
          >
            <label htmlFor={customId} className="text-sm font-medium">
              Your own numbers
            </label>
            <div className="flex gap-2">
              <Input
                id={customId}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="e.g. 38, 27, 43, 3, 9, 82, 10"
                aria-invalid={customError ? true : undefined}
                aria-describedby={customError ? customErrorId : undefined}
                className="font-mono"
              />
              <Button type="submit" variant="outline">
                Sort these
              </Button>
            </div>
            {customError ? (
              <p id={customErrorId} className="text-sm text-destructive">
                {customError}
              </p>
            ) : null}
          </form>
        </section>
      </div>

      <div className="min-w-0 space-y-4">
        <Stats
          items={[
            { label: racing ? "Tick" : "Step", value: racing ? `${at}/${end}` : `${at + 1}/${end + 1}` },
            { label: "Comparisons", value: step.comparisons },
            { label: movesLabel, value: step.moves },
          ]}
        />
        <CodePanel code={code} line={step.line} title={racing ? sortingNames[slug] : undefined} />
        <Legend
          items={[
            { label: "Comparing", className: barColor.compare },
            { label: "Swapped / written", className: barColor.moved },
            { label: "Pivot / min / key / next slot", className: barColor.marker },
            { label: "In final place", className: barColor.sorted },
            ...(usesBuffer || opponent === "merge-sort"
              ? [{ label: "Empty slot (copied to buffer)", className: "border border-dashed border-foreground/50" }]
              : []),
          ]}
        />
      </div>
    </div>
  );
}

function Bars({
  step,
  compact,
  scaleMax,
  showBuffer,
}: {
  step: SortStep;
  compact?: boolean;
  /** Largest input value: a fixed scale, so bars never resize mid-run. */
  scaleMax: number;
  /** Reserve a row for merge sort's buffer (kept even when empty, so the layout doesn't jump). */
  showBuffer?: boolean;
}) {
  const { array, compare, moved, marker, range, sorted, buffer } = step;
  const sortedSet = new Set(sorted);
  const emptySet = new Set(step.empty);
  const showValues = array.length <= (compact ? 16 : 24);
  const gap = array.length > 32 ? "gap-px" : "gap-1";
  const height = (v: number) => `${Math.max(2, (v / scaleMax) * 100)}%`;

  return (
    <div>
      <div
        role="img"
        aria-label={`Array: ${array.map((v, i) => (emptySet.has(i) ? "empty" : v)).join(", ")}`}
        className={cn("flex items-end", compact ? "h-36 sm:h-44" : "h-64 sm:h-72", gap)}
      >
        {array.map((v, i) => {
          if (emptySet.has(i)) return <Column key={i} showValues={showValues} empty highlight={marker === i} />;
          const state = moved?.includes(i)
            ? "moved"
            : compare?.includes(i)
              ? "compare"
              : marker === i
                ? "marker"
                : sortedSet.has(i)
                  ? "sorted"
                  : "idle";
          const dim = range && (i < range[0] || i > range[1]) && !sortedSet.has(i);
          return (
            <Column key={i} showValues={showValues} value={v} height={height(v)} className={cn(barColor[state], dim && "opacity-30")} />
          );
        })}
      </div>

      {showBuffer ? (
        <div className="mt-3 border-t border-dashed pt-2">
          <p className="mb-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            Buffer{buffer ? "" : " · used while merging"}
          </p>
          <div
            role="img"
            aria-label={
              buffer
                ? `Buffer: ${buffer.values.map((v) => (v === null ? "taken" : v)).join(", ")}`
                : "Buffer: empty"
            }
            className={cn("flex items-end", compact ? "h-16 sm:h-20" : "h-24 sm:h-28", gap)}
          >
            {array.map((_, i) => {
              const x = buffer ? i - buffer.offset : -1;
              if (!buffer || x < 0 || x >= buffer.values.length) return <Column key={i} showValues={showValues} />;
              const v = buffer.values[x];
              // A dashed line marks where the left half ends and the right half starts.
              const split = i === buffer.mid + 1 && "border-l border-dashed border-foreground/40 pl-px";
              if (v === null) return <Column key={i} showValues={showValues} empty className={split || undefined} />;
              return (
                <Column
                  key={i}
                  showValues={showValues}
                  value={v}
                  height={height(v)}
                  wrapperClassName={split || undefined}
                  className={buffer.compare?.includes(i) ? barColor.compare : barColor.idle}
                />
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** One bar slot: a bar, an empty (dashed) slot, or nothing at all. */
function Column({
  value,
  height,
  empty,
  highlight,
  showValues,
  className,
  wrapperClassName,
}: {
  value?: number;
  height?: string;
  empty?: boolean;
  /** An empty slot that is about to be filled. */
  highlight?: boolean;
  showValues: boolean;
  className?: string;
  wrapperClassName?: string;
}) {
  return (
    <div className={cn("flex h-full min-w-0 flex-1 flex-col justify-end", empty && className, wrapperClassName)}>
      {showValues ? (
        <span className="mb-1 h-3.5 text-center font-mono text-[10px] leading-3.5 text-muted-foreground tabular-nums">{value ?? ""}</span>
      ) : null}
      {empty ? (
        <div
          className={cn(
            "h-2.5 rounded-sm border border-dashed",
            highlight ? "border-sky-500 bg-sky-500/25" : "border-foreground/40",
          )}
        />
      ) : height ? (
        <div
          className={cn("rounded-t-sm transition-[height,background-color,opacity] duration-150 motion-reduce:transition-none", className)}
          style={{ height }}
        />
      ) : null}
    </div>
  );
}

const barColor = {
  idle: "bg-foreground/25",
  compare: "bg-amber-400",
  moved: "bg-brand",
  marker: "bg-sky-500",
  sorted: "bg-emerald-500",
} as const;
