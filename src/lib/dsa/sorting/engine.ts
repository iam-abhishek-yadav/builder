/**
 * Sorting algorithms that record every step, so the visualizer can play, pause and step
 * backwards. Each step is a full snapshot (array + highlights + running counters); arrays are
 * capped at a few dozen items, so snapshots stay small.
 *
 * Client-safe: no server imports. `line` is a 0-based index into the algorithm's `code`.
 */

import { randomSeed, rng } from "../shared";

export const sortingSlugs = [
  "bubble-sort",
  "selection-sort",
  "insertion-sort",
  "shell-sort",
  "merge-sort",
  "quick-sort",
  "heap-sort",
  "tim-sort",
  "counting-sort",
  "radix-sort",
  "bucket-sort",
] as const;
export type SortingSlug = (typeof sortingSlugs)[number];

export const sortingNames: Record<SortingSlug, string> = {
  "bubble-sort": "Bubble Sort",
  "selection-sort": "Selection Sort",
  "insertion-sort": "Insertion Sort",
  "merge-sort": "Merge Sort",
  "quick-sort": "Quick Sort",
  "heap-sort": "Heap Sort",
  "shell-sort": "Shell Sort",
  "tim-sort": "Timsort",
  "counting-sort": "Counting Sort",
  "radix-sort": "Radix Sort",
  "bucket-sort": "Bucket Sort",
};

export type SortStep = {
  array: number[];
  /** Pseudocode line running at this step. */
  line: number;
  note: string;
  /** Indices being compared. */
  compare?: number[];
  /** Indices just swapped or written. */
  moved?: number[];
  /** A special index: the pivot (quick), current minimum (selection) or largest child (heap). */
  marker?: number;
  /** Inclusive subarray being worked on; bars outside it are dimmed. */
  range?: [number, number];
  /** Indices in their final position. */
  sorted: number[];
  /**
   * Slots whose value was copied out to the buffer and not yet written back (merge sort).
   * Their value in `array` is stale, so they are drawn empty.
   */
  empty?: number[];
  /** Merge sort's temporary buffer while merging. */
  buffer?: SortBuffer;
  comparisons: number;
  moves: number;
};

export type SortBuffer = {
  /** Array position the buffer starts at: `values[x]` was copied from position `offset + x`. */
  offset: number;
  /** Copied values; null once written back to the array. */
  values: (number | null)[];
  /** Last position of the left half (the halves are split after it). */
  mid: number;
  /** Array positions (buffer slots) whose values are being compared. */
  compare?: number[];
};

class Recorder {
  steps: SortStep[] = [];
  comparisons = 0;
  moves = 0;
  sorted = new Set<number>();

  constructor(public a: number[]) {}

  push(line: number, note: string, extra: Partial<Pick<SortStep, "compare" | "moved" | "marker" | "range" | "empty" | "buffer">> = {}) {
    this.steps.push({
      array: [...this.a],
      line,
      note,
      sorted: [...this.sorted],
      comparisons: this.comparisons,
      moves: this.moves,
      ...extra,
    });
  }

  swap(i: number, j: number) {
    [this.a[i], this.a[j]] = [this.a[j], this.a[i]];
    this.moves++;
  }

  markAll() {
    this.a.forEach((_, i) => this.sorted.add(i));
  }
}

type Algorithm = {
  /** Pseudocode shown next to the bars. */
  code: string[];
  /** What the "moves" counter counts. */
  movesLabel: "Swaps" | "Writes";
  /** What the other counter counts: comparisons, or plain reads for sorts that never compare. */
  comparesLabel?: "Comparisons" | "Reads" | "Reads & comparisons";
  /** Draws a buffer row under the bars (merge sort's temporary array). */
  usesBuffer?: boolean;
  run: (r: Recorder) => void;
};

