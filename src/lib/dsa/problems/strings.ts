/**
 * String algorithms: pattern search (KMP, Rabin-Karp, Z-algorithm) raced against the naive
 * search, and Longest Palindromic Substring (expand around the center vs brute force).
 * The text is an array view; the window is where the pattern is lined up. One op = one
 * character comparison (or one hash computed). Client-safe.
 */
import { defineProblem, fmtList, Recorder, splitTwo, type AnyProblem, type ArrayView, type Pointer, type Tone, type Var } from "./types";

type SearchInput = { text: string; pattern: string };

function arr(values: string[], tones: Record<number, Tone>, pointers: Pointer[], vars: Var[], extra: Partial<ArrayView> = {}): ArrayView {
  return { kind: "array", cells: values.map((v, i) => ({ value: v, tone: tones[i] ?? "idle" })), pointers, vars, ...extra };
}

function parseSearch(text: string): SearchInput | string {
  const parts = splitTwo(text, "text ; pattern");
  if (typeof parts === "string") return parts;
  const [t, p] = parts;
  if (!/^[a-z]{1,20}$/i.test(t)) return "The text must be 1–20 letters.";
  if (!/^[a-z]{1,8}$/i.test(p)) return "The pattern must be 1–8 letters.";
  if (p.length > t.length) return "The pattern can't be longer than the text.";
  return { text: t.toLowerCase(), pattern: p.toLowerCase() };
}

const searchPresets: { label: string; input: SearchInput }[] = [
  { label: "Worst case for naive: aaa…ab ; aaaaaab", input: { text: "aaaaaaaaaaaaaaaaaaab", pattern: "aaaaaab" } },
  { label: "abxabcabcaby ; abcaby", input: { text: "abxabcabcaby", pattern: "abcaby" } },
  { label: "Ordinary text: helloworld ; world", input: { text: "helloworld", pattern: "world" } },
];

const searchShared = {
  opsLabel: ["comparison", "comparisons"] as [string, string],
  inputHint: "text ; pattern (letters only), e.g. abxabcabcaby ; abcaby",
  parse: parseSearch,
  format: ({ text, pattern }: SearchInput) => `${text} ; ${pattern}`,
};

const searchVars = (pattern: string, extra: Var[] = []): Var[] => [{ label: "pattern", value: pattern }, ...extra];

/** The naive search every clever one races against. */
const naiveRival = {
  id: "naive",
  label: "Naive search",
  code: ["procedure search(text, pattern)", "  for s = 0 to n - m", "    j ← 0", "    while j < m and text[s + j] == pattern[j]: j ← j + 1", "    if j == m: return s", "  return -1"],
  run({ text, pattern }: SearchInput) {
    const r = new Recorder();
    const t = [...text];
    const n = t.length;
    const m = pattern.length;
    r.push(1, "Line the pattern up at every position and compare from its start.", arr(t, {}, [], searchVars(pattern)));
    for (let s = 0; s <= n - m; s++) {
      let j = 0;
      while (j < m) {
        r.ops++;
        const ok = t[s + j] === pattern[j];
        const tones: Record<number, Tone> = {};
        for (let k = 0; k < j; k++) tones[s + k] = "good";
        tones[s + j] = ok ? "good" : "bad";
        r.push(3, `Shift ${s}: text[${s + j}] '${t[s + j]}' vs pattern[${j}] '${pattern[j]}'${ok ? "." : ": mismatch, shift by one and start over."}`, arr(t, tones, [{ label: "s", index: s }], searchVars(pattern), { window: { from: s, to: s + m - 1, tone: ok ? "ok" : "bad" } }));
        if (!ok) break;
        j++;
      }
      if (j === m) {
        r.push(4, `Found "${pattern}" at ${s}, after ${r.ops} comparisons.`, arr(t, {}, [], searchVars(pattern), { window: { from: s, to: s + m - 1, tone: "ok" } }));
        return { steps: r.steps };
      }
    }
    r.push(5, `Not found, after ${r.ops} comparisons: up to (n − m + 1) × m.`, arr(t, {}, [], searchVars(pattern)));
    return { steps: r.steps };
  },
};

const searchLegend = [
  { label: "Match", className: "border border-emerald-500 bg-emerald-500/20" },
  { label: "Mismatch", className: "border border-red-500 bg-red-500/15" },
  { label: "Pattern lined up here", className: "bg-emerald-500/15 ring-1 ring-emerald-500/40" },
];

