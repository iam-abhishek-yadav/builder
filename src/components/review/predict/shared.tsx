"use client";

import { PredictCard } from "@/components/predict/predict-card";
import { GridMark } from "@/components/predict/grid-mark";
import { rng } from "@/lib/dsa/shared";
import type { PredictPuzzle } from "@/lib/predict/types";
import { cn } from "@/lib/utils";

/** What every review family gets: the card's visualizer, a seed from the server, and the answer callback. */
export type FamilyProps = { explainerKey: string; seed: number; onAnswer: (correct: boolean) => void };

/** Seeded helpers, so the server render and the browser build the same puzzle. */
export function seeded(seed: number) {
  const rand = rng(seed);
  return {
    rand,
    pick: <T,>(items: readonly T[]) => items[Math.floor(rand() * items.length)],
    seed: () => Math.floor(rand() * 2 ** 31),
  };
}

export function Unbuildable() {
  return <p className="text-sm text-muted-foreground">This one couldn&apos;t be built. Skip it.</p>;
}

/** Context above the question, then the question. */
export function PuzzleFrame({ intro, children, puzzle, onAnswer, mono = true }: { intro: React.ReactNode; children?: React.ReactNode; puzzle: PredictPuzzle; onAnswer: (c: boolean) => void; mono?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground text-pretty">{intro}</p>
        {children}
      </div>
      <PredictCard puzzle={puzzle} mono={mono} onAnswer={onAnswer} />
    </div>
  );
}

/** A small read-only grid: one class per cell, plus the A/B/C marks. */
export function MiniGrid({ cols, count, classOf, text, marks, label }: { cols: number; count: number; classOf: (i: number) => string; text?: (i: number) => string | null; marks: { index: number; label: string }[]; label: string }) {
  const byIndex = new Map(marks.map((m) => [m.index, m.label]));
  return (
    <div role="img" aria-label={label} className="grid gap-px overflow-hidden rounded-md border bg-border select-none" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn("relative grid aspect-square place-items-center text-[8px] font-bold text-white sm:text-[10px]", classOf(i))}>
          {text?.(i)}
          {byIndex.has(i) ? <GridMark label={byIndex.get(i)!} /> : null}
        </div>
      ))}
    </div>
  );
}

export function KeyValues({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="space-y-1.5 text-sm">
      {rows.map((s) => (
        <div key={s.label}>
          <dt className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">{s.label}</dt>
          <dd className="font-mono text-[13px] break-words">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const marksText = (marks: { index: number; label: string }[], cols: number) =>
  marks.map((m) => `Cell ${m.label} is at row ${Math.floor(m.index / cols)}, column ${m.index % cols}.`).join(" ");
