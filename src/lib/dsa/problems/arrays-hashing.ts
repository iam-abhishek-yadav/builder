/**
 * Arrays & hashing problems: a hash map or set turns "search the array again" into one lookup.
 * Each records the standard solution and the brute force (or sort-first) way to race it. One op
 * is one element checked: a hash lookup or insert, a comparison, or a multiplication.
 */
import { recordMergeSort } from "./heaps";
import {
  defineProblem,
  parseInts,
  Recorder,
  splitTwo,
  type AnyProblem,
  type ArrayView,
  type Pointer,
  type TableView,
  type Tone,
  type Var,
} from "./types";

type MapEntries = NonNullable<ArrayView["map"]>["entries"];

function arr(
  values: (number | string)[],
  tones: Record<number, Tone>,
  pointers: Pointer[],
  vars: Var[],
  extra: { map?: ArrayView["map"]; window?: ArrayView["window"]; bars?: boolean } = {},
): ArrayView {
  return { kind: "array", cells: values.map((v, i) => ({ value: String(v), tone: tones[i] ?? "idle" })), pointers, vars, ...extra };
}

const ptr = (label: string, index: number): Pointer => ({ label, index });

/** Map entries in insertion order, with one or more keys highlighted. */
function entries(m: Map<string | number, string | number>, hot: Record<string, Tone> = {}): MapEntries {
  return [...m].map(([k, v]) => ({ key: String(k), value: String(v), tone: hot[String(k)] }));
}

const setEntries = (s: Set<number>, hot: Record<string, Tone> = {}): MapEntries => [...s].map((k) => ({ key: String(k), value: "", tone: hot[String(k)] }));

type NumsTarget = { nums: number[]; target: number };

function parseNumsTarget(text: string): NumsTarget | string {
  const parts = splitTwo(text, "numbers ; target");
  if (typeof parts === "string") return parts;
  const nums = parseInts(parts[0], { min: -99, max: 99, minLen: 2, maxLen: 14 });
  if (typeof nums === "string") return nums;
  const target = Number(parts[1]);
  if (!Number.isInteger(target) || Math.abs(target) > 198) return "The target must be a whole number from -198 to 198.";
  return { nums, target };
}

const numsInput = (min: number, max: number, minLen: number, maxLen: number, hint: string) => ({
  inputHint: hint,
  parse: (text: string) => parseInts(text, { min, max, minLen, maxLen }),
  format: (nums: number[]) => nums.join(", "),
});

/* ---------- Two Sum ---------- */