const bubble: Algorithm = {
  code: [
    "procedure bubbleSort(a)",
    "  for i = 0 to n - 2",
    "    swapped = false",
    "    for j = 0 to n - 2 - i",
    "      if a[j] > a[j + 1]",
    "        swap(a[j], a[j + 1])",
    "        swapped = true",
    "    // a[n - 1 - i] is now in place",
    "    if not swapped",
    "      break  // already sorted",
  ],
  movesLabel: "Swaps",
  run(r) {
    const n = r.a.length;
    for (let i = 0; i < n - 1; i++) {
      let swapped = false;
      r.push(2, `Pass ${i + 1}: bubble the largest remaining value to the end.`, { range: [0, n - 1 - i] });
      for (let j = 0; j < n - 1 - i; j++) {
        r.comparisons++;
        const bigger = r.a[j] > r.a[j + 1];
        r.push(4, `Compare ${r.a[j]} and ${r.a[j + 1]}${bigger ? ": out of order" : ": already in order"}.`, {
          compare: [j, j + 1],
          range: [0, n - 1 - i],
        });
        if (bigger) {
          r.swap(j, j + 1);
          swapped = true;
          r.push(5, `Swap them, so ${r.a[j + 1]} moves right.`, { moved: [j, j + 1], range: [0, n - 1 - i] });
        }
      }
      r.sorted.add(n - 1 - i);
      r.push(7, `${r.a[n - 1 - i]} has reached its final position.`, { range: [0, n - 1 - i] });
      if (!swapped) {
        r.markAll();
        r.push(9, "No swaps in this pass, so the array is already sorted. Stop early.");
        return;
      }
    }
    r.markAll();
  },
};

const selection: Algorithm = {
  code: [
    "procedure selectionSort(a)",
    "  for i = 0 to n - 2",
    "    min = i",
    "    for j = i + 1 to n - 1",
    "      if a[j] < a[min]",
    "        min = j",
    "    if min != i",
    "      swap(a[i], a[min])",
  ],
  movesLabel: "Swaps",
  run(r) {
    const n = r.a.length;
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      r.push(2, `Find the smallest value in positions ${i}–${n - 1}. Start with ${r.a[i]}.`, { marker: min, range: [i, n - 1] });
      for (let j = i + 1; j < n; j++) {
        r.comparisons++;
        const smaller = r.a[j] < r.a[min];
        r.push(4, `Is ${r.a[j]} smaller than the current minimum ${r.a[min]}? ${smaller ? "Yes." : "No."}`, {
          compare: [j, min],
          marker: min,
          range: [i, n - 1],
        });
        if (smaller) {
          min = j;
          r.push(5, `New minimum: ${r.a[min]}.`, { marker: min, range: [i, n - 1] });
        }
      }
      if (min !== i) {
        r.swap(i, min);
        r.push(7, `Swap the minimum ${r.a[i]} into position ${i}.`, { moved: [i, min], range: [i, n - 1] });
      } else {
        r.push(6, `${r.a[i]} is already the minimum, so no swap is needed.`, { marker: i, range: [i, n - 1] });
      }
      r.sorted.add(i);
    }
    r.markAll();
  },
};

const insertion: Algorithm = {
  code: [
    "procedure insertionSort(a)",
    "  for i = 1 to n - 1",
    "    j = i",
    "    while j > 0 and a[j - 1] > a[j]",
    "      swap(a[j - 1], a[j])",
    "      j = j - 1",
    "    // a[0..i] is now sorted",
  ],
  movesLabel: "Swaps",
  run(r) {
    const n = r.a.length;
    for (let i = 1; i < n; i++) {
      let j = i;
      r.push(2, `Insert ${r.a[i]} into the sorted part on its left.`, { marker: i, range: [0, i] });
      while (j > 0) {
        r.comparisons++;
        const bigger = r.a[j - 1] > r.a[j];
        r.push(3, `Is ${r.a[j - 1]} bigger than ${r.a[j]}? ${bigger ? "Yes, keep moving left." : "No, it fits here."}`, {
          compare: [j - 1, j],
          range: [0, i],
        });
        if (!bigger) break;
        r.swap(j - 1, j);
        r.push(4, `Swap, so ${r.a[j - 1]} moves one step left.`, { moved: [j - 1, j], range: [0, i] });
        j--;
      }
      r.push(6, `The first ${i + 1} values are sorted.`, { range: [0, i] });
    }
    r.markAll();
  },
};

/**
 * Merges the sorted ranges lo..mid and mid+1..hi: copy them to a buffer, then write values back
 * one by one. The slots still waiting for a value are reported as `empty`, so the stale values
 * left in them are never shown. Shared by merge sort and Timsort; `lines` are pseudocode lines.
 */
