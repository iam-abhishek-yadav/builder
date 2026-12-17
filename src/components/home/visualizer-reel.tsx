"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Pause, Play, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { makeLayout, MUD_COST, runPathfinding, type Grid, type PathfindingSlug, type PathRun } from "@/lib/dsa/pathfinding/engine";
import { makeSearchInput, recordSearch, type SearchStep } from "@/lib/dsa/searching/engine";
import { makeInput, recordSort, type SortingSlug, type SortStep } from "@/lib/dsa/sorting/engine";
import { randomSeed } from "@/lib/dsa/shared";
import { cn } from "@/lib/utils";

/**
 * The landing page's visualizer: real recordings from the DSA engines, played back on their own
 * and rotating through a few algorithms. The first frame is the same on server and client (a
 * fixed quick sort input, paused mid-partition), so the page renders a meaningful still without
 * JavaScript; later runs get fresh random inputs.
 *
 * Playback pauses when the figure is off screen or the tab is hidden. With reduced motion it
 * never starts on its own: the reader presses play or picks an algorithm.
 */

type Slot =
  | { kind: "sort"; slug: SortingSlug; label: string; marker: string }
  | { kind: "search"; slug: "binary-search"; label: string }
  | { kind: "path"; slug: PathfindingSlug; label: string };

const reel: Slot[] = [
  { kind: "sort", slug: "quick-sort", label: "Quick sort", marker: "Pivot" },
  { kind: "search", slug: "binary-search", label: "Binary search" },
  { kind: "sort", slug: "merge-sort", label: "Merge sort", marker: "Split point / next slot" },
  { kind: "path", slug: "a-star", label: "A* search" },
  { kind: "sort", slug: "heap-sort", label: "Heap sort", marker: "Largest child" },
  { kind: "path", slug: "dijkstra", label: "Dijkstra" },
];

const hrefOf = (s: Slot) =>
  `/learn/dsa/${s.kind === "sort" ? "sorting" : s.kind === "search" ? "searching" : "pathfinding"}/${s.slug}`;

type Run =
  | { kind: "sort"; steps: SortStep[]; max: number }
  | { kind: "search"; steps: SearchStep[]; values: number[]; target: number; max: number }
  | { kind: "path"; grid: Grid; run: PathRun };

const stepCount = (r: Run) => (r.kind === "path" ? r.run.steps.length : r.steps.length);
const noteOf = (r: Run, at: number) => (r.kind === "path" ? r.run.steps[at].note : r.steps[at].note);

const SIZE = 16;

function makeRun(slot: Slot): Run {
  if (slot.kind === "sort") {
    const input = makeInput("random", SIZE);
    return { kind: "sort", steps: recordSort(slot.slug, input), max: Math.max(...input) };
  }
  if (slot.kind === "search") {
    const { values, target } = makeSearchInput(SIZE);
    const sorted = [...values].sort((a, b) => a - b);
    return { kind: "search", steps: recordSearch("binary-search", sorted, target, "exact"), values: sorted, target, max: Math.max(...sorted, target) };
  }
  if (slot.slug === "dijkstra") {
    const grid = makeLayout("swamp");
    return { kind: "path", grid, run: runPathfinding("dijkstra", grid) };
  }
  // Random walls look best for A*, but some seeds wall the goal off: retry, then fall back.
  for (let tries = 0; tries < 8; tries++) {
    const grid = makeLayout("random", randomSeed());
    const run = runPathfinding(slot.slug, grid);
    if (run.path.length) return { kind: "path", grid, run };
  }
  const grid = makeLayout("trap");
  return { kind: "path", grid, run: runPathfinding(slot.slug, grid) };
}

// The first frame: a fixed input paused on a pivot comparison, identical on server and client.
const FIRST_INPUT = [42, 17, 88, 63, 8, 71, 35, 94, 23, 56, 12, 79, 48, 30, 66, 5];
const firstSteps = recordSort("quick-sort", FIRST_INPUT);
const firstRun: Run = { kind: "sort", steps: firstSteps, max: Math.max(...FIRST_INPUT) };
const firstAt = Math.max(
  0,
  firstSteps.findIndex((s) => s.compare?.length === 1 && s.marker !== undefined && s.sorted.length >= 6 && s.note.includes("Yes")),
);