const twoSum = defineProblem<NumsTarget>({
  slug: "two-sum",
  name: "Two Sum",
  code: [
    "procedure twoSum(nums, target)",
    "  seen ← empty hash map  // value → index",
    "  for i = 0 to n − 1",
    "    need ← target − nums[i]",
    "    if need is in seen",
    "      return [seen[need], i]",
    "    seen[nums[i]] ← i",
    "  return none",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "[2, 7, 11, 15], target 9", input: { nums: [2, 7, 11, 15], target: 9 } },
    { label: "[3, 2, 4], target 6", input: { nums: [3, 2, 4], target: 6 } },
    { label: "12 numbers, pair near the end", input: { nums: [5, 12, 3, 9, 14, 1, 8, 20, 6, 11, 17, 4], target: 37 } },
  ],
  inputHint: "numbers ; target, e.g. 2, 7, 11, 15 ; 9",
  parse: parseNumsTarget,
  format: ({ nums, target }) => `${nums.join(", ")} ; ${target}`,
  solve({ nums, target }) {
    const r = new Recorder();
    const seen = new Map<number, number>();
    const vars = (need?: number): Var[] => [
      { label: "target", value: String(target) },
      { label: "need", value: need === undefined ? "–" : String(need), tone: "accent" },
    ];
    const view = (tones: Record<number, Tone>, i: number | null, need?: number, hot: Record<string, Tone> = {}) =>
      arr(nums, tones, i === null ? [] : [ptr("i", i)], vars(need), { map: { label: "seen (value → index)", entries: entries(seen, hot) } });
    r.push(1, `Walk the array once. For each number, ask the hash map whether its partner, target − number, has already gone by.`, view({}, null));
    for (let i = 0; i < nums.length; i++) {
      const need = target - nums[i];
      r.ops++;
      const j = seen.get(need);
      if (j !== undefined) {
        r.push(5, `${nums[i]} needs ${need}, and ${need} is in the map at index ${j}. ${nums[j]} + ${nums[i]} = ${target}: the answer is [${j}, ${i}], after ${r.ops} lookups.`, view({ [i]: "good", [j]: "good" }, i, need, { [need]: "good" }));
        return { steps: r.steps };
      }
      r.push(4, `${nums[i]} needs ${need} to make ${target}. ${need} isn't in the map yet.`, view({ [i]: "active" }, i, need));
      if (!seen.has(nums[i])) seen.set(nums[i], i);
      r.push(6, `Remember ${nums[i]} at index ${i}, so a later number can find it in one step.`, view({ [i]: "write" }, i, need, { [nums[i]]: "write" }));
    }
    r.push(7, `No two numbers add up to ${target}.`, view({}, null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (all pairs)",
      code: ["procedure twoSum(nums, target)", "  for i = 0 to n − 1", "    for j = i + 1 to n − 1", "      if nums[i] + nums[j] == target", "        return [i, j]", "  return none"],
      run({ nums, target }) {
        const r = new Recorder();
        const vars = (sum?: number): Var[] => [
          { label: "target", value: String(target) },
          { label: "sum", value: sum === undefined ? "–" : String(sum) },
        ];
        r.push(1, `Try every pair.`, arr(nums, {}, [], vars()));
        for (let i = 0; i < nums.length; i++)
          for (let j = i + 1; j < nums.length; j++) {
            r.ops++;
            const sum = nums[i] + nums[j];
            if (sum === target) {
              r.push(4, `${nums[i]} + ${nums[j]} = ${target}: found [${i}, ${j}] after ${r.ops} pair${r.ops === 1 ? "" : "s"}.`, arr(nums, { [i]: "good", [j]: "good" }, [ptr("i", i), ptr("j", j)], vars(sum)));
              return { steps: r.steps };
            }
            r.push(3, `${nums[i]} + ${nums[j]} = ${sum}.`, arr(nums, { [i]: "active", [j]: "compare" }, [ptr("i", i), ptr("j", j)], vars(sum)));
          }
        r.push(5, `No pair adds up to ${target}, after ${r.ops} pairs.`, arr(nums, {}, [], vars()));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current number", className: "border border-viz-current bg-viz-current/15" },
    { label: "Just stored in the map", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Compared (brute force)", className: "border border-amber-500 bg-amber-400/25" },
    { label: "The pair", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Contains Duplicate ---------- */

const containsDuplicate = defineProblem<number[]>({
  slug: "contains-duplicate",
  name: "Contains Duplicate",
  code: [
    "procedure containsDuplicate(nums)",
    "  seen ← empty hash set",
    "  for each x in nums",
    "    if x is in seen: return true",
    "    add x to seen",
    "  return false",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "[1, 2, 3, 1]", input: [1, 2, 3, 1] },
    { label: "No duplicates (12 numbers)", input: [14, 3, 27, 8, 41, 19, 5, 33, 22, 11, 38, 2] },
    { label: "Repeat near the end", input: [7, 31, 18, 4, 25, 12, 40, 9, 16, 28, 4, 35] },
  ],
  ...numsInput(-99, 99, 1, 14, "up to 14 numbers, e.g. 1, 2, 3, 1"),
  solve(nums) {
    const r = new Recorder();
    const seen = new Set<number>();
    const view = (tones: Record<number, Tone>, i: number | null, hot: Record<string, Tone> = {}) =>
      arr(nums, tones, i === null ? [] : [ptr("i", i)], [{ label: "set size", value: String(seen.size) }], { map: { label: "seen", entries: setEntries(seen, hot) } });
    r.push(1, `Keep every number seen so far in a hash set. Checking the set is one step, however big it gets.`, view({}, null));
    for (let i = 0; i < nums.length; i++) {
      const x = nums[i];
      r.ops++;
      if (seen.has(x)) {
        const first = nums.indexOf(x);
        r.push(3, `${x} is already in the set (it was at index ${first}): there's a duplicate. Found after ${r.ops} checks.`, view({ [i]: "bad", [first]: "bad" }, i, { [x]: "bad" }));
        return { steps: r.steps };
      }
      seen.add(x);
      r.push(4, `${x} isn't in the set. Add it.`, view({ [i]: "write" }, i, { [x]: "write" }));
    }
    r.push(5, `Every number was new: no duplicates. ${r.ops} checks, one per number.`, view({}, null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (all pairs)",
      code: ["procedure containsDuplicate(nums)", "  for i = 0 to n − 1", "    for j = i + 1 to n − 1", "      if nums[i] == nums[j]: return true", "  return false"],
      run(nums) {
        const r = new Recorder();
        r.push(1, `Compare every pair.`, arr(nums, {}, [], []));
        for (let i = 0; i < nums.length; i++)
          for (let j = i + 1; j < nums.length; j++) {
            r.ops++;
            if (nums[i] === nums[j]) {
              r.push(3, `nums[${i}] = nums[${j}] = ${nums[i]}: a duplicate, after ${r.ops} comparisons.`, arr(nums, { [i]: "bad", [j]: "bad" }, [ptr("i", i), ptr("j", j)], []));
              return { steps: r.steps };
            }
            r.push(3, `${nums[i]} ≠ ${nums[j]}.`, arr(nums, { [i]: "active", [j]: "compare" }, [ptr("i", i), ptr("j", j)], []));
          }
        r.push(4, `No duplicates, after ${r.ops} comparisons.`, arr(nums, {}, [], []));
        return { steps: r.steps };
      },
    },
    {
      id: "sort",
      label: "Sort, then check neighbours",
      code: ["procedure containsDuplicate(nums)", "  sort nums  // merge sort: O(n log n)", "  for i = 1 to n − 1", "    if nums[i] == nums[i − 1]: return true", "  return false"],
      run(nums) {
        const r = new Recorder();
        const sorted = recordMergeSort(r, nums.map((x) => ({ key: x, label: String(x) })), false, () => [{ label: "work", value: String(r.ops) }]).map((it) => it.key);
        for (let i = 1; i < sorted.length; i++) {
          r.ops++;
          if (sorted[i] === sorted[i - 1]) {
            r.push(3, `Sorted, equal values sit side by side: ${sorted[i]} appears twice.`, arr(sorted, { [i]: "bad", [i - 1]: "bad" }, [ptr("i", i)], []));
            return { steps: r.steps };
          }
          r.push(3, `${sorted[i - 1]} ≠ ${sorted[i]}.`, arr(sorted, { [i]: "active", [i - 1]: "compare" }, [ptr("i", i)], []));
        }
        r.push(4, `No neighbours match: no duplicates.`, arr(sorted, {}, [], []));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Added to the set", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Compared", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Duplicate", className: "border border-red-500 bg-red-500/15" },
  ],
});

/* ---------- Valid Anagram ---------- */

type TwoWords = { s: string; t: string };

const validAnagram = defineProblem<TwoWords>({
  slug: "valid-anagram",
  name: "Valid Anagram",
  code: [
    "procedure isAnagram(s, t)",
    "  if length(s) ≠ length(t): return false",
    "  count ← empty hash map  // letter → count",
    "  for each letter c in s: count[c] ← count[c] + 1",
    "  for each letter c in t",
    "    count[c] ← count[c] − 1",
    "    if count[c] < 0: return false  // t has an extra c",
    "  return true",
  ],
  opsLabel: ["letter", "letters"],
  presets: [
    { label: "anagram, nagaram", input: { s: "anagram", t: "nagaram" } },
    { label: "rat, car", input: { s: "rat", t: "car" } },
    { label: "listen, silent", input: { s: "listen", t: "silent" } },
  ],
  inputHint: "two words separated by ;  e.g. anagram ; nagaram",
  parse(text) {
    const parts = splitTwo(text, "word ; word");
    if (typeof parts === "string") return parts;
    const [s, t] = parts.map((x) => x.toLowerCase());
    if (!/^[a-z]{1,12}$/.test(s) || !/^[a-z]{1,12}$/.test(t)) return "Use two words of 1–12 letters, a to z.";
    return { s, t };
  },
  format: ({ s, t }) => `${s} ; ${t}`,
  solve({ s, t }) {
    const r = new Recorder();
    const count = new Map<string, number>();
    const view = (word: string, which: "s" | "t", tones: Record<number, Tone>, i: number | null, hot: Record<string, Tone> = {}, verdict?: boolean) =>
      arr([...word], tones, i === null ? [] : [ptr(which, i)], [
        { label: "reading", value: which === "s" ? `s = "${s}"` : `t = "${t}"` },
        ...(verdict === undefined ? [] : [{ label: "anagram", value: String(verdict), tone: verdict ? ("good" as const) : ("bad" as const) }]),
      ], { map: { label: "count (letter → count)", entries: entries(count, hot) } });
    if (s.length !== t.length) {
      r.ops++;
      r.push(1, `"${s}" has ${s.length} letters and "${t}" has ${t.length}: they can't be anagrams.`, view(s, "s", {}, null, {}, false));
      return { steps: r.steps };
    }
    r.push(2, `Same length. Count the letters of s, then take away the letters of t. Anagrams cancel out exactly.`, view(s, "s", {}, null));
    for (let i = 0; i < s.length; i++) {
      r.ops++;
      count.set(s[i], (count.get(s[i]) ?? 0) + 1);
      r.push(3, `"${s[i]}": count it (${count.get(s[i])}).`, view(s, "s", { [i]: "write" }, i, { [s[i]]: "write" }));
    }
    for (let i = 0; i < t.length; i++) {
      r.ops++;
      const c = (count.get(t[i]) ?? 0) - 1;
      count.set(t[i], c);
      if (c < 0) {
        r.push(6, `"${t[i]}": t has one more than s had. Not an anagram.`, view(t, "t", { [i]: "bad" }, i, { [t[i]]: "bad" }, false));
        return { steps: r.steps };
      }
      r.push(5, `"${t[i]}": take one away (${c} left).`, view(t, "t", { [i]: "active" }, i, { [t[i]]: c === 0 ? "good" : "compare" }));
    }
    r.push(7, `Every count is back to 0: "${s}" and "${t}" are anagrams. ${r.ops} letters read, each once.`, view(t, "t", {}, null, {}, true));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "sort",
      label: "Sort both, then compare",
      code: ["procedure isAnagram(s, t)", "  sort the letters of s  // merge sort", "  sort the letters of t", "  return sorted s == sorted t  // letter by letter"],
      run({ s, t }) {
        const r = new Recorder();
        if (s.length !== t.length) {
          r.ops++;
          r.push(0, `Different lengths: not anagrams.`, arr([...s], {}, [], []));
          return { steps: r.steps };
        }
        const letters = (w: string) => [...w].map((c) => ({ key: c.charCodeAt(0), label: c }));
        const a = recordMergeSort(r, letters(s), false, () => [{ label: "sorting", value: `s = "${s}"` }]).map((x) => x.label);
        const b = recordMergeSort(r, letters(t), false, () => [{ label: "sorting", value: `t = "${t}"` }]).map((x) => x.label);
        for (let i = 0; i < a.length; i++) {
          r.ops++;
          if (a[i] !== b[i]) {
            r.push(3, `Sorted s is "${a.join("")}", sorted t is "${b.join("")}": they differ at position ${i}. Not anagrams.`, arr(b, { [i]: "bad" }, [ptr("i", i)], [{ label: "sorted s", value: a.join("") }]));
            return { steps: r.steps };
          }
          r.push(3, `Position ${i}: both "${a[i]}".`, arr(b, { [i]: "good" }, [ptr("i", i)], [{ label: "sorted s", value: a.join("") }]));
        }
        r.push(3, `Both sort to "${a.join("")}": anagrams.`, arr(b, {}, [], [{ label: "sorted s", value: a.join("") }]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Counted (s)", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Taken away (t)", className: "border border-viz-current bg-viz-current/15" },
    { label: "Back to zero", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Extra letter", className: "border border-red-500 bg-red-500/15" },
  ],
});

/* ---------- Group Anagrams ---------- */

/** Letter counts as a key, e.g. "a1e1t1" for "eat". */
function countKey(w: string) {
  const c = new Map<string, number>();
  for (const ch of w) c.set(ch, (c.get(ch) ?? 0) + 1);
  return [...c].sort(([a], [b]) => (a < b ? -1 : 1)).map(([ch, n]) => `${ch}${n}`).join("");
}

const groupAnagrams = defineProblem<string[]>({
  slug: "group-anagrams",
  name: "Group Anagrams",
  code: [
    "procedure groupAnagrams(words)",
    "  groups ← empty hash map  // signature → words",
    "  for each word w",
    "    key ← the letter counts of w, e.g. a1e1t1",
    "    groups[key].push(w)",
    "  return the lists in groups",
  ],
  opsLabel: ["letter", "letters"],
  raceHint: "One tick is one letter read, by either approach.",
  presets: [
    { label: "eat, tea, tan, ate, nat, bat", input: ["eat", "tea", "tan", "ate", "nat", "bat"] },
    { label: "Ten words, four groups", input: ["listen", "stone", "silent", "notes", "below", "enlist", "tones", "elbow", "onset", "night"] },
    { label: "No anagrams at all", input: ["cat", "dog", "sun", "map", "pen", "cup", "box", "jar"] },
  ],
  inputHint: "words, e.g. eat, tea, tan, ate, nat, bat",
  parse(text) {
    const words = text.toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (words.length < 1 || words.length > 12) return "Give 1–12 words.";
    if (words.some((w) => !/^[a-z]{1,8}$/.test(w))) return "Words must be 1–8 letters, a to z.";
    return words;
  },
  format: (words) => words.join(", "),
  solve(words) {
    const r = new Recorder();
    const groups = new Map<string, string[]>();
    const view = (tones: Record<number, Tone>, i: number | null, hot: Record<string, Tone> = {}) =>
      arr(words, tones, i === null ? [] : [ptr("w", i)], [{ label: "groups", value: String(groups.size) }], {
        map: { label: "groups (signature → words)", entries: [...groups].map(([k, v]) => ({ key: k, value: v.join(", "), tone: hot[k] })) },
      });
    r.push(1, `Anagrams have exactly the same letter counts. Use those counts as a hash map key, and every anagram lands in the same bucket.`, view({}, null));
    words.forEach((w, i) => {
      r.ops += w.length;
      const key = countKey(w);
      const isNew = !groups.has(key);
      groups.set(key, [...(groups.get(key) ?? []), w]);
      r.push(4, `"${w}" → ${key}. ${isNew ? "A new signature: start a group." : `Same signature as ${groups.get(key)!.slice(0, -1).map((x) => `"${x}"`).join(", ")}: join that group.`}`, view({ [i]: isNew ? "write" : "good" }, i, { [key]: isNew ? "write" : "good" }));
    });
    r.push(5, `${groups.size} group${groups.size === 1 ? "" : "s"}, after reading each letter once (${r.ops} letters).`, view({}, null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "pairwise",
      label: "Compare with every group",
      code: [
        "procedure groupAnagrams(words)",
        "  groups ← []",
        "  for each word w",
        "    for each group g",
        "      if isAnagram(w, g's first word)  // count both",
        "        add w to g; next word",
        "    no match: start a new group with w",
      ],
      run(words) {
        const r = new Recorder();
        const groups: string[][] = [];
        const view = (tones: Record<number, Tone>, i: number | null, note?: string) =>
          arr(words, tones, i === null ? [] : [ptr("w", i)], [{ label: "checking", value: note ?? "–" }], {
            map: { label: "groups", entries: groups.map((g, k) => ({ key: `#${k + 1}`, value: g.join(", ") })) },
          });
        words.forEach((w, i) => {
          for (const g of groups) {
            r.ops += w.length + g[0].length;
            const match = w.length === g[0].length && countKey(w) === countKey(g[0]);
            r.push(4, `Is "${w}" an anagram of "${g[0]}"? ${match ? "Yes" : "No"}: counting both cost ${w.length + g[0].length} letters.`, view({ [i]: match ? "good" : "compare" }, i, `${w} vs ${g[0]}`));
            if (match) {
              g.push(w);
              return;
            }
          }
          groups.push([w]);
          r.push(6, `"${w}" matched no group: start a new one.`, view({ [i]: "write" }, i));
        });
        r.push(1, `${groups.length} group${groups.length === 1 ? "" : "s"}, after ${r.ops} letters: each word was re-counted against every earlier group.`, view({}, null));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Started a group", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Joined a group", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Compared (rival)", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

/* ---------- Product of Array Except Self ---------- */

const productExceptSelf = defineProblem<number[]>({
  slug: "product-of-array-except-self",
  name: "Product of Array Except Self",
  code: [
    "procedure productExceptSelf(nums)",
    "  left ← 1",
    "  for i = 0 to n − 1  // pass 1: left to right",
    "    answer[i] ← left  // product of everything before i",
    "    left ← left × nums[i]",
    "  right ← 1",
    "  for i = n − 1 down to 0  // pass 2: right to left",
    "    answer[i] ← answer[i] × right  // × everything after i",
    "    right ← right × nums[i]",
    "  return answer",
  ],
  opsLabel: ["multiplication", "multiplications"],
  presets: [
    { label: "[1, 2, 3, 4]", input: [1, 2, 3, 4] },
    { label: "[-1, 1, 0, -3, 3]", input: [-1, 1, 0, -3, 3] },
    { label: "8 numbers", input: [2, 3, 1, 4, 2, 5, 1, 3] },
  ],
  ...numsInput(-9, 9, 2, 8, "2–8 numbers from -9 to 9, e.g. 1, 2, 3, 4"),
  solve(nums) {
    const r = new Recorder();
    const n = nums.length;
    const before: (string | null)[] = Array(n).fill(null);
    const after: (string | null)[] = Array(n).fill(null);
    const answer: (number | null)[] = Array(n).fill(null);
    const view = (cur: [number, number] | undefined, deps: [number, number][], left: number, right: number | null, path: [number, number][] = []): TableView => ({
      kind: "table",
      rowLabels: ["nums", "before i", "after i", "answer"],
      colLabels: nums.map((_, i) => String(i)),
      values: [nums.map(String), [...before], [...after], answer.map((x) => (x === null ? null : String(x)))],
      current: cur,
      deps,
      path,
      vars: [
        { label: "left", value: String(left) },
        { label: "right", value: right === null ? "–" : String(right) },
      ],
    });
    r.push(1, `No division allowed. Every answer is (product of everything before i) × (product of everything after i): two running products, one from each end.`, view(undefined, [], 1, null));
    let left = 1;
    for (let i = 0; i < n; i++) {
      before[i] = String(left);
      answer[i] = left;
      r.push(3, `answer[${i}] ← ${left}, the product of everything left of ${i}.`, view([3, i], i ? [[0, i - 1]] : [], left, null));
      left *= nums[i];
      r.ops++;
      r.push(4, `left ← left × ${nums[i]} = ${left}.`, view([0, i], [], left, null));
    }
    let right = 1;
    for (let i = n - 1; i >= 0; i--) {
      after[i] = String(right);
      answer[i] = answer[i]! * right;
      r.ops++;
      r.push(7, `answer[${i}] ← ${before[i]} × ${right} = ${answer[i]}: everything left of ${i} times everything right of it.`, view([3, i], [[1, i], [2, i]], left, right));
      right *= nums[i];
      r.ops++;
      r.push(8, `right ← right × ${nums[i]} = ${right}.`, view([0, i], [], left, right));
    }
    r.push(9, `Done in two passes: ${r.ops} multiplications for ${n} numbers.`, view(undefined, [], left, right, nums.map((_, i): [number, number] => [3, i])));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (multiply the rest each time)",
      code: ["procedure productExceptSelf(nums)", "  for i = 0 to n − 1", "    answer[i] ← 1", "    for j = 0 to n − 1, j ≠ i", "      answer[i] ← answer[i] × nums[j]", "  return answer"],
      run(nums) {
        const r = new Recorder();
        const n = nums.length;
        const answer: (number | null)[] = Array(n).fill(null);
        const view = (cur: [number, number] | undefined, deps: [number, number][]): TableView => ({
          kind: "table",
          rowLabels: ["nums", "answer"],
          colLabels: nums.map((_, i) => String(i)),
          values: [nums.map(String), answer.map((x) => (x === null ? null : String(x)))],
          current: cur,
          deps,
          vars: [],
        });
        for (let i = 0; i < n; i++) {
          answer[i] = 1;
          for (let j = 0; j < n; j++) {
            if (j === i) continue;
            answer[i] = answer[i]! * nums[j];
            r.ops++;
            r.push(4, `answer[${i}] × ${nums[j]} = ${answer[i]}.`, view([1, i], [[0, j]]));
          }
        }
        r.push(5, `Done: ${r.ops} multiplications, n − 1 for each of the ${n} positions.`, view(undefined, []));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Being written", className: "border border-viz-current bg-viz-current/15" },
    { label: "Read from", className: "border border-amber-500 bg-amber-400/25" },
    { label: "Final answer", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Best Time to Buy and Sell Stock ---------- */

/** A highlight behind the bars from buy to sell day, as tall as the highest price in between. */
const spanWindow = (prices: number[], [from, to]: [number, number]): ArrayView["window"] => ({
  from,
  to,
  tone: "ok",
  level: Math.max(...prices.slice(from, to + 1)),
});

const stock = defineProblem<number[]>({
  slug: "best-time-to-buy-and-sell-stock",
  name: "Best Time to Buy and Sell Stock",
  code: [
    "procedure maxProfit(prices)",
    "  lowest ← prices[0]; best ← 0",
    "  for each price p, from day 1",
    "    best ← max(best, p − lowest)  // sell today?",
    "    lowest ← min(lowest, p)  // or a better day to buy",
    "  return best",
  ],
  opsLabel: ["check", "checks"],
  presets: [
    { label: "[7, 1, 5, 3, 6, 4]", input: [7, 1, 5, 3, 6, 4] },
    { label: "[7, 6, 4, 3, 1] (only falls)", input: [7, 6, 4, 3, 1] },
    { label: "Two weeks of prices", input: [9, 11, 8, 5, 7, 10, 6, 4, 9, 13, 12, 3, 8, 11] },
  ],
  ...numsInput(0, 99, 2, 16, "2–16 prices, one per day, e.g. 7, 1, 5, 3, 6, 4"),
  solve(prices) {
    const r = new Recorder();
    let lowIdx = 0;
    let best = 0;
    let bestPair: [number, number] | null = null;
    const vars = (): Var[] => [
      { label: "lowest", value: `${prices[lowIdx]} (day ${lowIdx})` },
      { label: "best profit", value: String(best), tone: "good" },
    ];
    const view = (tones: Record<number, Tone>, i: number | null) =>
      arr(prices, { [lowIdx]: "write", ...tones }, i === null ? [ptr("buy", lowIdx)] : [ptr("buy", lowIdx), ptr("sell", i)], vars(), {
        bars: true,
        window: bestPair ? spanWindow(prices, bestPair) : null,
      });
    r.push(1, `Walk through the days once, remembering the lowest price so far. Selling today can only beat the best if we bought at that low.`, view({}, null));
    for (let i = 1; i < prices.length; i++) {
      r.ops++;
      const profit = prices[i] - prices[lowIdx];
      if (profit > best) {
        best = profit;
        bestPair = [lowIdx, i];
        r.push(3, `Day ${i}: sell at ${prices[i]} after buying at ${prices[lowIdx]}: profit ${profit}, the best so far.`, view({ [i]: "good" }, i));
      } else if (prices[i] < prices[lowIdx]) {
        lowIdx = i;
        r.push(4, `Day ${i}: ${prices[i]} is a new lowest price. Any later sale is better off buying here.`, view({ [i]: "write" }, i));
      } else r.push(3, `Day ${i}: selling at ${prices[i]} would make ${profit}, no better than ${best}.`, view({ [i]: "compare" }, i));
    }
    r.push(5, best ? `Best profit: ${best} (buy on day ${bestPair![0]}, sell on day ${bestPair![1]}), after looking at each day once.` : `Prices only fell: the best is not to trade, profit 0.`, view({}, null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (every buy and sell day)",
      code: ["procedure maxProfit(prices)", "  best ← 0", "  for buy = 0 to n − 1", "    for sell = buy + 1 to n − 1", "      best ← max(best, prices[sell] − prices[buy])", "  return best"],
      run(prices) {
        const r = new Recorder();
        let best = 0;
        let pair: [number, number] | null = null;
        for (let b = 0; b < prices.length; b++)
          for (let s = b + 1; s < prices.length; s++) {
            r.ops++;
            const p = prices[s] - prices[b];
            if (p > best) {
              best = p;
              pair = [b, s];
            }
            r.push(4, `Buy day ${b} (${prices[b]}), sell day ${s} (${prices[s]}): ${p}.`, arr(prices, { [b]: "write", [s]: p > 0 && p === best ? "good" : "compare" }, [ptr("buy", b), ptr("sell", s)], [{ label: "best profit", value: String(best), tone: "good" }], {
              bars: true,
              window: pair ? spanWindow(prices, pair) : null,
            }));
          }
        r.push(5, `Best profit ${best}, after trying all ${r.ops} pairs of days.`, arr(prices, {}, [], [{ label: "best profit", value: String(best), tone: "good" }], { bars: true, window: pair ? spanWindow(prices, pair) : null }));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Lowest price so far (buy)", className: "bg-sky-500" },
    { label: "Checked", className: "bg-amber-400" },
    { label: "New best sale", className: "bg-emerald-500" },
    { label: "Best buy → sell", className: "border border-emerald-500/40 bg-emerald-500/15" },
  ],
});

/* ---------- Maximum Subarray (Kadane) ---------- */

const maxSubarray = defineProblem<number[]>({
  slug: "maximum-subarray",
  name: "Maximum Subarray",
  code: [
    "procedure maxSubArray(nums)",
    "  current ← nums[0]; best ← nums[0]",
    "  for i = 1 to n − 1",
    "    if current < 0: current ← 0  // a negative start only hurts",
    "    current ← current + nums[i]",
    "    best ← max(best, current)",
    "  return best",
  ],
  opsLabel: ["element", "elements"],
  presets: [
    { label: "[-2, 1, -3, 4, -1, 2, 1, -5, 4]", input: [-2, 1, -3, 4, -1, 2, 1, -5, 4] },
    { label: "[5, 4, -1, 7, 8]", input: [5, 4, -1, 7, 8] },
    { label: "All negative", input: [-3, -1, -4, -2, -5] },
  ],
  ...numsInput(-99, 99, 1, 14, "up to 14 numbers, e.g. -2, 1, -3, 4, -1, 2, 1, -5, 4"),
  solve(nums) {
    const r = new Recorder();
    let start = 0;
    let current = nums[0];
    let best = nums[0];
    let bestRange: [number, number] = [0, 0];
    r.ops++;
    const view = (tones: Record<number, Tone>, i: number) =>
      arr(nums, tones, [ptr("start", start), ptr("i", i)], [
        { label: "current", value: String(current), tone: "accent" },
        { label: "best", value: `${best} = sum of [${bestRange[0]}..${bestRange[1]}]`, tone: "good" },
      ], { window: { from: start, to: i, tone: current < 0 ? "bad" : "ok" } });
    r.push(1, `Kadane's algorithm: carry a running sum of the subarray ending here. Start with ${nums[0]}.`, view({ 0: "active" }, 0));
    for (let i = 1; i < nums.length; i++) {
      r.ops++;
      if (current < 0) {
        r.push(3, `The run so far sums to ${current}. Anything that starts with it is worse than starting fresh, so drop it.`, view({ [i]: "active" }, i - 1));
        current = 0;
        start = i;
      }
      current += nums[i];
      const better = current > best;
      if (better) {
        best = current;
        bestRange = [start, i];
      }
      r.push(better ? 5 : 4, `Add ${nums[i]}: the best subarray ending at ${i} sums to ${current}.${better ? ` A new best.` : ""}`, view({ [i]: better ? "good" : "active" }, i));
    }
    r.push(6, `The largest sum is ${best}, from index ${bestRange[0]} to ${bestRange[1]}. One pass, ${r.ops} elements.`, {
      ...view({}, bestRange[1]),
      pointers: [ptr("from", bestRange[0]), ptr("to", bestRange[1])],
      window: { from: bestRange[0], to: bestRange[1], tone: "ok" },
    });
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Brute force (every subarray)",
      code: ["procedure maxSubArray(nums)", "  best ← −∞", "  for i = 0 to n − 1", "    sum ← 0", "    for j = i to n − 1", "      sum ← sum + nums[j]  // sum of nums[i..j]", "      best ← max(best, sum)", "  return best"],
      run(nums) {
        const r = new Recorder();
        let best = -Infinity;
        let range: [number, number] = [0, 0];
        for (let i = 0; i < nums.length; i++) {
          let sum = 0;
          for (let j = i; j < nums.length; j++) {
            r.ops++;
            sum += nums[j];
            if (sum > best) {
              best = sum;
              range = [i, j];
            }
            r.push(5, `Sum of [${i}..${j}] = ${sum}.`, arr(nums, { [j]: "active" }, [ptr("i", i), ptr("j", j)], [{ label: "best", value: String(best), tone: "good" }], { window: { from: i, to: j, tone: "ok" } }));
          }
        }
        r.push(7, `The largest sum is ${best}, after adding up ${r.ops} subarrays.`, arr(nums, {}, [ptr("from", range[0]), ptr("to", range[1])], [{ label: "best", value: String(best), tone: "good" }], { window: { from: range[0], to: range[1], tone: "ok" } }));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current element", className: "border border-viz-current bg-viz-current/15" },
    { label: "New best", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Current run", className: "border border-emerald-500/40 bg-emerald-500/15" },
    { label: "Run with a negative sum (dropped)", className: "border border-red-500/40 bg-red-500/10" },
  ],
});

/* ---------- Longest Consecutive Sequence ---------- */

const longestConsecutive = defineProblem<number[]>({
  slug: "longest-consecutive-sequence",
  name: "Longest Consecutive Sequence",
  code: [
    "procedure longestConsecutive(nums)",
    "  set ← all of nums in a hash set",
    "  best ← 0",
    "  for each x in set",
    "    if x − 1 is not in set  // x starts a run",
    "      length ← 1",
    "      while x + length is in set: length ← length + 1",
    "      best ← max(best, length)",
    "  return best",
  ],
  opsLabel: ["lookup", "lookups"],
  presets: [
    { label: "[100, 4, 200, 1, 3, 2]", input: [100, 4, 200, 1, 3, 2] },
    { label: "[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]", input: [0, 3, 7, 2, 5, 8, 4, 6, 0, 1] },
    { label: "One long run, backwards", input: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] },
  ],
  ...numsInput(-99, 999, 1, 14, "up to 14 numbers, e.g. 100, 4, 200, 1, 3, 2"),
  solve(nums) {
    const r = new Recorder();
    const set = new Set(nums);
    r.ops += nums.length;
    let best = 0;
    let bestRun: number[] = [];
    const idx = (x: number) => nums.indexOf(x);
    const view = (tones: Record<number, Tone>, hot: Record<string, Tone> = {}) =>
      arr(nums, tones, [], [{ label: "longest", value: `${best}${bestRun.length ? ` (${bestRun[0]}…${bestRun[bestRun.length - 1]})` : ""}`, tone: "good" }], {
        map: { label: "set", entries: setEntries(set, hot) },
      });
    r.push(1, `Put every number in a hash set (${nums.length} inserts). Now "is x + 1 here?" is one lookup.`, view({}));
    for (const x of set) {
      r.ops++;
      if (set.has(x - 1)) {
        r.push(4, `${x - 1} is in the set, so ${x} is in the middle of a run. Skip it: the run will be counted from its start.`, view({ [idx(x)]: "dim" }, { [x]: "dim", [x - 1]: "compare" }));
        continue;
      }
      let len = 1;
      const run = [x];
      const tones: Record<number, Tone> = { [idx(x)]: "active" };
      r.push(4, `${x - 1} isn't in the set: ${x} starts a run. Count upward.`, view({ ...tones }, { [x]: "active" }));
      for (;;) {
        r.ops++;
        if (!set.has(x + len)) break;
        run.push(x + len);
        tones[idx(x + len)] = "write";
        len++;
        r.push(6, `${x + len - 1} is in the set: the run is ${len} long.`, view({ ...tones }, Object.fromEntries(run.map((v) => [v, "write" as Tone]))));
      }
      if (len > best) {
        best = len;
        bestRun = run;
      }
      r.push(7, `${x + len} isn't in the set: this run ends at length ${len}.`, view(Object.fromEntries(run.map((v) => [idx(v), "good" as Tone]))));
    }
    r.push(8, `The longest run is ${best} long. Each number was looked at a constant number of times: ${r.ops} lookups.`, view(Object.fromEntries(bestRun.map((v) => [idx(v), "good" as Tone]))));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "every-start",
      label: "Count up from every number",
      code: ["procedure longestConsecutive(nums)", "  set ← all of nums in a hash set", "  for each x in set  // no check for a run's start", "    length ← 1", "    while x + length is in set: length ← length + 1", "    best ← max(best, length)", "  return best"],
      run(nums) {
        const r = new Recorder();
        const set = new Set(nums);
        r.ops += nums.length;
        let best = 0;
        r.push(1, `Same set, but count upward from every number, not just from the start of each run.`, arr(nums, {}, [], []));
        for (const x of set) {
          let len = 1;
          r.ops++;
          while (set.has(x + len)) {
            len++;
            r.ops++;
          }
          best = Math.max(best, len);
          const tones: Record<number, Tone> = {};
          for (let k = 0; k < len; k++) tones[nums.indexOf(x + k)] = "compare";
          r.push(4, `From ${x}: a run of ${len} (${len} lookups). The numbers after ${x} get counted again from their own starts.`, arr(nums, tones, [], [{ label: "longest", value: String(best), tone: "good" }]));
        }
        r.push(6, `Longest run ${best}, after ${r.ops} lookups. On one long run that's O(n²).`, arr(nums, {}, [], [{ label: "longest", value: String(best), tone: "good" }]));
        return { steps: r.steps };
      },
    },
    {
      id: "sort",
      label: "Sort, then scan",
      code: ["procedure longestConsecutive(nums)", "  sort nums  // merge sort: O(n log n)", "  walk the sorted list, counting runs of +1 steps", "  return the longest run"],
      run(nums) {
        const r = new Recorder();
        const sorted = recordMergeSort(r, nums.map((x) => ({ key: x, label: String(x) })), false, () => []).map((it) => it.key);
        let best = 1;
        let len = 1;
        for (let i = 1; i < sorted.length; i++) {
          r.ops++;
          if (sorted[i] === sorted[i - 1]) continue;
          len = sorted[i] === sorted[i - 1] + 1 ? len + 1 : 1;
          best = Math.max(best, len);
          r.push(2, sorted[i] === sorted[i - 1] + 1 ? `${sorted[i]} follows ${sorted[i - 1]}: run of ${len}.` : `${sorted[i]} doesn't follow ${sorted[i - 1]}: a new run starts.`, arr(sorted, { [i]: len > 1 ? "write" : "active" }, [ptr("i", i)], [{ label: "longest", value: String(best), tone: "good" }]));
        }
        r.push(3, `Longest run ${best}.`, arr(sorted, {}, [], [{ label: "longest", value: String(best), tone: "good" }]));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Start of a run", className: "border border-viz-current bg-viz-current/15" },
    { label: "Counted in the run", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Skipped (not a start)", className: "border border-border bg-card opacity-35" },
    { label: "Longest run", className: "border border-emerald-500 bg-emerald-500/20" },
  ],
});

/* ---------- Majority Element ---------- */

const majorityElement = defineProblem<number[]>({
  slug: "majority-element",
  name: "Majority Element",
  code: [
    "procedure majorityElement(nums)  // one value fills more than half",
    "  candidate ← none; count ← 0",
    "  for each x in nums",
    "    if count = 0: candidate ← x  // nothing left to defend: back x",
    "    count ← count + 1 if x = candidate, else count − 1",
    "  return candidate  // the majority outlasts every cancellation",
  ],
  opsLabel: ["step", "steps"],
  raceHint: "Each tick is one number read. Both are O(n); the vote keeps two variables, the map one entry per distinct value.",
  presets: [
    { label: "[3, 2, 3]", input: [3, 2, 3] },
    { label: "[2, 2, 1, 1, 1, 2, 2]", input: [2, 2, 1, 1, 1, 2, 2] },
    { label: "Many distinct values", input: [7, 1, 7, 2, 7, 3, 7, 4, 7, 5, 7, 6, 7] },
  ],
  ...numsInput(-99, 99, 1, 15, "numbers where one value fills more than half, e.g. 2, 2, 1, 1, 1, 2, 2"),
  parse(text) {
    const nums = parseInts(text, { min: -99, max: 99, minLen: 1, maxLen: 15 });
    if (typeof nums === "string") return nums;
    const counts = new Map<number, number>();
    for (const x of nums) counts.set(x, (counts.get(x) ?? 0) + 1);
    if (![...counts.values()].some((c) => c * 2 > nums.length)) return "One value has to appear more than half the time.";
    return nums;
  },
  solve(nums) {
    const r = new Recorder();
    let candidate: number | null = null;
    let count = 0;
    const vars = (): Var[] => [
      { label: "candidate", value: candidate === null ? "none" : String(candidate), tone: "accent" },
      { label: "count", value: String(count) },
    ];
    const tones = (i: number, t: Tone): Record<number, Tone> => {
      const out: Record<number, Tone> = {};
      for (let k = 0; k < i; k++) out[k] = "dim";
      out[i] = t;
      return out;
    };
    r.push(1, "Boyer–Moore voting: pair each vote for the candidate against a vote for anything else, and cancel them. The majority has more votes than everything else put together, so it is still standing at the end.", arr(nums, {}, [], vars()));
    nums.forEach((x, i) => {
      r.ops++;
      if (count === 0) {
        candidate = x;
        r.push(3, `count is 0: every earlier vote has cancelled out. Back ${x} as the new candidate.`, arr(nums, tones(i, "write"), [ptr("i", i)], vars()));
      }
      if (x === candidate) {
        count++;
        r.push(4, `${x} matches the candidate: count goes up to ${count}.`, arr(nums, tones(i, "good"), [ptr("i", i)], vars()));
      } else {
        count--;
        r.push(4, `${x} isn't ${candidate}: it cancels one vote. count goes down to ${count}.`, arr(nums, tones(i, "bad"), [ptr("i", i)], vars()));
      }
    });
    const final = Object.fromEntries(nums.map((x, i) => [i, x === candidate ? ("good" as Tone) : ("idle" as Tone)]));
    r.push(5, `The majority element is ${candidate}. One pass, and two variables of memory.`, arr(nums, final, [], vars()));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "count",
      label: "Count with a hash map",
      code: ["procedure majorityElement(nums)", "  count ← empty map", "  for each x in nums", "    count[x] ← count[x] + 1", "    if count[x] > n / 2: return x"],
      run(nums) {
        const r = new Recorder();
        const counts = new Map<number, number>();
        const view = (i?: number, hot?: number, tone: Tone = "write") =>
          arr(nums, i === undefined ? {} : { [i]: "active" }, i === undefined ? [] : [ptr("i", i)], [{ label: "map size", value: String(counts.size) }], { map: { label: "count", entries: entries(counts, hot === undefined ? {} : { [String(hot)]: tone }) } });
        r.push(1, "Count every value until one passes half.", view());
        for (let i = 0; i < nums.length; i++) {
          r.ops++;
          const c = (counts.get(nums[i]) ?? 0) + 1;
          counts.set(nums[i], c);
          if (c * 2 > nums.length) {
            r.push(4, `${nums[i]} has been seen ${c} times, more than half of ${nums.length}: it's the majority. The map grew to ${counts.size} entries.`, view(i, nums[i], "good"));
            return { steps: r.steps };
          }
          r.push(3, `count[${nums[i]}] = ${c}.`, view(i, nums[i]));
        }
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "New candidate", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Vote for the candidate", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Vote against (cancels one)", className: "border border-red-500 bg-red-500/15" },
    { label: "Already counted", className: "border border-border opacity-35" },
  ],
});

/* ---------- Longest Palindrome ---------- */

const longestPalindromeLength = defineProblem<{ s: string }>({
  slug: "longest-palindrome",
  name: "Longest Palindrome",
  code: [
    "procedure longestPalindrome(s)  // build one from s's letters",
    "  odd ← empty set  // letters seen an odd number of times so far",
    "  for each char c in s",
    "    if c is in odd: remove c  // completes a pair: one for each end",
    "    else: add c to odd",
    "  if odd is empty: return len(s)",
    "  return len(s) − size(odd) + 1  // one leftover letter can sit in the middle",
  ],
  opsLabel: ["letter read", "letters read"],
  raceHint: "Each tick is one letter read. Counting each distinct letter by rescanning the string reads it once per distinct letter.",
  presets: [
    { label: "abccccdd", input: { s: "abccccdd" } },
    { label: "Case matters: AaBbCc", input: { s: "AaBbCc" } },
    { label: "Many letters", input: { s: "racecarxyzzyabcba" } },
  ],
  inputHint: "letters only (case matters), e.g. abccccdd",
  parse(text) {
    const s = text.replace(/\s+/g, "");
    if (!/^[a-z]{1,20}$/i.test(s)) return "Use 1 to 20 letters.";
    return { s };
  },
  format: ({ s }) => s,
  solve({ s }) {
    const r = new Recorder();
    const odd = new Set<string>();
    let pairs = 0;
    const view = (i: number | null, tone: Tone = "active", hot?: string) =>
      arr([...s], i === null ? {} : { [i]: tone }, i === null ? [] : [ptr("i", i)], [{ label: "pairs", value: String(pairs) }, { label: "unpaired", value: String(odd.size) }], { map: { label: "odd (unpaired letters)", entries: [...odd].map((k) => ({ key: k, value: "", tone: k === hot ? ("write" as Tone) : undefined })) } });
    r.push(1, "A palindrome reads the same both ways, so letters go in matching pairs, one at each end, plus at most one unpaired letter in the middle. Only how many of each letter there is matters, not the order.", view(null));
    for (let i = 0; i < s.length; i++) {
      r.ops++;
      const c = s[i];
      if (odd.has(c)) {
        odd.delete(c);
        pairs++;
        r.push(3, `'${c}' was waiting for a partner: that's a pair (${pairs} so far). Take it out of the set.`, view(i, "good"));
      } else {
        odd.add(c);
        r.push(4, `'${c}' has no partner yet: add it to the set.`, view(i, "write", c));
      }
    }
    const ans = odd.size ? s.length - odd.size + 1 : s.length;
    r.push(odd.size ? 6 : 5, odd.size ? `${pairs} pairs give ${2 * pairs} letters, and one of the ${odd.size} unpaired letters (${[...odd].join(", ")}) goes in the middle: ${ans}.` : `Every letter is paired: all ${ans} letters fit.`, view(null));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "rescan",
      label: "Count each letter by rescanning",
      code: ["procedure longestPalindrome(s)", "  for each distinct letter c in s", "    k ← number of times c appears in s  // a full scan", "    total ← total + k rounded down to even", "  add 1 if any k was odd"],
      run({ s }) {
        const r = new Recorder();
        const letters = [...new Set(s)];
        let total = 0;
        let anyOdd = false;
        const view = (i: number | null, c?: string) =>
          arr([...s], Object.fromEntries([...s].map((ch, k) => [k, k === i ? "active" : ch === c ? "compare" : "idle"])) as Record<number, Tone>, i === null ? [] : [ptr("i", i)], [{ label: "letter", value: c ?? "—" }, { label: "total", value: String(total) }]);
        r.push(1, `${letters.length} distinct letters, and each one gets its own full pass over the string.`, view(null));
        for (const c of letters) {
          let k = 0;
          for (let i = 0; i < s.length; i++) {
            r.ops++;
            if (s[i] === c) k++;
            r.push(2, `Counting '${c}': ${k} so far.`, view(i, c));
          }
          total += k - (k % 2);
          if (k % 2) anyOdd = true;
          r.push(3, `'${c}' appears ${k} time${k === 1 ? "" : "s"}: use ${k - (k % 2)}.`, view(null, c));
        }
        r.push(4, `${total + (anyOdd ? 1 : 0)}, after reading ${r.ops} letters for a ${s.length}-letter string.`, view(null));
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Current letter", className: "border border-viz-current bg-viz-current/15" },
    { label: "Waiting for a partner", className: "border border-sky-500 bg-sky-500/20" },
    { label: "Completes a pair", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Counted (rival)", className: "border border-amber-500 bg-amber-400/25" },
  ],
});

export const arrayHashingProblems: Record<string, AnyProblem> = Object.fromEntries(
  [twoSum, containsDuplicate, validAnagram, groupAnagrams, productExceptSelf, stock, maxSubarray, longestConsecutive, majorityElement, longestPalindromeLength].map((p) => [p.slug, p]),
);