function mergeRange(r: Recorder, lo: number, mid: number, hi: number, lines: { start: number; compare: number; left: number; right: number }) {
  const buf: (number | null)[] = r.a.slice(lo, hi + 1);
  const range: [number, number] = [lo, hi];
  const buffer = (compare?: number[]): SortBuffer => ({ offset: lo, values: [...buf], mid, compare });
  const emptyFrom = (k: number) => Array.from({ length: hi - k + 1 }, (_, x) => k + x);
  const val = (pos: number) => buf[pos - lo] as number;

  r.push(lines.start, `Merge the sorted runs ${lo}–${mid} and ${mid + 1}–${hi}: copy them into a temporary buffer, then write them back in order.`, {
    range,
    buffer: buffer(),
    empty: emptyFrom(lo),
  });
  let i = lo;
  let j = mid + 1;
  for (let k = lo; k <= hi; k++) {
    let takeLeft: boolean;
    let why: string;
    if (j > hi) {
      takeLeft = true;
      why = `The right half is used up, so ${val(i)} comes from the left half.`;
    } else if (i > mid) {
      takeLeft = false;
      why = `The left half is used up, so ${val(j)} comes from the right half.`;
    } else {
      r.comparisons++;
      takeLeft = val(i) <= val(j);
      why =
        val(i) === val(j)
          ? "They're equal, so the left one goes first (this keeps the sort stable)."
          : `${takeLeft ? val(i) : val(j)} was the smaller one.`;
      r.push(lines.compare, `Compare the front of each half: ${val(i)} (left) vs ${val(j)} (right). The smaller one goes to position ${k}.`, {
        range,
        buffer: buffer([i, j]),
        empty: emptyFrom(k),
        marker: k,
      });
    }
    const from = takeLeft ? i++ : j++;
    r.a[k] = val(from);
    buf[from - lo] = null;
    r.moves++;
    if (lo === 0 && hi === r.a.length - 1) r.sorted.add(k);
    r.push(takeLeft ? lines.left : lines.right, `Write ${r.a[k]} to position ${k}. ${why}`, {
      moved: [k],
      range,
      buffer: buffer(),
      empty: emptyFrom(k + 1),
    });
  }
}

const merge: Algorithm = {
  code: [
    "procedure mergeSort(a, lo, hi)",
    "  if lo >= hi: return",
    "  mid = (lo + hi) / 2",
    "  mergeSort(a, lo, mid)",
    "  mergeSort(a, mid + 1, hi)",
    "  merge(a, lo, mid, hi)",
    "",
    "procedure merge(a, lo, mid, hi)",
    "  tmp = copy of a[lo..hi]",
    "  i = lo, j = mid + 1",
    "  for k = lo to hi",
    "    if j > hi or (i <= mid and tmp[i] <= tmp[j])",
    "      a[k] = tmp[i]; i = i + 1",
    "    else",
    "      a[k] = tmp[j]; j = j + 1",
  ],
  movesLabel: "Writes",
  usesBuffer: true,
  run(r) {
    const sort = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      r.push(2, `Split positions ${lo}–${hi} into ${lo}–${mid} and ${mid + 1}–${hi}.`, { range: [lo, hi], marker: mid });
      sort(lo, mid);
      sort(mid + 1, hi);
      mergeHalves(lo, mid, hi);
    };
    const mergeHalves = (lo: number, mid: number, hi: number) => mergeRange(r, lo, mid, hi, { start: 8, compare: 11, left: 12, right: 14 });
    sort(0, r.a.length - 1);
    r.markAll();
  },
};

