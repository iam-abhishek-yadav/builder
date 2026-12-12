"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Link2, Shuffle } from "lucide-react";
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
import { describeMarks, GridMark, markMap } from "@/components/predict/grid-mark";
import { PredictPanel, PredictToggle } from "@/components/predict/predict-toggle";
import { usePredictMode } from "@/components/predict/use-predict-mode";
import { Button } from "@/components/ui/button";
import {
  colOf,
  COLS,
  decodeGrid,
  encodeGrid,
  heuristics,
  layouts,
  makeLayout,
  MUD_COST,
  pathfindingCode,
  pathfindingShort,
  pathfindingSlugs,
  pathfindingTraits,
  rowOf,
  ROWS,
  runPathfinding,
  type Cell,
  type Grid,
  type Heuristic,
  type Layout,
  type PathfindingSlug,
  type PathRun,
} from "@/lib/dsa/pathfinding/engine";
import { randomSeed, stepAtTick } from "@/lib/dsa/shared";
import { pathCheckpoints, pathPuzzle } from "@/lib/predict/grid";
import { cn } from "@/lib/utils";

type Tool = "wall" | "mud" | "erase";
type Lane = { slug: PathfindingSlug; name: string; run: PathRun; ops: number[]; total: number };

function makeLane(slug: PathfindingSlug, grid: Grid, h: Heuristic): Lane {
  const run = runPathfinding(slug, grid, h);
  return { slug, name: pathfindingShort[slug], run, ops: run.steps.map((s) => s.ops), total: run.total };
}

const tools: { value: Tool; label: string }[] = [
  { value: "wall", label: "Wall" },
  { value: "mud", label: `Mud (cost ${MUD_COST})` },
  { value: "erase", label: "Erase" },
];

const toolCell: Record<Tool, Cell> = { wall: 1, mud: 2, erase: 0 };

/**
 * Plays a pathfinding search on an editable grid. Draw walls and mud, drag the start and goal,
 * or load a layout; race a second algorithm on the same grid, where each tick is one expanded
 * cell. "Copy link" puts the grid in the URL so a maze can be shared.
 */
