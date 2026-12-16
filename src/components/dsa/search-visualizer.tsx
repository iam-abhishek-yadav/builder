"use client";

import { useId, useMemo, useState } from "react";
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
import { PredictPanel, PredictToggle } from "@/components/predict/predict-toggle";
import { usePredictMode } from "@/components/predict/use-predict-mode";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  checksPerStep,
  getSearchCode,
  hasModes,
  makeSearchInput,
  MAX_SEARCH_SIZE,
  MAX_TARGET,
  MIN_SEARCH_SIZE,
  missingValue,
  recordSearch,
  searchingNames,
  searchingSlugs,
  searchModes,
  type SearchingSlug,
  type SearchMode,
  type SearchStep,
} from "@/lib/dsa/searching/engine";
import { stepAtTick } from "@/lib/dsa/shared";
import { searchCheckpoints, searchPuzzle } from "@/lib/predict/searching";
import { cn } from "@/lib/utils";

const INITIAL_SIZE = 16;
/** Fixed seed so the first render matches on server and client. */
const INITIAL_SEED = 11;

type Lane = { slug: SearchingSlug; name: string; steps: SearchStep[]; ops: number[]; total: number };

function makeLane(slug: SearchingSlug, array: number[], target: number, mode: SearchMode): Lane {
  const steps = recordSearch(slug, array, target, mode);
  const ops = checksPerStep(steps);
  return { slug, name: searchingNames[slug], steps, ops, total: ops[ops.length - 1] };
}

const sortAsc = (xs: number[]) => [...xs].sort((a, b) => a - b);

/**
 * Plays a search step by step. Click a bar (or type a number) to choose the target. Racing uses
 * a shared clock where each tick is one check (one element compared with the target).
 */
