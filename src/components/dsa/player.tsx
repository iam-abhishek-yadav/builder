"use client";

import { useEffect, useId, useState } from "react";
import { Equal, Pause, Play, SkipBack, StepBack, StepForward, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Building blocks shared by every DSA visualizer: the playback clock, its controls, the
 * pseudocode panel, stats, legend and race helpers.
 */

/** Delay per tick (ms) for speed levels 1–5. */
export const SPEEDS = [900, 450, 220, 90, 30];

export type Playback = ReturnType<typeof usePlayback>;

/** A clock from 0 to `end` that can play, pause, step and jump. `initialSpeed` is a level from 1 to 5. */
export function usePlayback(end: number, initialSpeed = 3) {
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(initialSpeed);
  const at = Math.min(pos, end);
  const running = playing && at < end;
  const delay = SPEEDS[speed - 1];

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setPos((p) => Math.min(p + 1, end)), delay);
    return () => clearTimeout(t);
  }, [running, pos, delay, end]);

  return {
    at,
    end,
    running,
    speed,
    setSpeed,
    delay,
    reset() {
      setPos(0);
      setPlaying(false);
    },
    togglePlay() {
      if (running) return setPlaying(false);
      if (at >= end) setPos(0);
      setPlaying(true);
    },
    goTo(p: number) {
      setPlaying(false);
      setPos(Math.max(0, Math.min(p, end)));
    },
  };
}

/** Back-to-start, step, play/pause and a scrubber; Space and ←/→ work when focus isn't in a control. */
export function PlaybackControls({ pb, racing, hint }: { pb: Playback; racing: boolean; hint?: string }) {
  const { at, end, running } = pb;
  const playId = useId();
  const nextId = useId();
  const prevId = useId();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, button, a, [contenteditable]")) return;
      const id = e.key === " " ? playId : e.key === "ArrowRight" ? nextId : e.key === "ArrowLeft" ? prevId : null;
      if (!id) return;
      e.preventDefault();
      document.getElementById(id)?.click();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playId, nextId, prevId]);

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => pb.goTo(0)} disabled={at === 0} aria-label="Back to start">
          <SkipBack />
        </Button>
        <Button id={prevId} variant="outline" size="icon" onClick={() => pb.goTo(at - 1)} disabled={at === 0} aria-label="Previous step">
          <StepBack />
        </Button>
        <Button id={playId} onClick={pb.togglePlay} className="min-w-24" aria-label={running ? "Pause" : "Play"}>
          {running ? <Pause /> : <Play />}
          {running ? "Pause" : at >= end ? "Replay" : racing && at === 0 ? "Start race" : "Play"}
        </Button>
        <Button id={nextId} variant="outline" size="icon" onClick={() => pb.goTo(at + 1)} disabled={at >= end} aria-label="Next step">
          <StepForward />
        </Button>
        <input
          type="range"
          min={0}
          max={end}
          value={at}
          onChange={(e) => pb.goTo(Number(e.target.value))}
          aria-label={racing ? "Tick" : "Step"}
          aria-valuetext={racing ? `Tick ${at} of ${end}` : `Step ${at + 1} of ${end + 1}`}
          className="ml-1 h-8 min-w-32 flex-1 accent-foreground"
        />
      </div>
      <p className="mt-2 hidden text-xs text-muted-foreground sm:block">
        {hint ? `${hint} ` : null}
        Keyboard: <Kbd>Space</Kbd> play/pause, <Kbd>←</Kbd> <Kbd>→</Kbd> step.
      </p>
    </>
  );
}

export function SpeedSlider({ pb }: { pb: Playback }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="flex justify-between text-sm font-medium">
        Speed <span className="text-muted-foreground tabular-nums">{pb.speed}×</span>
      </label>
      <input
        id={id}
        type="range"
        min={1}
        max={SPEEDS.length}
        value={pb.speed}
        onChange={(e) => pb.setSpeed(Number(e.target.value))}
        aria-valuetext={`${pb.delay} milliseconds per step`}
        className="h-8 w-full accent-foreground"
      />
    </div>
  );
}

/** "Race against [Nobody | …]" picker. */
export function RacePicker<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (v: T | null) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        Race against
      </label>
      <select id={id} value={value ?? ""} onChange={(e) => onChange((e.target.value || null) as T | null)} className={selectClass}>
        <option value="">Nobody</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30";

