"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Link2, Shuffle } from "lucide-react";
import {
  CodePanel,
  LaneHeader,
  LaneProgress,
  Legend,
  PlaybackControls,
  placeOf,
  RacePicker,
  raceStatus,
  SpeedSlider,
  Stats,
  usePlayback,
} from "@/components/dsa/player";
import { describeMarks, GridMark, markMap } from "@/components/predict/grid-mark";
import { PredictPanel, PredictToggle } from "@/components/predict/predict-toggle";
import { usePredictMode } from "@/components/predict/use-predict-mode";
import { Button, buttonVariants } from "@/components/ui/button";
import { generateMaze, mazeCode, mazeShort, mazeSlugs, mazeTraits, type MazeRun, type MazeSlug } from "@/lib/dsa/maze/engine";
import { COLS, encodeGrid, ROWS } from "@/lib/dsa/pathfinding/engine";
import { randomSeed, stepAtTick } from "@/lib/dsa/shared";
import { mazeCheckpoints, mazePuzzle } from "@/lib/predict/grid";
import { cn } from "@/lib/utils";

type Lane = { slug: MazeSlug; name: string; run: MazeRun; ops: number[]; total: number };

function makeLane(slug: MazeSlug, seed: number): Lane {
  const run = generateMaze(slug, seed);
  return { slug, name: mazeShort[slug], run, ops: run.steps.map((s) => s.ops), total: run.total };
}

const DEFAULT_SEED = 7;

const marksLabel: Record<MazeSlug, string | null> = {
  "recursive-backtracker": "Stack (the current tunnel)",
  prims: "Frontier",
  kruskals: "Region just merged",
  "recursive-division": "Chamber being split",
  "binary-tree": null,
  wilsons: "Random walk (loops erased)",
  "aldous-broder": null,
  "hunt-and-kill": "Rooms scanned by the hunt",
  sidewinder: "Current run",
  ellers: "Set being joined",
  "growing-tree": "Active list",
};

/**
 * Plays a maze generator on the pathfinding grid. Compare mode builds a second maze from the same
 * seed side by side; when a maze is finished its solution is drawn, and it can be opened in the
 * pathfinding visualizer.
 */
