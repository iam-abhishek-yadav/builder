import type { PredictPuzzle } from "@/lib/predict/types";

/** The letter drawn on a cell a predict question asks about. Sits above the cell's own colour. */
export function GridMark({ label }: { label: string }) {
  return (
    <span
      aria-hidden
      className="absolute inset-0 z-20 grid place-items-center rounded-sm bg-fuchsia-600 text-[9px] font-bold text-white ring-2 ring-background sm:text-[11px]"
    >
      {label}
    </span>
  );
}

/** Index → label for a puzzle's marks, for quick lookup while rendering a grid. */
export function markMap(puzzle: PredictPuzzle | null | undefined): Map<number, string> {
  return new Map((puzzle?.marks ?? []).map((m) => [m.index, m.label]));
}

/** Screen-reader text saying where each marked cell is. */
export function describeMarks(marks: Map<number, string>, cols: number) {
  return [...marks]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([i, l]) => `Cell ${l} is at row ${Math.floor(i / cols)}, column ${i % cols}.`)
    .join(" ");
}