export function CodePanel({ code, line, title }: { code: string[]; line: number; title?: string }) {
  return (
    <section aria-label="Pseudocode" className="overflow-hidden rounded-xl border">
      <p className="border-b bg-muted/40 px-4 py-2 font-mono text-xs text-muted-foreground">pseudocode{title ? ` · ${title}` : ""}</p>
      <pre className="overflow-x-auto py-2 font-mono text-[12.5px] leading-6">
        {code.map((text, i) => (
          <div
            key={i}
            aria-current={i === line ? "step" : undefined}
            className={cn(
              "border-l-2 px-4 whitespace-pre",
              i === line ? "border-viz-current bg-viz-current/10 text-foreground" : "border-transparent text-muted-foreground",
            )}
          >
            {text || " "}
          </div>
        ))}
      </pre>
    </section>
  );
}

export function Stats({ items }: { items: { label: string; value: string | number }[] }) {
  return (
    <dl className={cn("grid divide-x rounded-xl border text-center", items.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
      {items.map((it) => (
        <div key={it.label} className="px-2 py-3">
          <dt className="text-xs text-muted-foreground">{it.label}</dt>
          <dd className="mt-0.5 text-lg font-medium tabular-nums">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Legend({ items }: { items: { label: string; className: string }[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2 text-xs text-muted-foreground" aria-label="Legend">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          <span className={cn("size-3 shrink-0 rounded-sm", it.className)} aria-hidden />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border bg-muted px-1 font-mono text-label">{children}</kbd>;
}

/* ---------- Racing ---------- */

export type Racer = { name: string; total: number };

/** Finishing place: 1 for the fastest racer, or "tie" when another racer finished in the same count. */
export function placeOf(r: Racer, all: Racer[]): number | "tie" {
  if (all.some((o) => o !== r && o.total === r.total)) return "tie";
  return 1 + all.filter((o) => o.total < r.total).length;
}

/** One line describing a two-way race at tick `tick`; `unit` is what a tick counts ("operations", "checks"). */
export function raceStatus(a: Racer, b: Racer, tick: number, unit: string, intro: string) {
  if (tick === 0) return `${a.name} vs ${b.name} ${intro}. Press Start race.`;
  const [first, second] = a.total <= b.total ? [a, b] : [b, a];
  if (tick < first.total) return `Racing… ${tick} ${unit} each so far.`;
  if (a.total === b.total) return `It's a tie: both finished in ${a.total} ${unit}.`;
  const ratio = second.total / Math.max(1, first.total);
  const lead = `${first.name} wins with ${first.total} ${unit}`;
  if (tick < second.total) return `${lead}. ${second.name} is still going…`;
  return `${lead}, vs ${second.total} for ${second.name}${ratio >= 1.1 ? ` (${ratio.toFixed(1)}× fewer)` : ""}.`;
}

/** Name row for a race lane, with a "1st · N ops" (or "Tie · N ops") badge once it has finished. */
export function LaneHeader({
  name,
  isMain,
  done,
  place,
  total,
  unit,
  stats,
}: {
  name: string;
  isMain: boolean;
  done: boolean;
  place: number | "tie";
  total: number;
  unit: string;
  stats: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
      <span className="flex items-center gap-2 font-medium">
        {name}
        {isMain ? <span className="text-xs font-normal text-muted-foreground">(this page)</span> : null}
        {done ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
              place === 1 && "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
              place === "tie" && "bg-sky-500/15 text-sky-800 dark:text-sky-300",
              place !== 1 && place !== "tie" && "bg-muted text-muted-foreground",
            )}
          >
            {place === 1 ? <Trophy className="size-3" aria-hidden /> : null}
            {place === "tie" ? <Equal className="size-3" aria-hidden /> : null}
            {place === "tie" ? "Tie" : place === 1 ? "1st" : "2nd"} · {total} {unit}
          </span>
        ) : null}
      </span>
      <span className="text-label text-muted-foreground tabular-nums">{stats}</span>
    </div>
  );
}

export function LaneProgress({ tick, total }: { tick: number; total: number }) {
  const done = tick >= total;
  return (
    <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
      <div
        className={cn("h-full transition-[width] duration-150 motion-reduce:transition-none", done ? "bg-emerald-500" : "bg-viz-current")}
        style={{ width: `${Math.min(100, (tick / Math.max(1, total)) * 100)}%` }}
      />
    </div>
  );
}