const quick: Algorithm = {
  code: [
    "procedure quickSort(a, lo, hi)",
    "  if lo >= hi: return",
    "  p = partition(a, lo, hi)",
    "  quickSort(a, lo, p - 1)",
    "  quickSort(a, p + 1, hi)",
    "",
    "procedure partition(a, lo, hi)",
    "  pivot = a[hi]",
    "  i = lo",
    "  for j = lo to hi - 1",
    "    if a[j] < pivot",
    "      swap(a[i], a[j])",
    "      i = i + 1",
    "  swap(a[i], a[hi])",
    "  return i",
  ],
  movesLabel: "Swaps",
  run(r) {
    const sort = (lo: number, hi: number) => {
      if (lo > hi) return;
      if (lo === hi) {
        r.sorted.add(lo);
        r.push(1, `A single value (${r.a[lo]}) is already sorted.`, { range: [lo, hi] });
        return;
      }
      const p = partition(lo, hi);
      r.sorted.add(p);
      r.push(2, `Pivot ${r.a[p]} is in its final position ${p}. Smaller values are left of it, larger ones right.`, {
        range: [lo, hi],
        marker: p,
      });
      sort(lo, p - 1);
      sort(p + 1, hi);
    };
    const partition = (lo: number, hi: number) => {
      const pivot = r.a[hi];
      r.push(7, `Partition positions ${lo}–${hi} around the pivot ${pivot} (the last value).`, { range: [lo, hi], marker: hi });
      let i = lo;
      for (let j = lo; j < hi; j++) {
        r.comparisons++;
        const less = r.a[j] < pivot;
        r.push(10, `Is ${r.a[j]} less than the pivot ${pivot}? ${less ? "Yes, move it to the left side." : "No, leave it."}`, {
          compare: [j],
          range: [lo, hi],
          marker: hi,
        });
        if (less) {
          if (i !== j) {
            r.swap(i, j);
            r.push(11, `Swap ${r.a[i]} into position ${i}.`, { moved: [i, j], range: [lo, hi], marker: hi });
          }
          i++;
        }
      }
      if (i !== hi) {
        r.swap(i, hi);
        r.push(13, `Put the pivot ${pivot} between the two sides, at position ${i}.`, { moved: [i, hi], range: [lo, hi], marker: i });
      }
      return i;
    };
    sort(0, r.a.length - 1);
    r.markAll();
  },
};

const heap: Algorithm = {
  code: [
    "procedure heapSort(a)",
    "  for i = n / 2 - 1 down to 0",
    "    siftDown(a, i, n)  // build a max-heap",
    "  for end = n - 1 down to 1",
    "    swap(a[0], a[end])",
    "    siftDown(a, 0, end)",
    "",
    "procedure siftDown(a, i, size)",
    "  largest = i",
    "  l = 2i + 1, r = 2i + 2",
    "  if l < size and a[l] > a[largest]: largest = l",
    "  if r < size and a[r] > a[largest]: largest = r",
    "  if largest != i",
    "    swap(a[i], a[largest])",
    "    siftDown(a, largest, size)",
  ],
  movesLabel: "Swaps",
  run(r) {
    const n = r.a.length;
    const siftDown = (start: number, size: number) => {
      let i = start;
      const range: [number, number] = [0, size - 1];
      for (;;) {
        let largest = i;
        const left = 2 * i + 1;
        const right = 2 * i + 2;
        if (left < size) {
          r.comparisons++;
          const bigger = r.a[left] > r.a[largest];
          r.push(10, `Compare ${r.a[i]} with its left child ${r.a[left]}.`, { compare: [i, left], range, marker: largest });
          if (bigger) largest = left;
        }
        if (right < size) {
          r.comparisons++;
          const bigger = r.a[right] > r.a[largest];
          r.push(11, `Compare the larger so far, ${r.a[largest]}, with the right child ${r.a[right]}.`, {
            compare: [largest, right],
            range,
            marker: largest,
          });
          if (bigger) largest = right;
        }
        if (largest === i) {
          r.push(12, `${r.a[i]} is at least as big as its children, so this part is a valid heap.`, { range, marker: i });
          return;
        }
        r.swap(i, largest);
        r.push(13, `Swap ${r.a[largest]} down and ${r.a[i]} up, then keep sifting.`, { moved: [i, largest], range });
        i = largest;
      }
    };

    r.push(1, "Phase 1: rearrange the array into a max-heap (every parent ≥ its children).");
    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
      r.push(2, `Sift down ${r.a[i]} at position ${i}.`, { marker: i, range: [0, n - 1] });
      siftDown(i, n);
    }
    r.push(3, `Phase 2: the largest value (${r.a[0]}) is at the top. Move it to the end, again and again.`);
    for (let end = n - 1; end >= 1; end--) {
      r.swap(0, end);
      r.sorted.add(end);
      r.push(4, `Swap the max ${r.a[end]} to position ${end}, its final place.`, { moved: [0, end], range: [0, end] });
      siftDown(0, end);
    }
    r.markAll();
  },
};