export function MazeVisualizer({ slug }: { slug: MazeSlug }) {
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [opponent, setOpponent] = useState<MazeSlug | null>(null);
  const [showPath, setShowPath] = useState(true);
  const [copied, setCopied] = useState(false);
  const [predicting, setPredicting] = useState(false);

  const main = useMemo(() => makeLane(slug, seed), [slug, seed]);
  const rival = useMemo(() => (opponent ? makeLane(opponent, seed) : null), [opponent, seed]);

  const pb = usePlayback(rival ? Math.max(main.total, rival.total) : main.run.steps.length - 1, 5);
  const { at, end } = pb;
  const stepIdx = (lane: Lane) => (rival ? stepAtTick(lane.ops, at) : at);
  const step = main.run.steps[stepIdx(main)];
  const done = at >= end;

  const checkpoints = useMemo(() => (rival ? [] : mazeCheckpoints(main.run)), [rival, main.run]);
  const predict = usePredictMode({ pb, checkpoints, explainerKey: `dsa/maze-generation/${slug}`, enabled: predicting && !rival });
  const puzzle = predict.pending !== null ? mazePuzzle(main.run, predict.pending, mazeTraits[slug].builds, COLS) : null;

  function restart() {
    pb.reset();
    predict.reset();
  }

  // ?seed=…&vs=… opens that maze. Read after mount so the page stays prerendered.
  const loadedLink = useRef(false);
  useEffect(() => {
    if (loadedLink.current) return;
    loadedLink.current = true;
    const q = new URLSearchParams(window.location.search);
    const s = Number(q.get("seed"));
    const vs = q.get("vs") as MazeSlug | null;
    const validSeed = q.has("seed") && Number.isInteger(s) && s >= 0 && s < 2 ** 31;
    const validVs = vs !== null && vs !== slug && mazeSlugs.includes(vs);
    if (!validSeed && !validVs) return;
    // One-off sync from the URL on mount.
    queueMicrotask(() => {
      if (validSeed) setSeed(s);
      if (validVs) setOpponent(vs);
    });
  }, [slug]);

  async function copyLink() {
    const q = new URLSearchParams({ seed: String(seed) });
    if (opponent) q.set("vs", opponent);
    const url = `${window.location.origin}${window.location.pathname}?${q}`;
    window.history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the URL bar already holds the link.
    }
  }

  const solveHref = useMemo(() => {
    const e = encodeGrid(main.run.final);
    return `/learn/dsa/pathfinding/a-star?${new URLSearchParams({ w: e.w, s: e.s, t: e.t, vs: "bfs" })}`;
  }, [main.run.final]);

  const lanes = rival ? [main, rival] : [main];
  const pathLen = (l: Lane) => l.run.path.length - 1;

  let statusText = puzzle ? "Paused. Which marked cell changes next? Pick your answer below." : step.note;
  if (rival) {
    statusText = raceStatus(main, rival, at, "steps", "with the same random seed");
    if (done)
      statusText += ` Dead ends: ${main.name} ${main.run.deadEnds}, ${rival.name} ${rival.run.deadEnds}. Path from S to G: ${pathLen(main)} vs ${pathLen(rival)} steps.`;
  }

  const legendMarks = [...new Set(lanes.map((l) => marksLabel[l.slug]).filter((x): x is string => x !== null))];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <div className="min-w-0 space-y-4">
        <section aria-label="Visualization" className="rounded-xl border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">{rival ? "Compare" : mazeShort[slug]}</p>
            <div className="flex flex-wrap items-center gap-3">
              <PredictToggle
                on={predicting && !rival}
                onChange={(on) => {
                  setPredicting(on);
                  if (on) setOpponent(null);
                  restart();
                }}
              />
              <RacePicker
                value={opponent}
                options={mazeSlugs.filter((s) => s !== slug).map((s) => ({ value: s, label: mazeShort[s] }))}
                onChange={(v) => {
                  setOpponent(v);
                  if (v) setPredicting(false);
                  restart();
                }}
              />
            </div>
          </div>

          {rival ? (
            <div className="space-y-5">
              {lanes.map((lane) => {
                const k = stepIdx(lane);
                const finished = at >= lane.total;
                return (
                  <div key={lane.slug} className="space-y-2">
                    <LaneHeader
                      name={lane.name}
                      isMain={lane === main}
                      done={finished}
                      place={placeOf(lane, lanes)}
                      total={lane.total}
                      unit="steps"
                      stats={`${lane.run.steps[k].ops} steps${finished ? ` · ${lane.run.deadEnds} dead ends · path ${pathLen(lane)}` : ""}`}
                    />
                    <MazeBoard run={lane.run} k={k} showPath={showPath} />
                    <LaneProgress tick={at} total={lane.total} />
                  </div>
                );
              })}
            </div>
          ) : (
            <MazeBoard run={main.run} k={at} showPath={showPath} marks={markMap(puzzle)} />
          )}

          <p className="mt-4 min-h-10 text-sm text-pretty" aria-live={pb.running ? "off" : "polite"}>
            {statusText}
          </p>
          <PlaybackControls
            pb={pb}
            racing={rival !== null}
            hint={rival ? "Each tick is one step for both: a wall carved, checked or built, or a backtrack." : undefined}
          />
          {predicting && !rival ? (
            <PredictPanel
              mode={predict}
              puzzle={puzzle}
              onContinue={pb.togglePlay}
              emptyText="No questions in this maze. Make a new one."
              idleText={at === 0 ? `Press Play. The build stops ${predict.score.total} times for you to guess the next cell.` : undefined}
            />
          ) : null}
        </section>

        <section aria-label="Settings" className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2 sm:p-5">
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Maze</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setSeed(randomSeed());
                  restart();
                }}
              >
                <Shuffle />
                New maze
              </Button>
              <span className="font-mono text-xs text-muted-foreground">seed {seed}</span>
            </div>
          </div>
          <SpeedSlider pb={pb} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showPath} onChange={(e) => setShowPath(e.target.checked)} className="size-4 accent-current" />
            Show the path from S to G when done
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={copyLink}>
              {copied ? <Check /> : <Link2 />}
              {copied ? "Link copied" : "Copy link"}
            </Button>
            <span className="sr-only" aria-live="polite">
              {copied ? "Link copied to the clipboard" : ""}
            </span>
            <Link href={solveHref} prefetch={false} className={buttonVariants({ variant: "outline" })}>
              Solve it in the pathfinder
              <ArrowRight />
            </Link>
          </div>
        </section>
      </div>

      <div className="min-w-0 space-y-4">
        <Stats
          items={[
            { label: rival ? "Tick" : "Step", value: rival ? `${at}/${end}` : `${at + 1}/${end + 1}` },
            { label: "Steps taken", value: step.ops },
            { label: "Dead ends · path", value: done && !rival ? `${main.run.deadEnds} · ${pathLen(main)}` : "—" },
          ]}
        />
        <CodePanel code={mazeCode[slug]} line={step.line} title={rival ? mazeShort[slug] : undefined} />
        {rival ? <CodePanel code={mazeCode[rival.slug]} line={rival.run.steps[stepIdx(rival)].line} title={rival.name} /> : null}
        <Legend
          items={[
            { label: "Start", className: cellClass.start },
            { label: "Goal", className: cellClass.goal },
            { label: "Wall", className: cellClass.wall },
            { label: "Passage", className: "border bg-card" },
            ...legendMarks.map((label) => ({ label, className: cellClass.marked })),
            { label: "Working on now", className: cellClass.focus },
            ...(lanes.some((l) => l.slug === "kruskals" || l.slug === "ellers") ? [{ label: "Wall kept (would make a loop)", className: cellClass.reject }] : []),
            { label: "Path from S to G", className: cellClass.path },
          ]}
        />
      </div>
    </div>
  );
}