/** Each run plays in about this long, whatever its step count… */
const PLAY_MS = 9_000;
/** …then holds its last frame so a run takes at least this long in all. */
const SLOT_MS = 12_000;
const MIN_HOLD_MS = 2_500;
const MIN_TICK_MS = 50;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const prefersReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;
function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function VisualizerReel() {
  const [state, setState] = useState({ index: 0, run: firstRun, at: firstAt });
  // null until the reader presses play or pause: then it plays unless they prefer reduced motion.
  const [choice, setChoice] = useState<boolean | null>(null);
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => true);
  const playing = choice ?? !reducedMotion;
  const [onScreen, setOnScreen] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const root = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLDivElement>(null);

  const { index, run, at } = state;
  const slot = reel[index];
  const last = stepCount(run) - 1;
  // Long runs (a few hundred grid steps) advance several steps a tick to fit in PLAY_MS.
  const stride = Math.max(1, Math.ceil((stepCount(run) * MIN_TICK_MS) / PLAY_MS));
  const ticks = Math.ceil(stepCount(run) / stride);
  const delay = Math.min(450, Math.max(MIN_TICK_MS, PLAY_MS / ticks));
  const hold = Math.max(MIN_HOLD_MS, SLOT_MS - delay * ticks);
  const active = playing && onScreen && tabVisible;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    const onVis = () => setTabVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const t = setTimeout(
      () => {
        if (at < last) setState((s) => ({ ...s, at: Math.min(s.at + stride, last) }));
        else {
          const next = (index + 1) % reel.length;
          setState({ index: next, run: makeRun(reel[next]), at: 0 });
        }
      },
      at < last ? delay : hold,
    );
    return () => clearTimeout(t);
  }, [active, at, last, stride, delay, hold, index]);

  // On a phone the tabs scroll sideways: keep the playing one in view as the reel rotates. Scroll
  // only the tab strip, never the page.
  useEffect(() => {
    const strip = tabs.current;
    const tab = strip?.children[index] as HTMLElement | undefined;
    if (!strip || !tab || strip.scrollWidth <= strip.clientWidth) return;
    const left = tab.offsetLeft - strip.offsetLeft;
    if (left < strip.scrollLeft || left + tab.offsetWidth > strip.scrollLeft + strip.clientWidth)
      strip.scrollTo({ left: left - (strip.clientWidth - tab.offsetWidth) / 2, behavior: reducedMotion ? "auto" : "smooth" });
  }, [index, reducedMotion]);

  const go = (i: number) => setState({ index: i, run: makeRun(reel[i]), at: 0 });

  return (
    <figure ref={root} className="min-w-0 lg:col-span-8" aria-label="Algorithm visualizer preview">
      <div className="rounded-lg border p-3 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div
            ref={tabs}
            className="relative -mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Algorithms"
          >
            {reel.map((s, i) => (
              <button
                key={s.slug}
                type="button"
                onClick={() => go(i)}
                aria-pressed={i === index}
                className={cn(
                  "relative h-10 shrink-0 rounded-md px-2 whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:h-8",
                  i === index ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s.label}
                {i === index ? (
                  <span aria-hidden className="absolute inset-x-2 bottom-1 h-0.5 bg-foreground/15 sm:bottom-0">
                    <span className="block h-full bg-foreground" style={{ width: `${((at + 1) / (last + 1)) * 100}%` }} />
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon-sm" className="size-10 sm:size-7" onClick={() => setChoice(!playing)} aria-label={playing ? "Pause" : "Play"}>
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button variant="ghost" size="icon-sm" className="size-10 sm:size-7" onClick={() => go((index + 1) % reel.length)} aria-label="Next algorithm">
              <SkipForward />
            </Button>
          </div>
        </div>

        <div className="mt-3 h-52 sm:mt-4 sm:h-80">
          {run.kind === "sort" ? (
            <SortBars step={run.steps[at]} max={run.max} />
          ) : run.kind === "search" ? (
            <SearchBars step={run.steps[at]} values={run.values} target={run.target} max={run.max} />
          ) : run.kind === "path" ? (
            <PathGrid grid={run.grid} run={run.run} at={at} done={at === last} />
          ) : null}
        </div>

        <Legend slot={slot} run={run} />
      </div>
      <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-sm">
        <span className="min-h-15 min-w-0 basis-full text-muted-foreground sm:min-h-0 sm:basis-0 sm:grow">
          <span className="font-medium text-foreground">{slot.label}</span>, step {at + 1} of {last + 1}: {noteOf(run, at)}
        </span>
        <Link href={hrefOf(slot)} className="inline-flex items-center gap-1 font-medium hover:underline hover:underline-offset-4">
          Run it yourself <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </figcaption>
    </figure>
  );
}

/* ---------- Views ---------- */

const sortColor = {
  compare: "bg-amber-400",
  moved: "bg-viz-current",
  marker: "bg-sky-500",
  sorted: "bg-emerald-500",
  idle: "bg-foreground/30",
} as const;

const barMotion = "transition-[height,background-color,opacity] duration-150 motion-reduce:transition-none";

function SortBars({ step, max }: { step: SortStep; max: number }) {
  const sorted = new Set(step.sorted);
  const empty = new Set(step.empty);
  return (
    <div className="flex h-full items-end gap-0.5 min-[400px]:gap-1 sm:gap-1.5" role="img" aria-label={`Bars for the values ${step.array.map((v, i) => (empty.has(i) ? "empty" : v)).join(", ")}`}>
      {step.array.map((v, i) => {
        if (empty.has(i)) return <span key={i} className="mark h-2.5 flex-1 border border-dashed border-foreground/50" />;
        const state = step.moved?.includes(i)
          ? "moved"
          : step.compare?.includes(i)
            ? "compare"
            : step.marker === i
              ? "marker"
              : sorted.has(i)
                ? "sorted"
                : "idle";
        const dim = step.range && (i < step.range[0] || i > step.range[1]) && !sorted.has(i);
        return <span key={i} className={cn("mark flex-1", barMotion, sortColor[state], dim && "opacity-30")} style={{ height: `${(v / max) * 100}%` }} />;
      })}
    </div>
  );
}

const searchColor = { probe: "bg-amber-400", candidate: "bg-sky-500", answer: "bg-emerald-500", idle: "bg-foreground/30" } as const;

function SearchBars({ step, values, target, max }: { step: SearchStep; values: number[]; target: number; max: number }) {
  const inRange = (i: number) => step.range !== null && i >= step.range[0] && i <= step.range[1];
  const color = (i: number) =>
    step.done?.found && step.done.index === i ? "answer" : step.probe === i ? "probe" : step.answer === i ? "candidate" : "idle";
  return (
    <div className="flex h-full flex-col">
      <div className="relative flex flex-1 items-end gap-0.5 min-[400px]:gap-1 sm:gap-1.5" role="img" aria-label={`Sorted values ${values.join(", ")}; looking for ${target}`}>
        {values.map((v, i) => (
          <span
            key={i}
            className={cn("mark flex-1", barMotion, searchColor[color(i)], color(i) === "idle" && !inRange(i) && "opacity-30")}
            style={{ height: `${(v / max) * 100}%` }}
          />
        ))}
        <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-viz-current/80" style={{ bottom: `${(target / max) * 100}%` }} aria-hidden>
          <span className="absolute -top-5 left-0 bg-background/90 px-1 font-mono text-label text-viz-current">target {target}</span>
        </div>
      </div>
      <div className="mt-1 flex h-4 gap-0.5 font-mono text-[11px] font-semibold min-[400px]:gap-1 sm:gap-1.5 sm:text-label" aria-hidden>
        {values.map((_, i) => (
          <span key={i} className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap">
            {step.pointers
              .filter((p) => p.index === i)
              .map((p) => p.label)
              .join(" ")}
          </span>
        ))}
      </div>
    </div>
  );
}

const cellFill = {
  open: "fill-foreground/[0.04]",
  wall: "fill-foreground/80",
  mud: "fill-amber-800/40 dark:fill-amber-600/40",
  frontier: "fill-sky-500/70",
  visited: "fill-sky-400/35",
  current: "fill-viz-current",
  path: "fill-yellow-400",
  start: "fill-emerald-600",
  goal: "fill-rose-600",
} as const;

function PathGrid({ grid, run, at, done }: { grid: Grid; run: PathRun; at: number; done: boolean }) {
  const onPath = done ? new Set(run.path) : null;
  const cell = run.steps[at].cell;
  return (
    <svg
      viewBox={`0 0 ${grid.cols} ${grid.rows}`}
      preserveAspectRatio="xMidYMid meet"
      className="size-full"
      role="img"
      aria-label={`A ${grid.rows} by ${grid.cols} grid; ${run.steps[at].ops} cells explored so far${done ? `, path of ${run.path.length - 1} steps found` : ""}`}
    >
      {/* Gaps between cells come from the background showing through. */}
      <rect width={grid.cols} height={grid.rows} className="fill-background" />
      {grid.cells.map((c, i) => {
        const tone =
          i === grid.start
            ? "start"
            : i === grid.goal
              ? "goal"
              : c === 1
                ? "wall"
                : onPath?.has(i)
                  ? "path"
                  : cell === i
                    ? "current"
                    : run.visitedAt[i] <= at
                      ? "visited"
                      : run.seenAt[i] <= at
                        ? "frontier"
                        : c === 2
                          ? "mud"
                          : "open";
        const x = (i % grid.cols) + 0.04;
        const y = Math.floor(i / grid.cols) + 0.04;
        // Mud stays visible under the search's colors: it is why Dijkstra bends around it.
        if (c === 2 && tone !== "mud")
          return (
            <g key={i}>
              <rect x={x} y={y} width={0.92} height={0.92} className={cellFill.mud} />
              <rect x={x} y={y} width={0.92} height={0.92} className={cellFill[tone]} />
            </g>
          );
        return <rect key={i} x={x} y={y} width={0.92} height={0.92} className={cellFill[tone]} />;
      })}
    </svg>
  );
}

function Legend({ slot, run }: { slot: Slot; run: Run }) {
  const items: { label: string; className: string }[] =
    slot.kind === "sort"
      ? [
          { label: "Comparing", className: sortColor.compare },
          { label: "Swapped / written", className: sortColor.moved },
          { label: slot.marker, className: sortColor.marker },
          { label: "In its final place", className: sortColor.sorted },
        ]
      : slot.kind === "search"
        ? [
            { label: "Checking now", className: searchColor.probe },
            { label: "Found", className: searchColor.answer },
            { label: "Ruled out", className: "bg-foreground/30 opacity-30" },
          ]
        : [
            { label: "Start", className: "bg-emerald-600" },
            { label: "Goal", className: "bg-rose-600" },
            { label: "Frontier", className: "bg-sky-500/70" },
            { label: "Explored", className: "bg-sky-400/35" },
            { label: "Shortest path", className: "bg-yellow-400" },
            ...(run.kind === "path" && run.grid.cells.includes(2)
              ? [{ label: `Mud (costs ${MUD_COST})`, className: "bg-amber-800/40 dark:bg-amber-600/40" }]
              : [{ label: "Wall", className: "bg-foreground/80" }]),
          ];
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-label text-muted-foreground sm:mt-4 sm:gap-x-5">
      {items.map((l) => (
        <li key={l.label} className="inline-flex items-center gap-2">
          <span className={cn("mark size-2.5", l.className)} aria-hidden /> {l.label}
        </li>
      ))}
    </ul>
  );
}