const shell: Algorithm = {
  code: [
    "procedure shellSort(a)",
    "  gap = n / 2",
    "  while gap > 0",
    "    for i = gap to n - 1  // insertion sort, gap apart",
    "      j = i",
    "      while j >= gap and a[j - gap] > a[j]",
    "        swap(a[j - gap], a[j])",
    "        j = j - gap",
    "    gap = gap / 2",
  ],
  movesLabel: "Swaps",
  run(r) {
    const n = r.a.length;
    let gap = Math.floor(n / 2);
    r.push(1, `Start with gap ${gap}. Values ${gap} apart are sorted first, so small values far to the right can jump left in big strides.`);
    while (gap > 0) {
      r.push(2, gap === 1 ? "Gap 1: a plain insertion sort, but the array is almost sorted by now, so it has little left to do." : `Gap ${gap}: insertion-sort every chain of values ${gap} apart.`);
      for (let i = gap; i < n; i++) {
        let j = i;
        while (j >= gap) {
          r.comparisons++;
          const bigger = r.a[j - gap] > r.a[j];
          r.push(5, `Is ${r.a[j - gap]} (position ${j - gap}) bigger than ${r.a[j]} (position ${j})? ${bigger ? "Yes, swap them." : "No, this chain is in order here."}`, {
            compare: [j - gap, j],
            marker: i,
          });
          if (!bigger) break;
          r.swap(j - gap, j);
          r.push(6, `Swap: ${r.a[j - gap]} jumps ${gap} place${gap === 1 ? "" : "s"} left.`, { moved: [j - gap, j], marker: i });
          j -= gap;
        }
      }
      gap = Math.floor(gap / 2);
      if (gap > 0) r.push(8, `Halve the gap to ${gap}.`);
    }
    r.markAll();
  },
};

const MIN_RUN = 8;

const tim: Algorithm = {
  code: [
    "procedure timSort(a)  // simplified",
    "  minRun = 8",
    "  for each run starting at i",
    "    find the natural run from i",
    "    if it's descending: reverse it",
    "    extend it to minRun values with insertion sort",
    "  while there is more than one run",
    "    merge each pair of neighbouring runs",
    "",
    "procedure merge(a, lo, mid, hi)",
    "  tmp = copy of a[lo..hi]",
    "  for k = lo to hi",
    "    take the smaller front of the two runs",
    "    a[k] = it  // ties go left: stable",
  ],
  movesLabel: "Writes",
  usesBuffer: true,
  run(r) {
    const n = r.a.length;
    const runs: [number, number][] = [];
    r.push(1, `Real data is often partly sorted. Timsort looks for runs that are already in order, makes each one at least ${MIN_RUN} long, then merges them.`);
    let i = 0;
    while (i < n) {
      let end = i + 1;
      if (end < n) {
        r.comparisons++;
        const desc = r.a[end] < r.a[i];
        r.push(3, `A new run starts at position ${i}: is it going up or down? ${r.a[i]} then ${r.a[end]}: ${desc ? "down" : "up"}.`, { compare: [i, end], range: [i, n - 1] });
        end++;
        while (end < n) {
          r.comparisons++;
          const goesOn = desc ? r.a[end] < r.a[end - 1] : r.a[end] >= r.a[end - 1];
          r.push(3, `${r.a[end - 1]} then ${r.a[end]}: ${goesOn ? "the run goes on" : "the run ends here"}.`, { compare: [end - 1, end], range: [i, n - 1] });
          if (!goesOn) break;
          end++;
        }
        if (desc) {
          for (let lo = i, hi = end - 1; lo < hi; lo++, hi--) r.swap(lo, hi);
          r.push(4, `Positions ${i}–${end - 1} were strictly descending: reverse them in place, and they're sorted.`, { range: [i, end - 1], moved: Array.from({ length: end - i }, (_, k) => i + k) });
        } else {
          r.push(3, `Found a natural run of ${end - i} sorted value${end - i === 1 ? "" : "s"} at ${i}–${end - 1}.`, { range: [i, end - 1] });
        }
      }
      const target = Math.min(n, i + MIN_RUN);
      if (end < target) {
        r.push(5, `The run is shorter than ${MIN_RUN}: grow it to ${i}–${target - 1} with insertion sort, which is fast on short, nearly sorted pieces.`, { range: [i, target - 1] });
        for (let k = end; k < target; k++) {
          let j = k;
          while (j > i) {
            r.comparisons++;
            const bigger = r.a[j - 1] > r.a[j];
            r.push(5, `Insert ${r.a[j]}: is ${r.a[j - 1]} bigger? ${bigger ? "Yes, swap." : "No, it fits."}`, { compare: [j - 1, j], range: [i, target - 1], marker: k });
            if (!bigger) break;
            r.swap(j - 1, j);
            r.push(5, `Swap, so ${r.a[j - 1]} moves left.`, { moved: [j - 1, j], range: [i, target - 1], marker: k });
            j--;
          }
        }
        end = target;
      }
      runs.push([i, end - 1]);
      r.push(5, `Run ${runs.length}: positions ${i}–${end - 1} are sorted.`, { range: [i, end - 1] });
      i = end;
    }
    let level = runs;
    while (level.length > 1) {
      r.push(6, `${level.length} runs left: merge neighbours in pairs.`);
      const next: [number, number][] = [];
      for (let k = 0; k < level.length; k += 2) {
        if (k + 1 === level.length) {
          next.push(level[k]);
          continue;
        }
        const [lo, mid] = level[k];
        const hi = level[k + 1][1];
        mergeRange(r, lo, mid, hi, { start: 7, compare: 12, left: 13, right: 13 });
        next.push([lo, hi]);
      }
      level = next;
    }
    r.markAll();
  },
};