export function SearchVisualizer({ slug }: { slug: SearchingSlug }) {
  const [initial] = useState(() => makeSearchInput(INITIAL_SIZE, INITIAL_SEED));
  const [values, setValues] = useState(initial.values);
  const [target, setTarget] = useState(initial.target);
  const [targetText, setTargetText] = useState(String(initial.target));
  const [mode, setMode] = useState<SearchMode>("exact");
  const [unsorted, setUnsorted] = useState(false);
  const [opponent, setOpponent] = useState<SearchingSlug | null>(null);
  const [predicting, setPredicting] = useState(false);

  const racing = opponent !== null;
  // Binary search and lower bound need sorted data; linear search can show off on unsorted data.
  const canUnsort = slug === "linear-search" && !racing && mode !== "lower-bound";
  const array = useMemo(() => (unsorted && canUnsort ? values : sortAsc(values)), [values, unsorted, canUnsort]);
  const scaleMax = Math.max(...array, 1);
  const showEnd = mode === "lower-bound";

  const main = useMemo(() => makeLane(slug, array, target, mode), [slug, array, target, mode]);
  const rival = useMemo(() => (opponent ? makeLane(opponent, array, target, hasModes(opponent) ? mode : "exact") : null), [opponent, array, target, mode]);

  const pb = usePlayback(rival ? Math.max(main.total, rival.total) : main.steps.length - 1);
  const { at, end } = pb;
  const stepOf = (lane: Lane) => (rival ? lane.steps[stepAtTick(lane.ops, at)] : lane.steps[at]);
  const step = stepOf(main);
  const code = getSearchCode(slug, mode);

  const binary = slug !== "linear-search";
  // Predict mode knows linear and binary search; the other searches just play.
  const predictable = hasModes(slug);
  const checkpoints = useMemo(() => (rival || !predictable ? [] : searchCheckpoints(main.steps, binary)), [rival, predictable, main.steps, binary]);
  const predict = usePredictMode({ pb, checkpoints, explainerKey: `dsa/searching/${slug}`, enabled: predicting && !rival });
  const puzzle = predict.pending !== null ? searchPuzzle(main.steps, predict.pending, array, target, mode, binary) : null;

  function restart() {
    pb.reset();
    predict.reset();
  }

  function chooseTarget(v: number) {
    setTarget(v);
    setTargetText(String(v));
    restart();
  }

  function newArray(size: number) {
    const next = makeSearchInput(size);
    setValues(next.values);
    chooseTarget(next.target);
  }

  const targetId = useId();
  const sizeId = useId();
  const orderId = useId();

  const lanes = rival ? [main, rival] : [main];
  const statusText = rival
    ? raceStatus(main, rival, at, "checks", `looking for ${target} in the same ${array.length} sorted values`)
    : puzzle
      ? "Paused. What happens next? Pick your answer below."
      : step.note;
  const left = step.range ? step.range[1] - step.range[0] + 1 : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <div className="min-w-0 space-y-4">
        <section aria-label="Visualization" className="rounded-xl border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">
              {rival ? "Race" : searchingNames[slug]}
              <span className="ml-2 font-normal text-muted-foreground">
                target <span className="font-mono text-foreground">{target}</span>
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {predictable ? (
              <PredictToggle
                on={predicting && !rival}
                onChange={(on) => {
                  setPredicting(on);
                  if (on) setOpponent(null);
                  restart();
                }}
              />
              ) : null}
              <RacePicker
                value={opponent}
                options={searchingSlugs.filter((s) => s !== slug && (mode === "exact" || hasModes(s))).map((s) => ({ value: s, label: searchingNames[s] }))}
                onChange={(v) => {
                  setOpponent(v);
                  if (v) setPredicting(false);
                  restart();
                }}
              />
            </div>
          </div>

          {slug === "binary-search" ? (
            <ModeTabs
              mode={mode}
              onChange={(m) => {
                setMode(m);
                // Only linear search can race the first/last/lower-bound variants.
                if (m !== "exact" && opponent && !hasModes(opponent)) setOpponent(null);
                restart();
              }}
            />
          ) : null}

          {rival ? (
            <div className="space-y-5">
              {lanes.map((lane) => {
                const s = stepOf(lane);
                return (
                  <div key={lane.slug} className="space-y-2">
                    <LaneHeader
                      name={lane.name}
                      isMain={lane === main}
                      done={at >= lane.total}
                      place={placeOf(lane, lanes)}
                      total={lane.total}
                      unit={lane.total === 1 ? "check" : "checks"}
                      stats={`${s.comparisons} ${s.comparisons === 1 ? "check" : "checks"}`}
                    />
                    <SearchBars array={array} step={s} target={target} scaleMax={scaleMax} showEnd={showEnd} onPick={chooseTarget} compact />
                    <LaneProgress tick={at} total={lane.total} />
                  </div>
                );
              })}
            </div>
          ) : (
            <SearchBars array={array} step={step} target={target} scaleMax={scaleMax} showEnd={showEnd} onPick={chooseTarget} />
          )}

          <p className="mt-4 min-h-10 text-sm text-pretty" aria-live={pb.running ? "off" : "polite"}>
            {statusText}
          </p>
          <PlaybackControls
            pb={pb}
            racing={rival !== null}
            hint={rival ? "Each tick is one check (one value compared with the target) for both algorithms." : "Click a bar to search for its value."}
          />
          {predicting && !rival ? (
            <PredictPanel
              mode={predict}
              puzzle={puzzle}
              onContinue={pb.togglePlay}
              mono
              emptyText="No questions in this run. Pick another target or shuffle the array."
              idleText={at === 0 ? `Press Play. The run stops at ${predict.score.total} moments for you to guess the next step.` : undefined}
            />
          ) : null}
        </section>

        <section aria-label="Settings" className="grid gap-4 rounded-xl border p-4 sm:grid-cols-3 sm:p-5">
          <div className="space-y-1.5">
            <label htmlFor={targetId} className="text-sm font-medium">
              Target
            </label>
            <div className="flex gap-2">
              <Input
                id={targetId}
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_TARGET}
                value={targetText}
                onChange={(e) => {
                  setTargetText(e.target.value);
                  const v = Number(e.target.value);
                  if (e.target.value !== "" && Number.isInteger(v) && v >= 0 && v <= MAX_TARGET) {
                    setTarget(v);
                    restart();
                  }
                }}
                className="min-w-0 font-mono"
              />
              <Button variant="outline" onClick={() => chooseTarget(missingValue(array))} className="shrink-0">
                Missing value
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={sizeId} className="flex justify-between text-sm font-medium">
              Size <span className="font-mono text-muted-foreground">{array.length}</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id={sizeId}
                type="range"
                min={MIN_SEARCH_SIZE}
                max={MAX_SEARCH_SIZE}
                value={array.length}
                onChange={(e) => newArray(Number(e.target.value))}
                className="h-8 min-w-0 flex-1 accent-foreground"
              />
              <Button variant="outline" size="icon" onClick={() => newArray(array.length)} aria-label="New array">
                <Shuffle />
              </Button>
            </div>
          </div>
          <SpeedSlider pb={pb} />

          {slug === "linear-search" ? (
            <div className="space-y-1.5 sm:col-span-3">
              <label htmlFor={orderId} className="text-sm font-medium">
                Array order
              </label>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <select
                  id={orderId}
                  value={unsorted && canUnsort ? "unsorted" : "sorted"}
                  disabled={!canUnsort}
                  onChange={(e) => {
                    setUnsorted(e.target.value === "unsorted");
                    restart();
                  }}
                  className={selectClass}
                >
                  <option value="sorted">Sorted</option>
                  <option value="unsorted">Unsorted</option>
                </select>
                <p className="text-sm text-muted-foreground">
                  {canUnsort ? "Linear search works on any order. Binary search needs sorted data." : "Racing binary search needs sorted data."}
                </p>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <div className="min-w-0 space-y-4">
        <Stats
          items={[
            { label: rival ? "Tick" : "Step", value: rival ? `${at}/${end}` : `${at + 1}/${end + 1}` },
            { label: "Checks", value: step.comparisons },
            { label: "Left to search", value: step.done ? "—" : left },
          ]}
        />
        <CodePanel code={code} line={step.line} title={rival ? searchingNames[slug] : undefined} />
        <Legend
          items={[
            { label: "Checking now", className: barColor.probe },
            ...(mode === "exact"
              ? []
              : [{ label: mode === "lower-bound" ? "Best answer so far" : "Match found, still looking", className: barColor.candidate }]),
            { label: "Answer", className: barColor.answer },
            { label: "Ruled out", className: "bg-foreground/25 opacity-30" },
            { label: "Target value", className: "h-0 rounded-none border-t-2 border-dashed border-viz-current" },
          ]}
        />
      </div>
    </div>
  );
}

