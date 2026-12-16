/**
 * Interval problems, drawn as a timeline: one row per interval (sorted the way the algorithm
 * sorts them), plus rows for what the algorithm builds. One op = one interval compared.
 * Client-safe.
 */
import { defineProblem, fmtList, Recorder, splitTwo, type AnyProblem, type TimelineView, type Tone, type Var } from "./types";

type Iv = [number, number];

const fmt = ([a, b]: Iv) => `[${a}, ${b}]`;
const fmtAll = (xs: Iv[]) => xs.map(fmt).join(", ");

function parseIntervals(text: string, min = 1, max = 10): Iv[] | string {
  const parts = text.split(",").map((x) => x.trim()).filter(Boolean);
  if (parts.length < min) return `Give at least ${min} interval${min === 1 ? "" : "s"}, like 1-3, 2-6.`;
  if (parts.length > max) return `Use at most ${max} intervals.`;
  const out: Iv[] = [];
  for (const p of parts) {
    const m = /^\[?\s*(\d+)\s*[-–:]\s*(\d+)\s*\]?$/.exec(p);
    if (!m) return `Write each interval as start-end, e.g. 1-3.`;
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a > b) return `${p}: the start can't be after the end.`;
    if (b > 30) return "Keep times between 0 and 30.";
    out.push([a, b]);
  }
  return out;
}

const fmtInput = (xs: Iv[]) => xs.map(([a, b]) => `${a}-${b}`).join(", ");

function timeline(rows: TimelineView["rows"], all: Iv[], vars: Var[], marker?: number | null, results?: TimelineView["results"]): TimelineView {
  const min = Math.min(0, ...all.map((x) => x[0]));
  const max = Math.max(...all.map((x) => x[1]), min + 1);
  return { kind: "timeline", min, max, rows, marker, vars, results };
}