const counting: Algorithm = {
  code: [
    "procedure countingSort(a)",
    "  count = zeros, one slot per value from min to max",
    "  for each x in a: count[x - min] += 1",
    "  for v = 1 to k - 1: count[v] += count[v - 1]",
    "  tmp = copy of a",
    "  for i = n - 1 down to 0  // backwards keeps it stable",
    "    x = tmp[i]; count[x - min] -= 1",
    "    a[count[x - min]] = x",
  ],
  movesLabel: "Writes",
  comparesLabel: "Reads",
  usesBuffer: true,
  run(r) {
    const n = r.a.length;
    const min = Math.min(...r.a);
    const max = Math.max(...r.a);
    const k = max - min + 1;
    const count = new Array<number>(k).fill(0);
    r.push(1, `Values run from ${min} to ${max}, so make ${k} counters. Counting sort never compares two values: it works out where each one goes from the counts.`);
    for (let i = 0; i < n; i++) {
      r.comparisons++;
      count[r.a[i] - min]++;
      r.push(2, `Read ${r.a[i]}: it has now been seen ${count[r.a[i] - min]} time${count[r.a[i] - min] === 1 ? "" : "s"}.`, { compare: [i] });
    }
    r.comparisons += k;
    for (let v = 1; v < k; v++) count[v] += count[v - 1];
    r.push(3, `Add up the counts left to right (${k} reads). Now count[x − min] says how many values are ≤ x: the slot just after where the last x goes. A wide range of values makes this pass, and the memory, expensive.`);
    const buf: (number | null)[] = [...r.a];
    const written = new Set<number>();
    const empty = () => Array.from({ length: n }, (_, p) => p).filter((p) => !written.has(p));
    const buffer = (compare?: number[]): SortBuffer => ({ offset: 0, values: [...buf], mid: n - 1, compare });
    r.push(4, "Copy the values to a buffer, then place each one straight into its final slot.", { buffer: buffer(), empty: empty() });
    for (let i = n - 1; i >= 0; i--) {
      const x = buf[i] as number;
      r.comparisons++;
      const pos = --count[x - min];
      r.a[pos] = x;
      buf[i] = null;
      r.moves++;
      written.add(pos);
      r.sorted.add(pos);
      r.push(7, `${x}: ${pos} values come before it, so write it to position ${pos}.`, { moved: [pos], buffer: buffer(), empty: empty() });
    }
    r.markAll();
  },
};