/* ---------- KMP ---------- */

function lpsTable(p: string) {
  const lps = Array(p.length).fill(0);
  for (let i = 1, len = 0; i < p.length; ) {
    if (p[i] === p[len]) lps[i++] = ++len;
    else if (len) len = lps[len - 1];
    else lps[i++] = 0;
  }
  return lps;
}

const kmp = defineProblem<SearchInput>({
  slug: "kmp",
  name: "KMP String Matching",
  code: [
    "procedure kmpSearch(text, pattern)",
    "  lps ← longest proper prefix that's also a suffix, for each prefix of pattern",
    "  j ← 0  // characters of pattern matched so far",
    "  for i = 0 to n - 1",
    "    while j > 0 and text[i] ≠ pattern[j]",
    "      j ← lps[j - 1]  // fall back, keep what still matches",
    "    if text[i] == pattern[j]: j ← j + 1",
    "    if j == m: return i - m + 1",
    "  return -1",
  ],
  ...searchShared,
  raceHint: "Each tick is one character comparison. KMP never moves backwards in the text.",
  presets: searchPresets,
  solve({ text, pattern }) {
    const r = new Recorder();
    const t = [...text];
    const n = t.length;
    const m = pattern.length;
    const lps = lpsTable(pattern);
    r.ops += Math.max(0, 2 * m - 2);
    const lpsMap = (hot?: number): ArrayView["map"] => ({ label: "lps (pattern letter → fallback length)", entries: [...pattern].map((c, k) => ({ key: `${k}:${c}`, value: String(lps[k]), tone: k === hot ? ("active" as Tone) : undefined })) });
    r.push(1, `Preprocess the pattern (≈ ${Math.max(0, 2 * m - 2)} comparisons): lps[k] says how much of the pattern still matches after a mismatch, if pattern[0..k] had matched. For "${pattern}": ${fmtList(lps)}.`, arr(t, {}, [], searchVars(pattern), { map: lpsMap() }));
    let j = 0;
    for (let i = 0; i < n; i++) {
      while (j > 0 && t[i] !== pattern[j]) {
        r.ops++;
        const tones: Record<number, Tone> = { [i]: "bad" };
        for (let k = i - j; k < i; k++) tones[k] = "good";
        r.push(4, `text[${i}] '${t[i]}' ≠ pattern[${j}] '${pattern[j]}'. Don't restart: the last ${lps[j - 1]} matched letter${lps[j - 1] === 1 ? " is" : "s are"} also the pattern's start, so j = lps[${j - 1}] = ${lps[j - 1]}.`, arr(t, tones, [{ label: "i", index: i }], searchVars(pattern, [{ label: "j", value: String(j) }]), { window: { from: i - j, to: i - j + m - 1, tone: "bad" }, map: lpsMap(j - 1) }));
        j = lps[j - 1];
      }
      r.ops++;
      if (t[i] === pattern[j]) {
        j++;
        const tones: Record<number, Tone> = {};
        for (let k = i - j + 1; k <= i; k++) tones[k] = "good";
        r.push(6, `text[${i}] '${t[i]}' = pattern[${j - 1}]: ${j} of ${m} matched.`, arr(t, tones, [{ label: "i", index: i }], searchVars(pattern, [{ label: "j", value: String(j) }]), { window: { from: i - j + 1, to: i - j + m, tone: "ok" }, map: lpsMap() }));
        if (j === m) {
          r.push(7, `All ${m} matched: "${pattern}" starts at ${i - m + 1}. ${r.ops} comparisons, and i never moved backwards.`, arr(t, tones, [], searchVars(pattern), { window: { from: i - m + 1, to: i, tone: "ok" }, map: lpsMap() }));
          return { steps: r.steps };
        }
      } else {
        r.push(6, `text[${i}] '${t[i]}' ≠ pattern[0]: move on.`, arr(t, { [i]: "bad" }, [{ label: "i", index: i }], searchVars(pattern, [{ label: "j", value: "0" }]), { window: { from: i, to: Math.min(n - 1, i + m - 1), tone: "bad" }, map: lpsMap() }));
      }
    }
    r.push(8, `Not found, after ${r.ops} comparisons: O(n + m).`, arr(t, {}, [], searchVars(pattern), { map: lpsMap() }));
    return { steps: r.steps };
  },
  rivals: [naiveRival],
  legend: searchLegend,
});

/* ---------- Rabin-Karp ---------- */