/** "What to find" as a segmented control: it changes the question, so it sits right above the bars. */
function ModeTabs({ mode, onChange }: { mode: SearchMode; onChange: (m: SearchMode) => void }) {
  const hint = searchModes.find((m) => m.value === mode)?.hint;
  return (
    <div className="mb-5">
      <div
        role="radiogroup"
        aria-label="What to find"
        className="-mx-1 overflow-x-auto px-1"
        onKeyDown={(e) => {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          e.preventDefault();
          const i = searchModes.findIndex((m) => m.value === mode);
          const next = searchModes[(i + (e.key === "ArrowRight" ? 1 : -1) + searchModes.length) % searchModes.length];
          onChange(next.value);
          e.currentTarget.querySelector<HTMLButtonElement>(`[data-mode="${next.value}"]`)?.focus();
        }}
      >
        <div className="flex w-max gap-1 rounded-lg border p-1 text-sm">
          {searchModes.map((m) => {
            const active = m.value === mode;
            return (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                data-mode={m.value}
                onClick={() => onChange(m.value)}
                className={cn(
                  "rounded-md px-3 py-1.5 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}

const barColor = {
  idle: "bg-foreground/25",
  probe: "bg-amber-400",
  candidate: "bg-sky-500",
  answer: "bg-emerald-500",
} as const;

function SearchBars({
  array,
  step,
  target,
  scaleMax,
  showEnd,
  onPick,
  compact,
}: {
  array: number[];
  step: SearchStep;
  target: number;
  scaleMax: number;
  /** Show an "end" slot after the last value (index n), for lower bound. */
  showEnd: boolean;
  onPick: (value: number) => void;
  compact?: boolean;
}) {
  const n = array.length;
  const cols = showEnd ? n + 1 : n;
  const showValues = n <= (compact ? 16 : 24);
  const showIndices = n <= 24;
  const gap = cols > 32 ? "gap-px" : "gap-1";
  const { range, probe, answer, done } = step;
  const inRange = (i: number) => range !== null && i >= range[0] && i <= range[1];
  const above = target > scaleMax;
  const lineAt = Math.min(100, (target / scaleMax) * 100);

  const pointersAt = (i: number) => step.pointers.filter((p) => p.index === i).map((p) => p.label);

  const colorOf = (i: number) =>
    done && done.found && done.index === i
      ? barColor.answer
      : probe === i
        ? barColor.probe
        : answer === i
          ? barColor.candidate
          : barColor.idle;

  return (
    <div>
      <div className={cn("relative flex items-end", compact ? "h-36 sm:h-44" : "h-56 sm:h-64", gap)}>
        {array.map((v, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onPick(v)}
            aria-label={`Search for ${v} (index ${i})`}
            title={`Search for ${v}`}
            className="group flex h-full min-w-0 flex-1 cursor-pointer items-end outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn(
                "block w-full rounded-none transition-[height,background-color,opacity] duration-150 group-hover:brightness-110 motion-reduce:transition-none",
                colorOf(i),
                !inRange(i) && colorOf(i) === barColor.idle && "opacity-30",
              )}
              style={{ height: `${Math.max(2, (v / scaleMax) * 100)}%` }}
            />
          </button>
        ))}
        {showEnd ? (
          <div className="flex h-full min-w-0 flex-1 items-end">
            <span
              className={cn(
                "block h-2.5 w-full rounded-sm border border-dashed",
                answer === n ? "border-emerald-500 bg-emerald-500/30" : inRange(n) ? "border-foreground/50" : "border-foreground/20",
              )}
            />
          </div>
        ) : null}
        {/* Target line */}
        <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-viz-current/80" style={{ bottom: `${lineAt}%` }} aria-hidden>
          <span className="absolute -top-5 right-0 rounded bg-background/90 px-1 font-mono text-label text-viz-current">
            target {target}
            {above ? " ↑" : ""}
          </span>
        </div>
      </div>

      {showValues ? (
        <Row cols={cols} gap={gap} className="mt-1 text-label text-muted-foreground">
          {(i) => (i < n ? array[i] : "")}
        </Row>
      ) : null}
      {showIndices ? (
        <Row cols={cols} gap={gap} className="text-[9px] text-muted-foreground/70">
          {(i) => (i < n ? i : "n")}
        </Row>
      ) : null}
      <Row cols={cols} gap={gap} className="min-h-4 text-label font-semibold" aria-hidden>
        {(i) => {
          const labels = pointersAt(i);
          return labels.length ? (
            <span className="flex flex-col leading-3">
              <span aria-hidden>▲</span>
              {labels.map((l) => (
                <span key={l} className={l === "mid" || l === "i" ? "text-amber-700 dark:text-amber-400" : "text-foreground"}>
                  {l}
                </span>
              ))}
            </span>
          ) : null;
        }}
      </Row>
    </div>
  );
}

function Row({
  cols,
  gap,
  className,
  children,
  ...rest
}: {
  cols: number;
  gap: string;
  className?: string;
  children: (i: number) => React.ReactNode;
} & Omit<React.ComponentProps<"div">, "children">) {
  return (
    <div className={cn("flex font-mono tabular-nums", gap, className)} {...rest}>
      {Array.from({ length: cols }, (_, i) => (
        <div key={i} className="flex min-w-0 flex-1 justify-center text-center">
          {children(i)}
        </div>
      ))}
    </div>
  );
}