const radix: Algorithm = {
  code: [
    "procedure radixSort(a)  // least significant digit first",
    "  for d = ones, tens, hundreds … up to the largest value",
    "    count how many values have each digit 0–9 at d",
    "    turn the counts into end positions (prefix sums)",
    "    tmp = copy of a",
    "    for i = n - 1 down to 0  // stable",
    "      a[--end[digit of tmp[i]]] = tmp[i]",
  ],
  movesLabel: "Writes",
  comparesLabel: "Reads",
  usesBuffer: true,
  run(r) {
    const n = r.a.length;
    const max = Math.max(...r.a);
    const names = ["ones", "tens", "hundreds", "thousands"];
    const digits = String(max).length;
    r.push(1, `The largest value, ${max}, has ${digits} digit${digits === 1 ? "" : "s"}, so there are ${digits} passes. Each pass is a stable counting sort on one digit.`);
    for (let d = 0, place = 1; d < digits; d++, place *= 10) {
      const digit = (x: number) => Math.floor(x / place) % 10;
      const count = new Array<number>(10).fill(0);
      for (let i = 0; i < n; i++) {
        r.comparisons++;
        count[digit(r.a[i])]++;
        r.push(2, `Pass ${d + 1} (${names[d]} digit): ${r.a[i]} has ${digit(r.a[i])}.`, { compare: [i] });
      }
      for (let v = 1; v < 10; v++) count[v] += count[v - 1];
      r.push(3, `Digit counts become end positions: values with digit 0 go first, then 1, and so on.`);
      const buf: (number | null)[] = [...r.a];
      const written = new Set<number>();
      const empty = () => Array.from({ length: n }, (_, p) => p).filter((p) => !written.has(p));
      const buffer = (compare?: number[]): SortBuffer => ({ offset: 0, values: [...buf], mid: n - 1, compare });
      r.push(4, "Copy to the buffer and write each value back into its digit's group.", { buffer: buffer(), empty: empty() });
      for (let i = n - 1; i >= 0; i--) {
        const x = buf[i] as number;
        r.comparisons++;
        const pos = --count[digit(x)];
        r.a[pos] = x;
        buf[i] = null;
        r.moves++;
        written.add(pos);
        if (d === digits - 1) r.sorted.add(pos);
        r.push(6, `${x} (${names[d]} digit ${digit(x)}) goes to position ${pos}. Going backwards keeps equal digits in their previous order, which is what makes the earlier passes count.`, {
          moved: [pos],
          buffer: buffer(),
          empty: empty(),
        });
      }
      r.push(1, d === digits - 1 ? "That was the last digit, so the array is sorted." : `Sorted by the last ${d + 1} digit${d === 0 ? "" : "s"}. Next digit.`);
    }
    r.markAll();
  },
};

const bucket: Algorithm = {
  code: [
    "procedure bucketSort(a)",
    "  k = √n buckets, each covering an equal slice of [min, max]",
    "  tmp = copy of a",
    "  for each x in tmp: put x in bucket (x - min) * k / (max - min + 1)",
    "  for each bucket b",
    "    insertion sort b",
    "  the buckets, in order, are the sorted array",
  ],
  movesLabel: "Writes",
  comparesLabel: "Reads & comparisons",
  usesBuffer: true,
  run(r) {
    const n = r.a.length;
    const min = Math.min(...r.a);
    const max = Math.max(...r.a);
    const k = Math.max(1, Math.round(Math.sqrt(n)));
    const width = (max - min + 1) / k;
    const which = (x: number) => Math.min(k - 1, Math.floor((x - min) / width));
    r.push(1, `Use ${k} buckets, each covering about ${Math.ceil(width)} values of the range ${min}–${max}. Evenly spread values land a few per bucket.`);
    const sizes = new Array<number>(k).fill(0);
    for (const x of r.a) sizes[which(x)]++;
    r.comparisons += n;
    const starts = sizes.map((_, b) => sizes.slice(0, b).reduce((s, v) => s + v, 0));
    const fill = [...starts];
    const buf: (number | null)[] = [...r.a];
    const written = new Set<number>();
    const empty = () => Array.from({ length: n }, (_, p) => p).filter((p) => !written.has(p));
    const buffer = (compare?: number[]): SortBuffer => ({ offset: 0, values: [...buf], mid: n - 1, compare });
    r.push(2, `Bucket sizes: ${sizes.join(", ")}. Copy the values to a buffer and drop each into its bucket's section of the array.`, { buffer: buffer(), empty: empty() });
    for (let i = 0; i < n; i++) {
      const x = buf[i] as number;
      const b = which(x);
      r.comparisons++;
      const pos = fill[b]++;
      r.a[pos] = x;
      buf[i] = null;
      r.moves++;
      written.add(pos);
      r.push(3, `${x} belongs in bucket ${b + 1} (positions ${starts[b]}–${starts[b] + sizes[b] - 1}): write it to ${pos}.`, { moved: [pos], buffer: buffer(), empty: empty(), range: [starts[b], starts[b] + sizes[b] - 1] });
    }
    for (let b = 0; b < k; b++) {
      const lo = starts[b];
      const hi = lo + sizes[b] - 1;
      if (sizes[b] <= 1) {
        for (let p = lo; p <= hi; p++) r.sorted.add(p);
        r.push(5, sizes[b] ? `Bucket ${b + 1} holds one value: nothing to sort.` : `Bucket ${b + 1} is empty.`, sizes[b] ? { range: [lo, hi] } : {});
        continue;
      }
      r.push(4, `Insertion-sort bucket ${b + 1} (positions ${lo}–${hi}, ${sizes[b]} values).`, { range: [lo, hi] });
      for (let i = lo + 1; i <= hi; i++) {
        let j = i;
        while (j > lo) {
          r.comparisons++;
          const bigger = r.a[j - 1] > r.a[j];
          r.push(5, `Is ${r.a[j - 1]} bigger than ${r.a[j]}? ${bigger ? "Yes, swap." : "No, it fits."}`, { compare: [j - 1, j], range: [lo, hi] });
          if (!bigger) break;
          r.swap(j - 1, j);
          r.push(5, `Swap, so ${r.a[j - 1]} moves left.`, { moved: [j - 1, j], range: [lo, hi] });
          j--;
        }
      }
      for (let p = lo; p <= hi; p++) r.sorted.add(p);
      r.push(6, `Bucket ${b + 1} is sorted, and every value in it is smaller than the next bucket's.`, { range: [lo, hi] });
    }
    r.markAll();
  },
};