const cellClass = {
  open: "bg-card",
  wall: "bg-foreground/80",
  marked: "bg-sky-400/45",
  focus: "bg-viz-current",
  reject: "bg-red-500",
  path: "bg-yellow-400",
  start: "bg-emerald-600",
  goal: "bg-rose-600",
};

function MazeBoard({
  run,
  k,
  showPath,
  marks: labels,
}: {
  run: MazeRun;
  k: number;
  showPath: boolean;
  /** Predict mode: labelled cells the open question asks about. */
  marks?: Map<number, string>;
}) {
  const last = run.steps.length - 1;
  const step = run.steps[Math.min(k, last)];
  const finished = k >= last;
  const marks = useMemo(() => new Set(step.marks), [step]);
  const focus = useMemo(() => new Set(step.focus), [step]);
  const onPath = useMemo(() => new Set(run.path), [run.path]);
  const { start, goal } = run.final;

  return (
    <div
      role="img"
      aria-label={`Maze, ${ROWS} rows by ${COLS} columns. ${finished ? run.steps[last].note : step.note}${labels?.size ? ` ${describeMarks(labels, COLS)}` : ""}`}
      className="grid gap-px overflow-hidden rounded-md border bg-border select-none"
      style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
    >
      {run.initial.map((init, i) => {
        const wall = run.flipAt[i] <= k ? init === 0 : init === 1;
        const overlay =
          i === start
            ? cellClass.start
            : i === goal
              ? cellClass.goal
              : finished && showPath && onPath.has(i)
                ? cellClass.path
                : step.reject === i
                  ? cellClass.reject
                  : focus.has(i)
                    ? cellClass.focus
                    : !wall && marks.has(i)
                      ? cellClass.marked
                      : null;
        return (
          <div key={i} className={cn("relative aspect-square", wall ? cellClass.wall : cellClass.open)}>
            {overlay ? (
              <span
                aria-hidden
                className={cn(
                  "absolute inset-0 grid place-items-center text-[9px] font-bold text-white transition-colors duration-100 motion-reduce:transition-none sm:text-[11px]",
                  overlay,
                )}
              >
                {i === start ? "S" : i === goal ? "G" : null}
              </span>
            ) : null}
            {labels?.has(i) ? <GridMark label={labels.get(i)!} /> : null}
          </div>
        );
      })}
    </div>
  );
}