const BASE = 26;
const MOD = 101;
const code = (c: string) => c.charCodeAt(0) - 96;

const rabinKarp = defineProblem<SearchInput>({
  slug: "rabin-karp",
  name: "Rabin-Karp String Matching",
  code: [
    "procedure rabinKarp(text, pattern)",
    "  hp ← hash(pattern); hw ← hash(text[0..m-1])",
    "  for s = 0 to n - m",
    "    if hw == hp and text[s..s+m-1] == pattern: return s",
    "    if s < n - m",
    "      hw ← roll(hw): drop text[s], add text[s + m]  // O(1)",
    "  return -1",
  ],
  ...searchShared,
  raceHint: "Each tick is one character comparison or one hash update.",
  presets: [...searchPresets, { label: "Spurious hit: abcdefghij ; fx", input: { text: "abcdefghij", pattern: "fx" } }],
  solve({ text, pattern }) {
    const r = new Recorder();
    const t = [...text];
    const n = t.length;
    const m = pattern.length;
    const hashOf = (s: string[]) => s.reduce((h, c) => (h * BASE + code(c)) % MOD, 0);
    const high = Array.from({ length: m - 1 }).reduce<number>((h) => (h * BASE) % MOD, 1);
    const hp = hashOf([...pattern]);
    let hw = hashOf(t.slice(0, m));
    r.ops += 2 * m;
    const vars = (s: number): Var[] => searchVars(pattern, [{ label: "pattern hash", value: String(hp) }, { label: "window hash", value: String(hw), tone: hw === hp ? "good" : undefined }, { label: "s", value: String(s) }]);
    r.push(1, `Turn the pattern into a number: hash("${pattern}") = ${hp} (base ${BASE}, mod ${MOD}). Hash the first window too. Comparing two numbers is one step, however long the pattern.`, arr(t, {}, [], vars(0), { window: { from: 0, to: m - 1, tone: "ok" } }));
    for (let s = 0; s <= n - m; s++) {
      r.ops++;
      if (hw === hp) {
        r.push(3, `Window ${s} has hash ${hw}, the same as the pattern. Hashes can collide, so check the letters.`, arr(t, {}, [{ label: "s", index: s }], vars(s), { window: { from: s, to: s + m - 1, tone: "ok" } }));
        let j = 0;
        while (j < m && t[s + j] === pattern[j]) {
          r.ops++;
          j++;
        }
        if (j < m) r.ops++;
        if (j === m) {
          r.push(3, `All ${m} letters match: found at ${s}, after ${r.ops} steps.`, arr(t, Object.fromEntries(pattern.split("").map((_, k) => [s + k, "good" as Tone])), [], vars(s), { window: { from: s, to: s + m - 1, tone: "ok" } }));
          return { steps: r.steps };
        }
        r.push(3, `Letter ${j} differs: a spurious hit (two strings with the same hash). Move on.`, arr(t, { [s + j]: "bad" }, [{ label: "s", index: s }], vars(s), { window: { from: s, to: s + m - 1, tone: "bad" } }));
      } else {
        r.push(3, `Window ${s}: hash ${hw} ≠ ${hp}. Skip it without comparing a single letter.`, arr(t, {}, [{ label: "s", index: s }], vars(s), { window: { from: s, to: s + m - 1, tone: "bad" } }));
      }
      if (s < n - m) {
        hw = (((hw - ((code(t[s]) * high) % MOD) + MOD) % MOD) * BASE + code(t[s + m])) % MOD;
        r.ops++;
        r.push(5, `Roll the hash: remove '${t[s]}', add '${t[s + m]}'. New window hash ${hw}, in O(1).`, arr(t, { [s]: "dim", [s + m]: "write" }, [{ label: "s", index: s + 1 }], vars(s + 1), { window: { from: s + 1, to: s + m, tone: "ok" } }));
      }
    }
    r.push(6, `Not found. O(n + m) on average; many spurious hits could make it O(n·m).`, arr(t, {}, [], vars(n - m)));
    return { steps: r.steps };
  },
  rivals: [naiveRival],
  legend: [...searchLegend, { label: "Letter rolled in", className: "border border-sky-500 bg-sky-500/20" }],
});

/* ---------- Z-algorithm ---------- */