export function PathfindingVisualizer({ slug, initialLayout }: { slug: PathfindingSlug; initialLayout: Layout }) {
  const [grid, setGrid] = useState(() => makeLayout(initialLayout));
  const [layout, setLayout] = useState<Layout | "custom">(initialLayout);
  const [tool, setTool] = useState<Tool>("wall");
  const [heuristic, setHeuristic] = useState<Heuristic>("manhattan");
  const [opponent, setOpponent] = useState<PathfindingSlug | null>(null);
  const [copied, setCopied] = useState(false);
  const [predicting, setPredicting] = useState(false);

  const main = useMemo(() => makeLane(slug, grid, heuristic), [slug, grid, heuristic]);
  const rival = useMemo(() => (opponent ? makeLane(opponent, grid, heuristic) : null), [opponent, grid, heuristic]);

  const pb = usePlayback(rival ? Math.max(main.total, rival.total) : main.run.steps.length - 1, 5);
  const { at, end } = pb;
  const stepIdx = (lane: Lane) => (rival ? stepAtTick(lane.ops, at) : at);
  const step = main.run.steps[stepIdx(main)];

  const checkpoints = useMemo(() => (rival ? [] : pathCheckpoints(main.run)), [rival, main.run]);
  const predict = usePredictMode({ pb, checkpoints, explainerKey: `dsa/pathfinding/${slug}`, enabled: predicting && !rival });
  const puzzle = predict.pending !== null ? pathPuzzle(main.run, predict.pending, pathfindingShort[slug], COLS) : null;
  const marks = markMap(puzzle);

  function restart() {
    pb.reset();
    predict.reset();
  }

  // A shared link (?w=…&s=…&t=…) opens that grid. Read after mount so the page stays prerendered.
  const loadedLink = useRef(false);
  useEffect(() => {
    if (loadedLink.current) return;
    loadedLink.current = true;
    const q = new URLSearchParams(window.location.search);
    const shared = decodeGrid(q.get("w"), q.get("s"), q.get("t"));
    const vs = q.get("vs") as PathfindingSlug | null;
    const h = q.get("h") as Heuristic | null;
    if (!shared && !vs && !h) return;
    // One-off sync from the URL on mount; nothing else writes these from outside.
    queueMicrotask(() => {
      if (shared) {
        setGrid(shared);
        setLayout("custom");
      }
      if (vs && vs !== slug && pathfindingSlugs.includes(vs)) setOpponent(vs);
      if (h && heuristics.some((x) => x.value === h)) setHeuristic(h);
    });
  }, [slug]);

  function edit(next: Grid) {
    setGrid(next);
    setLayout("custom");
    restart();
  }

  function loadLayout(l: Layout, seed?: number) {
    setGrid(makeLayout(l, seed));
    setLayout(l);
    restart();
  }

  async function copyLink() {
    const e = encodeGrid(grid);
    const q = new URLSearchParams({ w: e.w, s: e.s, t: e.t });
    if (opponent) q.set("vs", opponent);
    if (heuristic !== "manhattan") q.set("h", heuristic);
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

  const usesHeuristic = pathfindingTraits[slug].heuristic || (opponent !== null && pathfindingTraits[opponent].heuristic);
  const lanes = rival ? [main, rival] : [main];
  const bidirectional = slug === "bidirectional-bfs" || opponent === "bidirectional-bfs";

  let statusText = puzzle ? "Paused. Which marked cell comes next? Pick your answer below." : step.note;
  if (rival) {
    statusText = raceStatus(main, rival, at, "cells explored", "on the same grid");
    if (at >= end) {
      if (!main.run.path.length) statusText += " There is no path.";
      else if (main.run.cost !== rival.run.cost && main.total === rival.total) {
        const [cheap, dear] = main.run.cost < rival.run.cost ? [main, rival] : [rival, main];
        statusText += ` But ${cheap.name} found the cheaper path: cost ${cheap.run.cost} vs ${dear.run.cost}.`;
      } else if (main.run.cost !== rival.run.cost)
        statusText += ` Path cost: ${main.name} ${main.run.cost}, ${rival.name} ${rival.run.cost}.`;
      else statusText += ` Both paths cost ${main.run.cost}.`;
    }
  }

  const done = at >= end;
  const layoutId = useId();
  const heuristicId = useId();
  const canReseed = layout === "maze" || layout === "random";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <div className="min-w-0 space-y-4">
        <section aria-label="Visualization" className="rounded-xl border bg-card p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium">{rival ? "Race" : pathfindingShort[slug]}</p>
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
                options={pathfindingSlugs.filter((s) => s !== slug).map((s) => ({ value: s, label: pathfindingShort[s] }))}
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
                      unit="cells"
                      stats={`${lane.run.steps[k].ops} explored${finished && lane.run.path.length ? ` · path ${lane.run.path.length - 1} · cost ${lane.run.cost}` : ""}`}
                    />
                    <Board grid={grid} run={lane.run} k={k} onEdit={edit} tool={tool} />
                    <LaneProgress tick={at} total={lane.total} />
                  </div>
                );
              })}
            </div>
          ) : (
            <Board grid={grid} run={main.run} k={at} onEdit={edit} tool={tool} marks={marks} />
          )}

          <p className="mt-4 min-h-10 text-sm text-pretty" aria-live={pb.running ? "off" : "polite"}>
            {statusText}
          </p>
          <PlaybackControls
            pb={pb}
            racing={rival !== null}
            hint={rival ? "Each tick is one cell explored, for both algorithms." : "Draw on the grid, or drag S and G."}
          />
          {predicting && !rival ? (
            <PredictPanel
              mode={predict}
              puzzle={puzzle}
              onContinue={pb.togglePlay}
              emptyText="No questions on this grid. Try another layout."
              idleText={at === 0 ? `Press Play. The search stops ${predict.score.total} times for you to guess the next cell.` : undefined}
            />
          ) : null}
        </section>

        <section aria-label="Settings" className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2 sm:p-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={layoutId} className="text-sm font-medium">
              Layout
            </label>
            <div className="flex gap-2">
              <select
                id={layoutId}
                value={layout}
                onChange={(e) => {
                  const v = e.target.value as Layout | "custom";
                  if (v !== "custom") loadLayout(v);
                }}
                className={cn(selectClass, "min-w-0 flex-1")}
              >
                {layouts.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
                <option value="custom" disabled>
                  Your drawing
                </option>
              </select>
              <Button
                variant="outline"
                size="icon"
                onClick={() => loadLayout(canReseed ? (layout as Layout) : "maze", randomSeed())}
                aria-label={canReseed ? `New ${layout === "maze" ? "maze" : "random walls"}` : "Generate a maze"}
                title={canReseed ? "Generate another" : "Generate a maze"}
              >
                <Shuffle />
              </Button>
            </div>
            <Link href="/learn/dsa/maze-generation/recursive-division" className="self-start text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              See how mazes are generated
            </Link>
          </div>
          <SpeedSlider pb={pb} />

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Draw</legend>
            <div className="flex w-max gap-1 rounded-lg border p-1 text-sm">
              {tools.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={tool === t.value}
                  onClick={() => setTool(t.value)}
                  className={cn(
                    "rounded-md px-2.5 py-1 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    tool === t.value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>

          {usesHeuristic ? (
            <div className="space-y-1.5">
              <label htmlFor={heuristicId} className="text-sm font-medium">
                Heuristic h
              </label>
              <select
                id={heuristicId}
                value={heuristic}
                onChange={(e) => {
                  setHeuristic(e.target.value as Heuristic);
                  restart();
                }}
                className={cn(selectClass, "w-full")}
              >
                {heuristics.map((h) => (
                  <option key={h.value} value={h.value}>
                    {h.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                {heuristics.find((h) => h.value === heuristic)?.hint}
                {heuristic === "zero" && (slug === "greedy-best-first" || opponent === "greedy-best-first")
                  ? " Greedy needs a real guess, so it keeps using Manhattan."
                  : ""}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Share</p>
              <ShareButton copied={copied} onClick={copyLink} />
            </div>
          )}
          {usesHeuristic ? (
            <div className="space-y-1.5 sm:col-span-2">
              <ShareButton copied={copied} onClick={copyLink} />
            </div>
          ) : null}
        </section>
      </div>

      <div className="min-w-0 space-y-4">
        <Stats
          items={[
            { label: rival ? "Tick" : "Step", value: rival ? `${at}/${end}` : `${at + 1}/${end + 1}` },
            { label: "Explored", value: step.ops },
            {
              label: "Path · cost",
              value: done && !rival ? (main.run.path.length ? `${main.run.path.length - 1} · ${main.run.cost}` : "none") : "—",
            },
          ]}
        />
        <CodePanel code={pathfindingCode[slug]} line={step.line} title={rival ? pathfindingShort[slug] : undefined} />
        {rival ? <CodePanel code={pathfindingCode[rival.slug]} line={rival.run.steps[stepIdx(rival)].line} title={rival.name} /> : null}
        <Legend
          items={[
            { label: "Start", className: cellClass.start },
            { label: "Goal", className: cellClass.goal },
            { label: "Wall", className: cellClass.wall },
            { label: `Mud (costs ${MUD_COST})`, className: cellClass.mud },
            { label: bidirectional ? "Queued (from start)" : "Queued (frontier)", className: cellClass.frontier },
            { label: bidirectional ? "Explored (from start)" : "Explored", className: cellClass.visited },
            ...(bidirectional
              ? [
                  { label: "Queued (from goal)", className: cellClass.frontierB },
                  { label: "Explored (from goal)", className: cellClass.visitedB },
                ]
              : []),
            { label: "Expanding now", className: cellClass.current },
            { label: "Final path", className: cellClass.path },
          ]}
        />
      </div>
    </div>
  );
}

function ShareButton({ copied, onClick }: { copied: boolean; onClick: () => void }) {
  return (
    <>
      <Button variant="outline" onClick={onClick} className="w-full sm:w-auto">
        {copied ? <Check /> : <Link2 />}
        {copied ? "Link copied" : "Copy link to this grid"}
      </Button>
      <span className="sr-only" aria-live="polite">
        {copied ? "Link copied to the clipboard" : ""}
      </span>
    </>
  );
}

const cellClass = {
  open: "bg-card",
  wall: "bg-foreground/80",
  mud: "bg-amber-800/40 dark:bg-amber-600/40",
  frontier: "bg-sky-500/70",
  visited: "bg-sky-400/35",
  frontierB: "bg-violet-500/70",
  visitedB: "bg-violet-400/35",
  current: "bg-viz-current",
  path: "bg-yellow-400",
  start: "bg-emerald-600",
  goal: "bg-rose-600",
};

const cellName = (g: Grid, i: number) =>
  i === g.start ? "start" : i === g.goal ? "goal" : g.cells[i] === 1 ? "wall" : g.cells[i] === 2 ? "mud" : "open";

/**
 * The grid. Pointer: paint with the tool (painting over the same type erases), or drag S / G.
 * Keyboard: arrows move a cursor, Space or Enter paints, S and G move the start and goal.
 */
function Board({
  grid,
  run,
  k,
  onEdit,
  tool,
  marks,
}: {
  grid: Grid;
  run: PathRun;
  k: number;
  onEdit: (g: Grid) => void;
  tool: Tool;
  /** Predict mode: labelled cells the open question asks about. */
  marks?: Map<number, string>;
}) {
  const drag = useRef<{ kind: "start" | "goal" } | { kind: "paint"; value: Cell } | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [announce, setAnnounce] = useState("");
  const hintId = useId();
  // Latest grid for pointer moves within one gesture (state updates are batched).
  const live = useRef(grid);
  useEffect(() => {
    live.current = grid;
  }, [grid]);

  const last = run.steps.length - 1;
  const step = run.steps[Math.min(k, last)];
  const onPath = useMemo(() => new Set(run.path), [run.path]);
  const showPath = k >= last;

  function apply(i: number) {
    const g = live.current;
    const d = drag.current;
    if (!d) return;
    if (d.kind !== "paint") {
      const other = d.kind === "start" ? g.goal : g.start;
      if (i === other || g.cells[i] === 1 || g[d.kind] === i) return;
      const next = { ...g, [d.kind]: i };
      live.current = next;
      onEdit(next);
      return;
    }
    if (i === g.start || i === g.goal || g.cells[i] === d.value) return;
    const cells = [...g.cells];
    cells[i] = d.value;
    const next = { ...g, cells };
    live.current = next;
    onEdit(next);
  }

  function begin(i: number) {
    const g = live.current;
    if (i === g.start) drag.current = { kind: "start" };
    else if (i === g.goal) drag.current = { kind: "goal" };
    else {
      const v = toolCell[tool];
      drag.current = { kind: "paint", value: g.cells[i] === v ? 0 : v };
      apply(i);
    }
  }

  const cellAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-i]");
    return el ? Number(el.dataset.i) : null;
  };

  function onKeyDown(e: React.KeyboardEvent) {
    const cur = cursor ?? grid.start;
    const moves: Record<string, number> = { ArrowUp: -COLS, ArrowDown: COLS, ArrowLeft: -1, ArrowRight: 1 };
    let handled = true;
    if (e.key in moves) {
      const r = rowOf(cur) + (e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0);
      const c = colOf(cur) + (e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0);
      if (r >= 0 && c >= 0 && r < ROWS && c < COLS) {
        const next = r * COLS + c;
        setCursor(next);
        setAnnounce(`Row ${r}, column ${c}: ${cellName(grid, next)}`);
      }
    } else if (e.key === " " || e.key === "Enter") {
      if (cur !== grid.start && cur !== grid.goal) {
        begin(cur);
        drag.current = null;
        setAnnounce(`Row ${rowOf(cur)}, column ${colOf(cur)}: ${cellName(live.current, cur)}`);
      }
    } else if (e.key === "s" || e.key === "g") {
      drag.current = { kind: e.key === "s" ? "start" : "goal" };
      apply(cur);
      drag.current = null;
      setAnnounce(`${e.key === "s" ? "Start" : "Goal"} moved to row ${rowOf(cur)}, column ${colOf(cur)}`);
    } else handled = false;
    if (handled) {
      e.preventDefault();
      // Keep Space and arrows from also driving the playback controls.
      e.stopPropagation();
    }
  }

  return (
    <div>
      <div
        role="application"
        tabIndex={0}
        aria-label={`Grid, ${ROWS} rows by ${COLS} columns. ${run.steps[last].note}`}
        aria-describedby={hintId}
        onKeyDown={onKeyDown}
        onFocus={() => setCursor((c) => c ?? grid.start)}
        onBlur={() => setCursor(null)}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const i = cellAt(e.clientX, e.clientY);
          if (i === null) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          begin(i);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const i = cellAt(e.clientX, e.clientY);
          if (i !== null) apply(i);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        className="grid cursor-crosshair touch-none gap-px overflow-hidden rounded-md border bg-border outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50"
        style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
      >
        {grid.cells.map((cell, i) => {
          const visited = run.visitedAt[i] <= k;
          const seen = run.seenAt[i] <= k;
          const fromGoal = run.side[i] === 1;
          const overlay =
            i === grid.start
              ? cellClass.start
              : i === grid.goal
                ? cellClass.goal
                : showPath && onPath.has(i)
                  ? cellClass.path
                  : step.cell === i
                    ? cellClass.current
                    : visited
                      ? fromGoal
                        ? cellClass.visitedB
                        : cellClass.visited
                      : seen
                        ? fromGoal
                          ? cellClass.frontierB
                          : cellClass.frontier
                        : null;
          return (
            <div
              key={i}
              data-i={i}
              className={cn(
                "relative aspect-square",
                cell === 1 ? cellClass.wall : cell === 2 ? cellClass.mud : cellClass.open,
                cursor === i && "z-10 outline-2 outline-offset-0 outline-foreground",
              )}
            >
              {overlay ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-0 grid place-items-center text-[9px] font-bold text-white transition-colors duration-100 motion-reduce:transition-none sm:text-[11px]",
                    overlay,
                  )}
                >
                  {i === grid.start ? "S" : i === grid.goal ? "G" : null}
                </span>
              ) : null}
              {marks?.has(i) ? <GridMark label={marks.get(i)!} /> : null}
            </div>
          );
        })}
      </div>
      <p id={hintId} className="sr-only">
        Arrow keys move the cursor. Space or Enter paints the selected tool. S moves the start and G moves the goal to the cursor.
        {marks?.size ? ` ${describeMarks(marks, COLS)}` : ""}
      </p>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
