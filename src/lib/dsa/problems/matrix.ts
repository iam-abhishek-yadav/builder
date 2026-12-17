/**
 * Matrix problems: the matrix is a grid view, and one op is one cell read, written or swapped.
 * Client-safe.
 */
import { defineProblem, Recorder, type AnyProblem, type GridView, type Tone, type Var } from "./types";

type Matrix = number[][];

const MAX = 6;

function parseMatrix(text: string, square = false): Matrix | string {
  const rows = text
    .replace(/\]\s*,\s*\[/g, ";")
    .replace(/[[\]]/g, "")
    .split(/[;\n/]/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (!rows.length) return "Enter rows separated by ;, e.g. 1 2 3; 4 5 6; 7 8 9";
  if (rows.length > MAX) return `Use at most ${MAX} rows.`;
  const m: Matrix = [];
  for (const row of rows) {
    const cells = row.split(/[\s,]+/).filter(Boolean).map(Number);
    if (cells.some((x) => !Number.isInteger(x) || x < -99 || x > 99)) return "Use whole numbers from -99 to 99.";
    if (cells.length > MAX) return `Use at most ${MAX} columns.`;
    m.push(cells);
  }
  if (m.some((r) => r.length !== m[0].length)) return "Every row needs the same number of columns.";
  if (square && m.length !== m[0].length) return "The matrix must be square (n × n).";
  return m;
}

const formatMatrix = (m: Matrix) => m.map((r) => r.join(" ")).join("; ");
const clone = (m: Matrix) => m.map((r) => [...r]);
const key = (i: number, j: number) => `${i},${j}`;

function grid(m: (number | null)[][], tone: (i: number, j: number) => Tone | undefined, vars: Var[], results?: GridView["results"]): GridView {
  return {
    kind: "grid",
    cells: m.map((row, i) => row.map((v, j) => ({ text: v === null ? "" : String(v), tone: tone(i, j) ?? "idle" }))),
    vars,
    results,
  };
}

const matrixInput = { inputHint: "rows separated by ;, e.g. 1 2 3; 4 5 6; 7 8 9", format: formatMatrix };

/* ---------- Set Matrix Zeroes ---------- */

const setMatrixZeroes = defineProblem<Matrix>({
  slug: "set-matrix-zeroes",
  name: "Set Matrix Zeroes",
  code: [
    "procedure setZeroes(matrix)  // in place, O(1) extra memory",
    "  firstRow ← row 0 has a 0; firstCol ← column 0 has a 0",
    "  for each cell (i, j) with i ≥ 1 and j ≥ 1",
    "    if matrix[i][j] = 0: matrix[i][0] ← 0; matrix[0][j] ← 0  // mark its row and column",
    "  for each cell (i, j) with i ≥ 1 and j ≥ 1",
    "    if matrix[i][0] = 0 or matrix[0][j] = 0: matrix[i][j] ← 0",
    "  if firstRow: set all of row 0 to 0",
    "  if firstCol: set all of column 0 to 0",
  ],
  opsLabel: ["cell", "cells"],
  raceHint: "Each tick is one cell read or written. Zeroing a whole row and column for every 0 costs O(m + n) per zero.",
  presets: [
    { label: "[[1,1,1],[1,0,1],[1,1,1]]", input: [[1, 1, 1], [1, 0, 1], [1, 1, 1]] },
    { label: "Zero in the first row", input: [[0, 1, 2, 0], [3, 4, 5, 2], [1, 3, 1, 5]] },
    { label: "Many zeros, 6 × 6", input: [[1, 2, 3, 4, 5, 6], [7, 0, 9, 1, 2, 3], [4, 5, 6, 0, 8, 9], [1, 2, 3, 4, 5, 6], [0, 8, 9, 1, 2, 3], [4, 5, 6, 7, 8, 0]] },
  ],
  ...matrixInput,
  parse: (text) => parseMatrix(text),
  solve(input) {
    const r = new Recorder();
    const m = clone(input);
    const rows = m.length;
    const cols = m[0].length;
    const zeros = new Set<string>();
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (input[i][j] === 0) zeros.add(key(i, j));
    const markers = new Set<string>();
    const zeroed = new Set<string>();
    let firstRow = false;
    let firstCol = false;
    const vars = (): Var[] => [
      { label: "firstRow", value: String(firstRow) },
      { label: "firstCol", value: String(firstCol) },
    ];
    const view = (cur?: [number, number], hot: Tone = "active") =>
      grid(m, (i, j) => (cur && cur[0] === i && cur[1] === j ? hot : zeros.has(key(i, j)) ? "bad" : markers.has(key(i, j)) ? "write" : zeroed.has(key(i, j)) ? "compare" : undefined), vars());

    firstRow = m[0].some((v) => v === 0);
    firstCol = m.some((row) => row[0] === 0);
    r.ops += rows + cols - 1;
    r.push(1, `Row 0 and column 0 are about to be used as notepads, so first remember whether they had a 0 of their own: row 0 ${firstRow ? "does" : "doesn't"}, column 0 ${firstCol ? "does" : "doesn't"}.`, view());

    for (let i = 1; i < rows; i++)
      for (let j = 1; j < cols; j++) {
        r.ops++;
        if (m[i][j] !== 0) {
          r.push(3, `matrix[${i}][${j}] = ${m[i][j]}: nothing to mark.`, view([i, j], "active"));
          continue;
        }
        m[i][0] = 0;
        m[0][j] = 0;
        r.ops += 2;
        markers.add(key(i, 0));
        markers.add(key(0, j));
        r.push(3, `A 0 at (${i}, ${j}). Mark row ${i} by writing 0 into matrix[${i}][0], and column ${j} by writing 0 into matrix[0][${j}].`, view([i, j], "bad"));
      }

    for (let i = 1; i < rows; i++)
      for (let j = 1; j < cols; j++) {
        r.ops++;
        if (m[i][0] === 0 || m[0][j] === 0) {
          const why = m[i][0] === 0 ? `row ${i} is marked` : `column ${j} is marked`;
          if (m[i][j] !== 0) zeroed.add(key(i, j));
          m[i][j] = 0;
          r.push(5, `(${i}, ${j}): ${why}, so it becomes 0.`, view([i, j]));
        } else r.push(5, `(${i}, ${j}): neither row ${i} nor column ${j} is marked. Keep ${m[i][j]}.`, view([i, j]));
      }

    if (firstRow) {
      for (let j = 0; j < cols; j++) {
        r.ops++;
        if (m[0][j] !== 0) zeroed.add(key(0, j));
        m[0][j] = 0;
      }
      r.push(6, "Row 0 had a 0 of its own: clear the whole row.", view());
    }
    if (firstCol) {
      for (let i = 0; i < rows; i++) {
        r.ops++;
        if (m[i][0] !== 0) zeroed.add(key(i, 0));
        m[i][0] = 0;
      }
      r.push(7, "Column 0 had a 0 of its own: clear the whole column.", view());
    }
    r.push(0, `Done in ${r.ops} cell reads and writes, O(m·n), with two booleans of extra memory instead of a set of rows and columns.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "copy",
      label: "Copy, then clear a row and column per 0",
      code: [
        "procedure setZeroes(matrix)",
        "  copy ← a copy of matrix  // O(m·n) memory",
        "  for each cell (i, j) of matrix",
        "    if matrix[i][j] = 0",
        "      set row i and column j of copy to 0  // O(m + n) each time",
        "  matrix ← copy",
      ],
      run(input) {
        const r = new Recorder();
        const rows = input.length;
        const cols = input[0].length;
        const copy = clone(input);
        const zeroed = new Set<string>();
        r.ops += rows * cols;
        const view = (cur?: [number, number], line?: { row: number; col: number }) =>
          grid(copy, (i, j) =>
            cur && cur[0] === i && cur[1] === j ? (input[i][j] === 0 ? "bad" : "active") : line && (line.row === i || line.col === j) ? "compare" : zeroed.has(key(i, j)) ? "compare" : input[i][j] === 0 ? "bad" : undefined,
          [{ label: "extra memory", value: `${rows * cols} cells` }]);
        r.push(1, `Copy all ${rows * cols} cells first, so new zeros don't trigger more clearing.`, view());
        for (let i = 0; i < rows; i++)
          for (let j = 0; j < cols; j++) {
            r.ops++;
            if (input[i][j] !== 0) {
              r.push(3, `(${i}, ${j}) = ${input[i][j]}.`, view([i, j]));
              continue;
            }
            for (let k = 0; k < cols; k++) {
              r.ops++;
              if (copy[i][k] !== 0) zeroed.add(key(i, k));
              copy[i][k] = 0;
            }
            for (let k = 0; k < rows; k++) {
              r.ops++;
              if (copy[k][j] !== 0) zeroed.add(key(k, j));
              copy[k][j] = 0;
            }
            r.push(4, `A 0 at (${i}, ${j}): clear row ${i} and column ${j} of the copy, ${rows + cols} more writes.`, view([i, j], { row: i, col: j }));
          }
        r.push(5, `Done after ${r.ops} cell operations, plus a full copy of the matrix in memory.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current cell", className: "border border-viz-current bg-viz-current/15" },
    { label: "A 0 in the input", className: "border border-red-500 bg-red-500/15" },
    { label: "Marker in row 0 / column 0", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Set to 0", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

/* ---------- Spiral Matrix ---------- */

const spiralMatrix = defineProblem<Matrix>({
  slug: "spiral-matrix",
  name: "Spiral Matrix",
  code: [
    "procedure spiralOrder(matrix)",
    "  top ← 0; bottom ← m − 1; left ← 0; right ← n − 1",
    "  while top ≤ bottom and left ≤ right",
    "    read row top, left → right; top ← top + 1",
    "    read column right, top → bottom; right ← right − 1",
    "    if top ≤ bottom: read row bottom, right → left; bottom ← bottom − 1",
    "    if left ≤ right: read column left, bottom → top; left ← left + 1",
    "  return out",
  ],
  opsLabel: ["cell", "cells"],
  raceHint: "Each tick is one cell read or one 'can I step here?' check. Both read every cell once; the rival also keeps an m × n grid of seen cells.",
  presets: [
    { label: "3 × 3", input: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] },
    { label: "3 × 4", input: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]] },
    { label: "Tall: 5 × 2", input: [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]] },
    { label: "5 × 5", input: [[1, 2, 3, 4, 5], [16, 17, 18, 19, 6], [15, 24, 25, 20, 7], [14, 23, 22, 21, 8], [13, 12, 11, 10, 9]] },
  ],
  ...matrixInput,
  parse: (text) => parseMatrix(text),
  solve(m) {
    const r = new Recorder();
    const rows = m.length;
    const cols = m[0].length;
    let top = 0;
    let bottom = rows - 1;
    let left = 0;
    let right = cols - 1;
    const seen = new Set<string>();
    const out: number[] = [];
    const view = (cur?: [number, number]) =>
      grid(
        m,
        (i, j) => (cur && cur[0] === i && cur[1] === j ? "active" : seen.has(key(i, j)) ? "good" : i < top || i > bottom || j < left || j > right ? "dim" : undefined),
        [
          { label: "top", value: String(top) },
          { label: "bottom", value: String(bottom) },
          { label: "left", value: String(left) },
          { label: "right", value: String(right) },
        ],
        { label: "out", items: out.map(String) },
      );
    const read = (i: number, j: number, line: number, note: string) => {
      r.ops++;
      seen.add(key(i, j));
      out.push(m[i][j]);
      r.push(line, note, view([i, j]));
    };
    r.push(1, "Four walls fence in the cells not read yet. Walk along the top wall, then the right, bottom and left, and pull each wall in by one after its side is done.", view());
    while (top <= bottom && left <= right) {
      for (let j = left; j <= right; j++) read(top, j, 3, `Top row ${top}, left to right: read ${m[top][j]}.`);
      top++;
      r.push(3, `Row ${top - 1} is done: top moves down to ${top}.`, view());
      for (let i = top; i <= bottom; i++) read(i, right, 4, `Right column ${right}, top to bottom: read ${m[i][right]}.`);
      right--;
      r.push(4, `Column ${right + 1} is done: right moves in to ${right}.`, view());
      if (top <= bottom) {
        for (let j = right; j >= left; j--) read(bottom, j, 5, `Bottom row ${bottom}, right to left: read ${m[bottom][j]}.`);
        bottom--;
        r.push(5, `Row ${bottom + 1} is done: bottom moves up to ${bottom}.`, view());
      } else r.push(5, "top has passed bottom: there's no bottom row left to read.", view());
      if (left <= right) {
        for (let i = bottom; i >= top; i--) read(i, left, 6, `Left column ${left}, bottom to top: read ${m[i][left]}.`);
        left++;
        r.push(6, `Column ${left - 1} is done: left moves in to ${left}.`, view());
      } else r.push(6, "left has passed right: there's no left column left to read.", view());
    }
    r.push(7, `The walls have crossed: all ${rows * cols} cells read in spiral order, with four variables of extra memory.`, view());
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "simulate",
      label: "Walk and turn at seen cells",
      code: [
        "procedure spiralOrder(matrix)",
        "  seen ← m × n grid of false; (i, j) ← (0, 0); dir ← right",
        "  repeat m × n times",
        "    out.push(matrix[i][j]); seen[i][j] ← true",
        "    if the next cell in dir is off the grid or seen: turn clockwise",
        "    step one cell in dir",
      ],
      run(m) {
        const r = new Recorder();
        const rows = m.length;
        const cols = m[0].length;
        const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
        const names = ["right", "down", "left", "up"];
        const seen = new Set<string>();
        const out: number[] = [];
        let i = 0;
        let j = 0;
        let d = 0;
        const view = (cur?: [number, number], bump?: [number, number]) =>
          grid(m, (a, b) => (cur && cur[0] === a && cur[1] === b ? "active" : bump && bump[0] === a && bump[1] === b ? "bad" : seen.has(key(a, b)) ? "good" : undefined), [{ label: "direction", value: names[d] }, { label: "seen grid", value: `${rows * cols} cells` }], { label: "out", items: out.map(String) });
        r.push(1, "Walk right, and turn clockwise whenever the next cell is off the grid or already read.", view());
        for (let k = 0; k < rows * cols; k++) {
          r.ops++;
          seen.add(key(i, j));
          out.push(m[i][j]);
          r.push(3, `Read ${m[i][j]}.`, view([i, j]));
          if (k === rows * cols - 1) break;
          let ni = i + dirs[d][0];
          let nj = j + dirs[d][1];
          r.ops++;
          if (ni < 0 || ni >= rows || nj < 0 || nj >= cols || seen.has(key(ni, nj))) {
            const inside = ni >= 0 && ni < rows && nj >= 0 && nj < cols;
            d = (d + 1) % 4;
            r.push(4, `The next cell ${inside ? "was already read" : "is off the grid"}: turn ${names[d]}.`, view([i, j], inside ? [ni, nj] : undefined));
            ni = i + dirs[d][0];
            nj = j + dirs[d][1];
          }
          i = ni;
          j = nj;
        }
        r.push(5, `Same order, after ${r.ops} steps, and it needed an m × n grid of seen flags.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Reading now", className: "border border-viz-current bg-viz-current/15" },
    { label: "Read", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Outside the walls", className: "border border-border opacity-35" },
    { label: "Blocked turn (rival)", className: "border border-red-500 bg-red-500/15" },
  ],
});

/* ---------- Rotate Image ---------- */

const rotateImage = defineProblem<Matrix>({
  slug: "rotate-image",
  name: "Rotate Image",
  code: [
    "procedure rotate(matrix)  // n × n, 90° clockwise, in place",
    "  for i = 0 to n − 1",
    "    for j = i + 1 to n − 1",
    "      swap matrix[i][j] and matrix[j][i]  // transpose: rows become columns",
    "  for each row",
    "    reverse the row  // mirror left ↔ right",
  ],
  opsLabel: ["cell write", "cell writes"],
  raceHint: "Each tick is one swap (in place) or one cell written (with a copy). The copy writes every cell twice: once into the copy, once back.",
  presets: [
    { label: "3 × 3", input: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] },
    { label: "4 × 4 (LeetCode)", input: [[5, 1, 9, 11], [2, 4, 8, 10], [13, 3, 6, 7], [15, 14, 12, 16]] },
    { label: "6 × 6", input: Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => i * 6 + j + 1)) },
  ],
  ...matrixInput,
  parse: (text) => parseMatrix(text, true),
  solve(input) {
    const r = new Recorder();
    const m = clone(input);
    const n = m.length;
    let phase = "transpose";
    const view = (hot: [number, number][] = [], done?: (i: number, j: number) => boolean) =>
      grid(m, (i, j) => (hot.some(([a, b]) => a === i && b === j) ? "active" : i === j && phase === "transpose" ? "write" : done?.(i, j) ? "good" : undefined), [{ label: "phase", value: phase }]);
    r.push(1, "A clockwise quarter turn is two flips: transpose (mirror across the main diagonal), then mirror each row left to right. Both flips are swaps, so no second matrix is needed.", view());
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        [m[i][j], m[j][i]] = [m[j][i], m[i][j]];
        r.ops++;
        r.push(3, `Swap (${i}, ${j}) with (${j}, ${i}): ${m[j][i]} ↔ ${m[i][j]}.`, view([[i, j], [j, i]], (a, b) => a < i || (a === i && b < j) || b < i || (b === i && a < j)));
      }
    phase = "reverse rows";
    r.push(4, "Transposed: row i now holds what was column i. The diagonal didn't move.", view());
    for (let i = 0; i < n; i++) {
      for (let a = 0, b = n - 1; a < b; a++, b--) {
        [m[i][a], m[i][b]] = [m[i][b], m[i][a]];
        r.ops++;
        r.push(5, `Row ${i}: swap columns ${a} and ${b}.`, view([[i, a], [i, b]], (x) => x < i));
      }
    }
    r.push(5, `Rotated in place with ${r.ops} swaps and O(1) extra memory. The first column read bottom to top is now the first row.`, view([], () => true));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "copy",
      label: "Write into a new matrix",
      code: [
        "procedure rotate(matrix)",
        "  out ← new n × n matrix  // O(n²) memory",
        "  for each cell (i, j)",
        "    out[j][n − 1 − i] ← matrix[i][j]",
        "  copy out back into matrix  // it has to end up in place",
      ],
      run(input) {
        const r = new Recorder();
        const n = input.length;
        const out: (number | null)[][] = input.map((row) => row.map(() => null));
        const view = (hot?: [number, number]) => grid(out, (i, j) => (hot && hot[0] === i && hot[1] === j ? "active" : out[i][j] !== null ? "good" : undefined), [{ label: "extra memory", value: `${n * n} cells` }]);
        r.push(1, "Start an empty n × n matrix: the grid below is the copy being filled.", view());
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            out[j][n - 1 - i] = input[i][j];
            r.ops++;
            r.push(3, `matrix[${i}][${j}] = ${input[i][j]} goes to out[${j}][${n - 1 - i}].`, view([j, n - 1 - i]));
          }
        r.ops += n * n;
        r.push(4, `Copy all ${n * n} cells back into the original: ${r.ops} writes in all, and a second matrix in memory.`, view());
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Swapping", className: "border border-viz-current bg-viz-current/15" },
    { label: "Diagonal (stays put)", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Done", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

export const matrixProblems: Record<string, AnyProblem> = Object.fromEntries([setMatrixZeroes, spiralMatrix, rotateImage].map((p) => [p.slug, p]));