const zAlgorithm = defineProblem<SearchInput>({
  slug: "z-algorithm",
  name: "Z-Algorithm",
  code: [
    "procedure zSearch(text, pattern)",
    "  s ← pattern + '$' + text; z[0] ← 0; l ← r ← 0",
    "  for i = 1 to |s| - 1",
    "    if i < r: z[i] ← min(r - i, z[i - l])  // reuse the z-box",
    "    while s[z[i]] == s[i + z[i]]: z[i] ← z[i] + 1  // extend",
    "    if i + z[i] > r: l ← i; r ← i + z[i]",
    "    if z[i] == m: the pattern starts at i - m - 1",
  ],
  ...searchShared,
  raceHint: "Each tick is one character comparison.",
  presets: searchPresets,
  solve({ text, pattern }) {
    const rec = new Recorder();
    const m = pattern.length;
    const s = [...`${pattern}$${text}`];
    const N = s.length;
    const z = Array(N).fill(0);
    let l = 0;
    let r = 0;
    const view = (i: number | null, tones: Record<number, Tone> = {}) =>
      arr(s, { [m]: "dim", ...tones }, i === null ? [] : [{ label: "i", index: i }], [{ label: "z", value: fmtList(z.map((v, k) => (k === 0 || (i !== null && k > i) ? "·" : v))) }, { label: "z-box", value: r > l ? `[${l}, ${r - 1}]` : "—" }], { window: r > l ? { from: l, to: r - 1, tone: "ok" } : null });
    rec.push(1, `Glue them together: "${pattern}$${text}". z[i] = how many letters starting at i match the start of the string. Wherever z[i] = ${m}, the pattern occurs. The '$' stops a match from running past the pattern.`, view(null));
    for (let i = 1; i < N; i++) {
      if (i < r) {
        z[i] = Math.min(r - i, z[i - l]);
        if (z[i]) rec.push(3, `i = ${i} is inside the z-box [${l}, ${r - 1}], which copies the start of the string. So z[${i}] is at least min(${r - i}, z[${i - l}]) = ${z[i]}, with no comparisons.`, view(i, { [i]: "active", [i - l]: "write" }));
      }
      while (i + z[i] < N && s[z[i]] === s[i + z[i]]) {
        rec.ops++;
        z[i]++;
      }
      if (i + z[i] < N) rec.ops++;
      if (i + z[i] > r) {
        l = i;
        r = i + z[i];
      }
      const hit = z[i] === m;
      const tones: Record<number, Tone> = { [i]: "active" };
      for (let k = 0; k < z[i]; k++) tones[i + k] = "good";
      rec.push(hit ? 6 : 4, hit ? `z[${i}] = ${m}: the whole pattern matches at text index ${i - m - 1}. Found, after ${rec.ops} comparisons.` : `z[${i}] = ${z[i]}${z[i] ? `: ${z[i]} letter${z[i] === 1 ? "" : "s"} from ${i} match the start` : ""}.`, view(i, tones));
      if (hit) return { steps: rec.steps };
    }
    rec.push(6, `No z value reached ${m}: not found. O(n + m) comparisons.`, view(null));
    return { steps: rec.steps };
  },
  rivals: [naiveRival],
  legend: [
    { label: "Position i", className: "bg-viz-current" },
    { label: "Matches the start", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "z-box [l, r]", className: "bg-emerald-500/15 ring-1 ring-emerald-500/40" },
    { label: "Mirror used for the free start", className: "border border-sky-500 bg-sky-500/20" },
  ],
});

/* ---------- Longest Palindromic Substring ---------- */