const ivLegend = [
  { label: "Current interval", className: "bg-viz-current/15 border border-viz-current" },
  { label: "Compared with", className: "border border-amber-500 bg-amber-400/25" },
  { label: "Kept / merged", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Removed / overlaps", className: "border border-red-500 bg-red-500/15" },
];

/* ---------- Merge Intervals ---------- */

const mergeIntervals = defineProblem<Iv[]>({
  slug: "merge-intervals",
  name: "Merge Intervals",
  code: [
    "procedure merge(intervals)",
    "  sort intervals by start",
    "  merged ← [intervals[0]]",
    "  for each interval [s, e] after the first",
    "    last ← merged.last()",
    "    if s <= last.end: last.end ← max(last.end, e)  // overlap: extend",
    "    else: merged.push([s, e])  // gap: start a new one",
    "  return merged",
  ],
  opsLabel: ["comparison", "comparisons"],
  presets: [
    { label: "[1,3], [2,6], [8,10], [15,18]", input: [[1, 3], [2, 6], [8, 10], [15, 18]] },
    { label: "Unsorted, chain reaction", input: [[8, 12], [1, 4], [11, 15], [3, 6], [20, 22], [5, 9], [21, 25]] },
    { label: "Touching ends", input: [[1, 4], [4, 5], [7, 8], [8, 10]] },
  ],
  inputHint: "intervals as start-end, e.g. 1-3, 2-6, 8-10, 15-18",
  parse: (text) => parseIntervals(text),
  format: fmtInput,
  solve(input) {
    const r = new Recorder();
    const xs = [...input].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged: Iv[] = [];
    const which: number[] = []; // for each sorted interval, the merged one it went into
    const view = (cur: number | null, tones: Record<number, Tone> = {}, mergedTone: Record<number, Tone> = {}) =>
      timeline(
        [
          ...xs.map((iv, i) => ({ label: `#${i + 1}`, bars: [{ from: iv[0], to: iv[1], tone: tones[i] ?? (i === cur ? ("active" as Tone) : which[i] !== undefined ? ("dim" as Tone) : "idle") }] })),
          { label: "merged", bars: merged.map((iv, k) => ({ from: iv[0], to: iv[1], tone: mergedTone[k] ?? ("good" as Tone) })) },
        ],
        xs,
        [{ label: "merged", value: fmtAll(merged) || "—" }],
        cur === null ? null : xs[cur][0],
      );
    r.push(1, `Sort by start: ${fmtAll(xs)}. Now an interval can only overlap the one just before it (or the merged block that one belongs to).`, view(null));
    merged.push([...xs[0]]);
    which[0] = 0;
    r.ops++;
    r.push(2, `${fmt(xs[0])} starts the first merged block.`, view(0, {}, { 0: "write" }));
    for (let i = 1; i < xs.length; i++) {
      const last = merged[merged.length - 1];
      const [s, e] = xs[i];
      r.ops++;
      if (s <= last[1]) {
        const prevEnd = last[1];
        last[1] = Math.max(prevEnd, e);
        which[i] = merged.length - 1;
        r.push(5, `${fmt(xs[i])} starts at ${s} ≤ ${prevEnd}, where the block ends, so they overlap. ${e > prevEnd ? `Extend the block to end at ${e}.` : "It's already inside the block."}`, view(i, {}, { [merged.length - 1]: "write" }));
      } else {
        merged.push([s, e]);
        which[i] = merged.length - 1;
        r.push(6, `${fmt(xs[i])} starts at ${s}, after the block ends at ${last[1]}: a gap. Start a new block.`, view(i, {}, { [merged.length - 1]: "write" }));
      }
    }
    r.push(7, `Done: ${fmtAll(merged)}. Sorting costs O(n log n); the merge pass is O(n).`, view(null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "pairs",
      label: "Merge any overlapping pair, repeat",
      code: ["procedure merge(intervals)", "  repeat", "    for each pair (a, b)", "      if they overlap: replace them with their union; restart", "  until no pair overlaps"],
      run(input) {
        const r = new Recorder();
        let xs: Iv[] = input.map((x) => [...x] as Iv);
        const view = (tones: Record<number, Tone>) => timeline(xs.map((iv, i) => ({ label: `#${i + 1}`, bars: [{ from: iv[0], to: iv[1], tone: tones[i] ?? "idle" }] })), input, [{ label: "intervals left", value: String(xs.length) }]);
        r.push(1, "No sorting: compare pairs until two overlap, merge them, and start over.", view({}));
        let changed = true;
        while (changed) {
          changed = false;
          outer: for (let i = 0; i < xs.length; i++)
            for (let j = i + 1; j < xs.length; j++) {
              r.ops++;
              const hit = xs[i][0] <= xs[j][1] && xs[j][0] <= xs[i][1];
              r.push(3, `${fmt(xs[i])} and ${fmt(xs[j])}${hit ? " overlap: merge them, then start over." : " don't overlap."}`, view({ [i]: hit ? "good" : "compare", [j]: hit ? "good" : "compare" }));
              if (hit) {
                xs[i] = [Math.min(xs[i][0], xs[j][0]), Math.max(xs[i][1], xs[j][1])];
                xs = xs.filter((_, k) => k !== j);
                changed = true;
                break outer;
              }
            }
        }
        r.push(4, `Done: ${fmtAll([...xs].sort((a, b) => a[0] - b[0]))}, after ${r.ops} comparisons. Each merge restarts the pair checks: O(n³) in the worst case.`, view({}));
        return { steps: r.steps };
      },
    },
  ],
  legend: ivLegend,
});

/* ---------- Insert Interval ---------- */

type InsertInput = { xs: Iv[]; add: Iv };

const insertInterval = defineProblem<InsertInput>({
  slug: "insert-interval",
  name: "Insert Interval",
  code: [
    "procedure insert(intervals, new)  // intervals: sorted, no overlaps",
    "  result ← []; i ← 0",
    "  while intervals[i] ends before new starts: result.push(intervals[i++])",
    "  while intervals[i] starts before new ends  // overlaps",
    "    new ← [min(starts), max(ends)]; i ← i + 1",
    "  result.push(new)",
    "  push every remaining interval",
    "  return result",
  ],
  opsLabel: ["comparison", "comparisons"],
  presets: [
    { label: "[1,3], [6,9] + [2,5]", input: { xs: [[1, 3], [6, 9]], add: [2, 5] } },
    { label: "Swallows three", input: { xs: [[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], add: [4, 8] } },
    { label: "Fits in a gap", input: { xs: [[1, 2], [5, 6], [10, 12]], add: [7, 8] } },
  ],
  inputHint: "sorted intervals ; new one, e.g. 1-3, 6-9 ; 2-5",
  parse(text) {
    const parts = splitTwo(text, "intervals ; new interval");
    if (typeof parts === "string") return parts;
    const xs = parts[0].trim() ? parseIntervals(parts[0], 0, 8) : [];
    if (typeof xs === "string") return xs;
    const sorted = [...xs].sort((a, b) => a[0] - b[0]);
    if (sorted.some((x, i) => i && x[0] <= sorted[i - 1][1])) return "The intervals must not overlap each other (that's what Merge Intervals is for).";
    const add = parseIntervals(parts[1], 1, 1);
    if (typeof add === "string") return add;
    return { xs: sorted, add: add[0] };
  },
  format: ({ xs, add }) => `${fmtInput(xs)} ; ${fmtInput([add])}`,
  solve({ xs, add }) {
    const r = new Recorder();
    const result: Iv[] = [];
    let cur: Iv = [...add];
    const status: Tone[] = xs.map(() => "idle");
    const view = (i: number | null, curTone: Tone = "write") =>
      timeline(
        [
          ...xs.map((iv, k) => ({ label: `#${k + 1}`, bars: [{ from: iv[0], to: iv[1], tone: k === i ? ("active" as Tone) : status[k] }] })),
          { label: "new", bars: [{ from: cur[0], to: cur[1], tone: curTone }] },
          { label: "result", bars: result.map((iv) => ({ from: iv[0], to: iv[1], tone: "good" as Tone })) },
        ],
        [...xs, add],
        [{ label: "new", value: fmt(cur) }, { label: "result", value: fmtAll(result) || "—" }],
      );
    r.push(1, "The list is already sorted with no overlaps, so one left-to-right pass does it: everything before the new interval, then everything it overlaps (merged in), then everything after.", view(null));
    let i = 0;
    while (i < xs.length && xs[i][1] < cur[0]) {
      r.ops++;
      result.push(xs[i]);
      status[i] = "dim";
      r.push(2, `${fmt(xs[i])} ends at ${xs[i][1]}, before the new interval starts at ${cur[0]}: copy it over.`, view(i));
      i++;
    }
    while (i < xs.length && xs[i][0] <= cur[1]) {
      r.ops++;
      cur = [Math.min(cur[0], xs[i][0]), Math.max(cur[1], xs[i][1])];
      status[i] = "bad";
      r.push(4, `${fmt(xs[i])} starts at ${xs[i][0]} ≤ ${cur[1]}: it overlaps. Swallow it: the new interval becomes ${fmt(cur)}.`, view(i));
      i++;
    }
    if (i < xs.length) r.ops++;
    result.push(cur);
    r.push(5, `${i < xs.length ? `${fmt(xs[i])} starts after ${cur[1]}, so the overlaps are over. ` : ""}Add the merged new interval ${fmt(cur)}.`, view(null, "good"));
    for (; i < xs.length; i++) {
      result.push(xs[i]);
      status[i] = "dim";
    }
    r.push(6, `Copy the rest. Result: ${fmtAll(result)}, in one O(n) pass.`, view(null, "good"));
    return { steps: r.steps };
  },
  legend: [
    { label: "Current interval", className: "bg-viz-current/15 border border-viz-current" },
    { label: "New interval", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Swallowed", className: "border border-red-500 bg-red-500/15" },
    { label: "Result", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Non-overlapping Intervals ---------- */

const nonOverlapping = defineProblem<Iv[]>({
  slug: "non-overlapping-intervals",
  name: "Non-overlapping Intervals",
  code: [
    "procedure eraseOverlapIntervals(intervals)",
    "  sort intervals by end",
    "  end ← -∞; removed ← 0",
    "  for each interval [s, e]",
    "    if s >= end: end ← e  // fits: keep it",
    "    else: removed ← removed + 1  // overlaps a kept one: drop it",
    "  return removed",
  ],
  opsLabel: ["comparison", "comparisons"],
  presets: [
    { label: "[1,2], [2,3], [3,4], [1,3]", input: [[1, 2], [2, 3], [3, 4], [1, 3]] },
    { label: "One long meeting", input: [[1, 20], [2, 4], [5, 7], [8, 10], [11, 13], [14, 16]] },
    { label: "Mixed", input: [[1, 5], [2, 3], [4, 8], [6, 7], [8, 11], [9, 12], [12, 14]] },
  ],
  inputHint: "intervals as start-end, e.g. 1-2, 2-3, 3-4, 1-3",
  parse: (text) => parseIntervals(text),
  format: fmtInput,
  solve(input) {
    const r = new Recorder();
    const xs = [...input].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const status: Tone[] = xs.map(() => "idle");
    let end = -Infinity;
    let removed = 0;
    const view = (i: number | null) =>
      timeline(
        xs.map((iv, k) => ({ label: `#${k + 1}`, bars: [{ from: iv[0], to: iv[1], tone: k === i && status[k] === "idle" ? ("active" as Tone) : status[k] }] })),
        xs,
        [{ label: "last kept end", value: end === -Infinity ? "−∞" : String(end) }, { label: "removed", value: String(removed), tone: "bad" }],
        end === -Infinity ? null : end,
      );
    r.push(1, `Sort by end time: ${fmtAll(xs)}. Greedy rule: always keep the interval that finishes first, because it leaves the most room for the rest.`, view(null));
    xs.forEach(([s, e], i) => {
      r.ops++;
      if (s >= end) {
        status[i] = "good";
        const before = end;
        end = e;
        r.push(4, `${fmt(xs[i])} starts at ${s}${before === -Infinity ? "" : ` ≥ ${before}`}: it fits after the last kept one. Keep it; the line moves to ${e}.`, view(i));
      } else {
        status[i] = "bad";
        removed++;
        r.push(5, `${fmt(xs[i])} starts at ${s} < ${end}: it overlaps a kept interval. Since it ends no earlier, dropping it is never worse.`, view(i));
      }
    });
    r.push(6, `Remove ${removed} interval${removed === 1 ? "" : "s"}; the ${xs.length - removed} kept ones don't overlap.`, view(null));
    return { steps: r.steps };
  },
  legend: ivLegend,
});

/* ---------- Meeting Rooms II ---------- */

const meetingRooms = defineProblem<Iv[]>({
  slug: "meeting-rooms-ii",
  name: "Meeting Rooms II",
  code: [
    "procedure minMeetingRooms(meetings)",
    "  starts ← sorted start times; ends ← sorted end times",
    "  rooms ← 0; best ← 0; j ← 0",
    "  for each start s, in order",
    "    while ends[j] <= s: rooms ← rooms - 1; j ← j + 1  // a room frees up",
    "    rooms ← rooms + 1  // this meeting takes a room",
    "    best ← max(best, rooms)",
    "  return best",
  ],
  opsLabel: ["event", "events"],
  presets: [
    { label: "[0,30], [5,10], [15,20]", input: [[0, 30], [5, 10], [15, 20]] },
    { label: "Busy morning", input: [[1, 5], [2, 6], [3, 9], [6, 8], [7, 12], [9, 11], [10, 14]] },
    { label: "Back to back", input: [[1, 3], [3, 5], [5, 7], [7, 9]] },
  ],
  inputHint: "meetings as start-end, e.g. 0-30, 5-10, 15-20",
  parse: (text) => parseIntervals(text),
  format: fmtInput,
  solve(input) {
    const r = new Recorder();
    const xs = [...input].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const ends = xs.map((x) => x[1]).sort((a, b) => a - b);
    const started = new Set<number>();
    let rooms = 0;
    let best = 0;
    let j = 0;
    const view = (t: number | null, cur: number | null) =>
      timeline(
        xs.map((iv, k) => ({
          label: `#${k + 1}`,
          bars: [{ from: iv[0], to: iv[1], tone: k === cur ? ("active" as Tone) : started.has(k) ? (t !== null && iv[1] > t ? ("write" as Tone) : ("dim" as Tone)) : "idle" }],
        })),
        xs,
        [
          { label: "rooms in use", value: String(rooms) },
          { label: "most at once", value: String(best), tone: "good" },
          { label: "ends passed", value: fmtList(ends.slice(0, j)) },
        ],
        t,
      );
    r.push(1, `Sweep a line from left to right. Starts in order: ${fmtList(xs.map((x) => x[0]))}; ends in order: ${fmtList(ends)}. Only the number of meetings running at each moment matters, not which room is which.`, view(null, null));
    xs.forEach(([s], k) => {
      while (ends[j] <= s) {
        r.ops++;
        rooms--;
        r.push(4, `A meeting ended at ${ends[j]} ≤ ${s}: its room is free again. ${rooms} in use.`, view(s, null));
        j++;
      }
      r.ops++;
      rooms++;
      started.add(k);
      best = Math.max(best, rooms);
      r.push(5, `Meeting ${fmt(xs[k])} starts at ${s}: ${rooms} room${rooms === 1 ? "" : "s"} in use${rooms === best ? " (the most so far)" : ""}.`, view(s, k));
    });
    r.push(7, `The most meetings running at once was ${best}, so ${best} room${best === 1 ? " is" : "s are"} enough. O(n log n) for the sorting.`, view(null, null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "count",
      label: "Count overlaps at every start",
      code: ["procedure minMeetingRooms(meetings)", "  for each meeting a", "    count meetings b with b.start <= a.start < b.end", "    best ← max(best, count)", "  return best"],
      run(input) {
        const r = new Recorder();
        const xs = [...input].sort((a, b) => a[0] - b[0]);
        let best = 0;
        const view = (t: number | null, tones: Record<number, Tone>) => timeline(xs.map((iv, k) => ({ label: `#${k + 1}`, bars: [{ from: iv[0], to: iv[1], tone: tones[k] ?? "idle" }] })), xs, [{ label: "most at once", value: String(best) }], t);
        r.push(1, "At each meeting's start, count how many meetings are running.", view(null, {}));
        xs.forEach(([s], a) => {
          let count = 0;
          const tones: Record<number, Tone> = { [a]: "active" };
          xs.forEach(([bs, be], b) => {
            r.ops++;
            if (bs <= s && s < be) {
              count++;
              if (b !== a) tones[b] = "write";
            }
          });
          best = Math.max(best, count);
          r.push(2, `At ${s}: ${count} running (checked all ${xs.length}).`, view(s, tones));
        });
        r.push(4, `${best} room${best === 1 ? "" : "s"}, after ${r.ops} checks: O(n²).`, view(null, {}));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Meeting starting", className: "bg-viz-current/15 border border-viz-current" },
    { label: "Running (holds a room)", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Finished", className: "border opacity-35" },
    { label: "Sweep line", className: "bg-viz-current" },
  ],
});

export const intervalProblems: Record<string, AnyProblem> = Object.fromEntries(
  [mergeIntervals, insertInterval, nonOverlapping, meetingRooms].map((p) => [p.slug, p]),
);