const algorithms: Record<SortingSlug, Algorithm> = {
  "bubble-sort": bubble,
  "selection-sort": selection,
  "insertion-sort": insertion,
  "merge-sort": merge,
  "quick-sort": quick,
  "heap-sort": heap,
  "shell-sort": shell,
  "tim-sort": tim,
  "counting-sort": counting,
  "radix-sort": radix,
  "bucket-sort": bucket,
};

export function getSortingCode(slug: SortingSlug) {
  const { code, movesLabel, comparesLabel = "Comparisons", usesBuffer = false } = algorithms[slug];
  return { code, movesLabel, comparesLabel, usesBuffer };
}

/** Runs the algorithm on a copy of `input` and returns every step, ending with a "Sorted" step. */
export function recordSort(slug: SortingSlug, input: number[]): SortStep[] {
  const r = new Recorder([...input]);
  r.push(0, `Start with ${input.length} values. Press play or step through.`);
  algorithms[slug].run(r);
  r.markAll();
  const { comparesLabel = "Comparisons", movesLabel } = algorithms[slug];
  r.push(0, `Sorted in ${r.comparisons} ${comparesLabel.toLowerCase()} and ${r.moves} ${movesLabel.toLowerCase()}.`);
  return r.steps;
}

/** Comparisons + swaps/writes so far, per step: the race clock (one operation per tick). */
export function operationsPerStep(steps: SortStep[]) {
  return steps.map((s) => s.comparisons + s.moves);
}

export function isSortingSlug(s: string): s is SortingSlug {
  return (sortingSlugs as readonly string[]).includes(s);
}

/* ---------- Inputs ---------- */

export const MIN_SIZE = 4;
export const MAX_SIZE = 48;
export const MAX_VALUE = 99;

export type InputPreset = "random" | "nearly-sorted" | "reversed" | "few-unique";

export function makeInput(preset: InputPreset, size: number, seed = randomSeed()): number[] {
  const rand = rng(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  switch (preset) {
    case "random":
      return Array.from({ length: size }, () => int(5, MAX_VALUE));
    case "reversed": {
      const step = (MAX_VALUE - 5) / Math.max(1, size - 1);
      return Array.from({ length: size }, (_, i) => Math.round(MAX_VALUE - i * step));
    }
    case "nearly-sorted": {
      const step = (MAX_VALUE - 5) / Math.max(1, size - 1);
      const a = Array.from({ length: size }, (_, i) => Math.round(5 + i * step));
      for (let k = 0; k < Math.max(1, Math.floor(size / 8)); k++) {
        const i = int(0, size - 2);
        [a[i], a[i + 1]] = [a[i + 1], a[i]];
      }
      return a;
    }
    case "few-unique": {
      const values = [20, 45, 70, 95];
      return Array.from({ length: size }, () => values[int(0, values.length - 1)]);
    }
  }
}

/** Parses "5, 3 8,1" into numbers. Returns an error message instead when the input is unusable. */
export function parseCustomInput(text: string): number[] | string {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (parts.length < 2) return "Enter at least 2 numbers.";
  if (parts.length > MAX_SIZE) return `Use at most ${MAX_SIZE} numbers.`;
  const nums = parts.map(Number);
  if (nums.some((x) => !Number.isInteger(x) || x < 1 || x > 999)) return "Use whole numbers from 1 to 999.";
  return nums;
}