const longestPalindrome = defineProblem<{ s: string }>({
  slug: "longest-palindromic-substring",
  name: "Longest Palindromic Substring",
  code: [
    "procedure longestPalindrome(s)",
    "  best ← s[0]",
    "  for each center c (a letter, or the gap between two letters)",
    "    lo, hi ← the edges of c",
    "    while lo >= 0 and hi < n and s[lo] == s[hi]",
    "      lo ← lo - 1; hi ← hi + 1  // grow outwards",
    "    best ← the longer of best and s[lo + 1..hi - 1]",
    "  return best",
  ],
  opsLabel: ["comparison", "comparisons"],
  presets: [
    { label: "babad", input: { s: "babad" } },
    { label: "No long palindrome", input: { s: "abcdefghijklmnop" } },
    { label: "forgeeksskeegfor", input: { s: "forgeeksskeegfor" } },
    { label: "abacdfgdcaba", input: { s: "abacdfgdcaba" } },
  ],
  inputHint: "letters, e.g. babad",
  parse(text) {
    const s = text.trim().toLowerCase();
    if (!/^[a-z]{1,16}$/.test(s)) return "Use 1 to 16 letters.";
    // Wrapped in an object: a bare string result would read as a parse error.
    return { s };
  },
  format: ({ s }) => s,
  solve({ s }) {
    const r = new Recorder();
    const t = [...s];
    const n = t.length;
    let best: [number, number] = [0, 0];
    const vars = (): Var[] => [{ label: "best", value: `"${s.slice(best[0], best[1] + 1)}" (${best[1] - best[0] + 1})`, tone: "good" }];
    r.push(1, "Every palindrome mirrors around its center. There are 2n − 1 centers (each letter, and each gap for even lengths). Grow outwards from each while the two ends match.", arr(t, {}, [], vars(), { window: { from: 0, to: 0, tone: "ok" } }));
    for (let c = 0; c < 2 * n - 1; c++) {
      let lo = Math.floor(c / 2);
      let hi = lo + (c % 2);
      while (lo >= 0 && hi < n) {
        r.ops++;
        if (t[lo] !== t[hi]) {
          r.push(4, `Center ${c % 2 ? `between ${lo} and ${hi}` : `at ${lo}`}: '${t[lo]}' ≠ '${t[hi]}', stop.`, arr(t, { [lo]: "bad", [hi]: "bad" }, [{ label: "lo", index: lo }, { label: "hi", index: hi }], vars(), { window: hi - lo > 1 ? { from: lo + 1, to: hi - 1, tone: "ok" } : null }));
          break;
        }
        r.push(5, `'${t[lo]}' = '${t[hi]}': "${s.slice(lo, hi + 1)}" is a palindrome. Grow.`, arr(t, { [lo]: "good", [hi]: "good" }, [{ label: "lo", index: lo }, { label: "hi", index: hi }], vars(), { window: { from: lo, to: hi, tone: "ok" } }));
        if (hi - lo > best[1] - best[0]) {
          best = [lo, hi];
          r.push(6, `New best: "${s.slice(lo, hi + 1)}".`, arr(t, {}, [], vars(), { window: { from: lo, to: hi, tone: "ok" } }));
        }
        lo--;
        hi++;
      }
    }
    r.push(7, `Longest: "${s.slice(best[0], best[1] + 1)}". O(n²) worst case, O(1) memory. Manacher's algorithm gets O(n) by reusing mirrors, like the Z-algorithm does.`, arr(t, {}, [], vars(), { window: { from: best[0], to: best[1], tone: "ok" } }));
    return { steps: r.steps };
  },
  rivals: [
    {
      id: "brute",
      label: "Check every substring",
      code: ["procedure longestPalindrome(s)", "  for each substring s[i..j], longest first", "    if it reads the same backwards: return it"],
      run({ s }) {
        const r = new Recorder();
        const t = [...s];
        const n = t.length;
        r.push(1, "Try substrings from longest to shortest; check each by comparing its ends inwards.", arr(t, {}, [], []));
        for (let len = n; len >= 1; len--)
          for (let i = 0; i + len <= n; i++) {
            const j = i + len - 1;
            let a = i;
            let b = j;
            let ok = true;
            while (a < b) {
              r.ops++;
              if (t[a] !== t[b]) {
                ok = false;
                break;
              }
              a++;
              b--;
            }
            r.push(2, `"${s.slice(i, j + 1)}": ${ok ? "a palindrome." : `'${t[a]}' ≠ '${t[b]}'.`}`, arr(t, ok ? {} : { [a]: "bad", [b]: "bad" }, [], [], { window: { from: i, to: j, tone: ok ? "ok" : "bad" } }));
            if (ok) {
              r.push(2, `Longest: "${s.slice(i, j + 1)}", after ${r.ops} comparisons: O(n³).`, arr(t, {}, [], [], { window: { from: i, to: j, tone: "ok" } }));
              return { steps: r.steps };
            }
          }
        return { steps: r.steps };
      },
    },
  ],
  legend: [
    { label: "Ends match", className: "border border-emerald-500 bg-emerald-500/20" },
    { label: "Ends differ", className: "border border-red-500 bg-red-500/15" },
    { label: "Palindrome so far", className: "bg-emerald-500/15 ring-1 ring-emerald-500/40" },
  ],
});

export const stringProblems: Record<string, AnyProblem> = Object.fromEntries(
  [kmp, rabinKarp, zAlgorithm, longestPalindrome].map((p) => [p.slug, p]),
);
