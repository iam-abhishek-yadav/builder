import type { AlgorithmInfo } from "../types";
import { arrayHashingProblems } from "./arrays-hashing";
import { backtrackingProblems } from "./backtracking";
import { dpProblems } from "./dp";
import { graphProblems } from "./graphs";
import { gridGraphProblems } from "./grid-graphs";
import { heapProblems } from "./heaps";
import { treeProblems } from "./trees";
import { twoPointerProblems } from "./two-pointers";

export type ProblemInfo = AlgorithmInfo & {
  /** Brute-force complexity, shown next to the solution's. */
  brute?: string;
  practice?: { label: string; href: string };
  /** The technique, in title case, when it differs from the category's (e.g. Sliding Window). */
  technique?: string;
};

export type ProblemCategory = {
  slug: "arrays-hashing" | "two-pointers" | "backtracking" | "dynamic-programming" | "grid-graphs" | "graphs" | "trees" | "heaps";
  name: string;
  /** Eyebrow on problem pages. */
  short: string;
  /** Technique name for search titles, e.g. "Two Pointers". */
  technique: string;
  intro: string;
  problems: ProblemInfo[];
};

const lc = (n: number, slug: string) => ({ label: `LeetCode ${n}`, href: `https://leetcode.com/problems/${slug}/` });

const name = (reg: Record<string, { name: string }>, slug: string) => reg[slug].name;

export const problemCategories: ProblemCategory[] = [
  {
    slug: "arrays-hashing",
    name: "Arrays & hashing",
    short: "Arrays & hashing",
    technique: "Hash Map",
    intro: "Where every interview prep starts. A hash map or set turns 'search the array again' into a single lookup; race each one against the nested-loop brute force.",
    problems: [
      {
        slug: "two-sum",
        technique: "Hash Map",
        name: name(arrayHashingProblems, "two-sum"),
        summary: "Find two numbers that add up to a target in one pass, by asking a hash map whether each number's partner has already gone by.",
        complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(n)" },
        brute: "O(n²)",
        practice: lc(1, "two-sum"),
        howItWorks: [
          "For each number x, the only partner that works is target − x. Brute force searches the rest of the array for it, which is O(n) per number and O(n²) in all.",
          "Instead, keep a hash map from every value seen so far to its index. Before storing x, look up target − x: if it's there, that's the pair. A hash lookup takes the same time whether the map holds 3 values or 3 million, so the whole scan is O(n).",
          "Look up before you store, so a number never pairs with itself. The array doesn't need to be sorted; if it is, two pointers do the same job with O(1) memory (Two Sum II).",
        ],
        whenToUse: [
          "Any 'have I seen the thing I need?' question: pairs with a sum or difference, complements, matching brackets.",
          "Subarray Sum Equals K is the same trick on prefix sums.",
          "Trading memory for time is the classic hash map deal: O(n) space buys O(n) time.",
        ],
      },
      {
        slug: "contains-duplicate",
        technique: "Hash Set",
        name: name(arrayHashingProblems, "contains-duplicate"),
        summary: "Check whether any value appears twice by keeping every value seen so far in a hash set.",
        complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(n)" },
        brute: "O(n²)",
        practice: lc(217, "contains-duplicate"),
        howItWorks: [
          "Walk the array once and keep a hash set of what you've seen. If the current value is already in the set, it's a duplicate; otherwise add it. Each check and insert is O(1) on average.",
          "Brute force compares every pair, n(n − 1)/2 comparisons. Sorting first puts equal values next to each other, so one pass over neighbours finds a repeat: O(n log n) time but no extra memory if you can sort in place.",
          "Race all three on 'No duplicates', the worst case, where nobody can stop early.",
        ],
        whenToUse: [
          "Uniqueness checks, de-duplication, 'first repeated item'.",
          "Contains Duplicate II (repeats within k positions) keeps only a sliding window in the set.",
          "If memory is tight and you may reorder the data, sort and compare neighbours.",
        ],
      },
      {
        slug: "valid-anagram",
        technique: "Counting",
        name: name(arrayHashingProblems, "valid-anagram"),
        summary: "Check whether two words use exactly the same letters by counting letters up for one and down for the other.",
        complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n log n)",
        practice: lc(242, "valid-anagram"),
        howItWorks: [
          "Two words are anagrams when every letter appears the same number of times in both. Different lengths rule it out straight away.",
          "Count each letter of s up in a hash map (or an array of 26), then count each letter of t down. If a count ever drops below zero, t has a letter s doesn't, and it's not an anagram. If you get through t, every count is back to zero.",
          "Sorting both words and comparing them also works, but sorting costs O(n log n). Counting reads every letter once.",
        ],
        whenToUse: [
          "Ransom Note, Find All Anagrams in a String and Permutation in String all compare letter counts.",
          "Group Anagrams uses the counts as a hash map key.",
          "With only lowercase letters, a plain array of 26 counts is the fastest 'hash map' there is.",
        ],
      },
      {
        slug: "group-anagrams",
        technique: "Hash Map",
        name: name(arrayHashingProblems, "group-anagrams"),
        summary: "Group words that are anagrams of each other by using their letter counts as a hash map key.",
        complexity: { best: "O(n·k)", average: "O(n·k)", worst: "O(n·k)", space: "O(n·k)" },
        brute: "O(n²·k)",
        practice: lc(49, "group-anagrams"),
        howItWorks: [
          "Anagrams have identical letter counts, so turn each word into a signature like a1e1t1 for 'eat'. Every anagram produces the same signature. Use it as a hash map key, and append the word to that key's list.",
          "Each word is read once to build its signature: O(k) for a word of length k, O(n·k) in all. Sorting the letters (aet) is the other common key, at O(k log k) per word.",
          "The slow way compares each word with the first word of every group so far, recounting both each time. Race them on 'No anagrams at all', where every word has to be checked against every group.",
        ],
        whenToUse: [
          "Grouping by any property that can be turned into a key: shifted strings, isomorphic words, same set of digits.",
          "Whenever you're about to compare everything with everything, ask whether a key can do the matching for you.",
        ],
      },
      {
        slug: "product-of-array-except-self",
        technique: "Prefix & Suffix Products",
        name: name(arrayHashingProblems, "product-of-array-except-self"),
        summary: "For each position, multiply everything except that number, without division, in two passes.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n²)",
        practice: lc(238, "product-of-array-except-self"),
        howItWorks: [
          "Dividing the total product by nums[i] would be easy, but it's not allowed and breaks on zeros. Instead notice that the answer at i is (product of everything before i) × (product of everything after i).",
          "Pass one goes left to right with a running product, writing 'everything before i' into answer[i]. Pass two goes right to left with another running product and multiplies 'everything after i' in. Two passes, and no extra array besides the answer.",
          "Brute force multiplies the other n − 1 numbers for every position: n(n − 1) multiplications. At n = 4 that's a tie (12 each); race them on 8 numbers to see it pull away.",
        ],
        whenToUse: [
          "Prefix sums and products: Range Sum Query, Subarray Sum Equals K, Trapping Rain Water (max from the left and from the right).",
          "Any 'everything except me' or 'everything up to here' question.",
        ],
      },
      {
        slug: "best-time-to-buy-and-sell-stock",
        technique: "One Pass",
        name: name(arrayHashingProblems, "best-time-to-buy-and-sell-stock"),
        summary: "Find the best single buy and sell by walking the prices once and remembering the lowest price so far.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n²)",
        practice: lc(121, "best-time-to-buy-and-sell-stock"),
        howItWorks: [
          "If you sell on day i, the best day to have bought is the cheapest day before it. So walk forward keeping the lowest price seen so far, and on each day check what selling today would earn.",
          "Every day either sets a new low (a better day to buy for the future) or is a chance to sell. One pass, two variables.",
          "Brute force tries every buy day with every later sell day: n(n − 1)/2 pairs.",
        ],
        whenToUse: [
          "Best Time to Buy and Sell Stock II (many trades) is greedy: take every rise.",
          "Maximum difference with order constraints, like 'largest increase' in any time series.",
          "It's Kadane's algorithm in disguise: the daily price changes, summed over the best stretch.",
        ],
      },
      {
        slug: "maximum-subarray",
        technique: "Kadane's Algorithm",
        name: name(arrayHashingProblems, "maximum-subarray"),
        summary: "Find the contiguous subarray with the largest sum in one pass, by dropping any prefix whose sum turns negative.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n²)",
        practice: lc(53, "maximum-subarray"),
        howItWorks: [
          "Track the best sum of a subarray that ends at the current index. To extend it to the next number there are two choices: add the number to the run, or start fresh at the number. Starting fresh wins exactly when the run's sum is negative, because a negative start only drags the total down.",
          "Keep the best of those running sums as you go. That's Kadane's algorithm: one pass, two variables. It's also the simplest dynamic programming there is, where each answer builds on the one before it.",
          "Brute force adds up every subarray, n(n + 1)/2 of them. If every number is negative, the answer is the single largest one, and both get that right.",
        ],
        whenToUse: [
          "Maximum Product Subarray tracks both the largest and smallest product, since a negative times a negative flips.",
          "Maximum Sum Circular Subarray, and Best Time to Buy and Sell Stock on daily differences.",
          "Any 'best contiguous stretch' question.",
        ],
      },
      {
        slug: "longest-consecutive-sequence",
        technique: "Hash Set",
        name: name(arrayHashingProblems, "longest-consecutive-sequence"),
        summary: "Find the longest run of consecutive integers in O(n) by counting up only from numbers that start a run.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(n)" },
        brute: "O(n log n)",
        practice: lc(128, "longest-consecutive-sequence"),
        howItWorks: [
          "Put every number in a hash set. A number x starts a run only if x − 1 isn't in the set. From each start, count upward (x + 1, x + 2, …) while the set has the next number.",
          "The start check is the whole trick. Without it, you'd count the run 1, 2, 3, 4 from 1, then again from 2, from 3 and from 4: O(n²) on one long run. With it, every number is counted once as part of its run, so the total is O(n).",
          "Sorting and scanning is the easy alternative at O(n log n). Race all three on 'One long run, backwards'.",
        ],
        whenToUse: [
          "When you need sorted-order information (what comes next?) but O(n log n) is too slow: a hash set answers 'is x + 1 here?' in O(1).",
          "Only start work at the beginning of a structure: the same idea counts islands, runs and chains once each.",
        ],
      },
    ],
  },
  {
    slug: "two-pointers",
    name: "Two pointers & sliding window",
    short: "Two pointers",
    technique: "Two Pointers",
    intro: "Replace nested loops with two indexes that only move forward. Race each one against brute force to see the O(n²) → O(n) jump.",
    problems: [
      {
        slug: "two-sum-sorted",
        name: name(twoPointerProblems, "two-sum-sorted"),
        summary: "Find two numbers in a sorted array that add up to a target, with one pointer at each end.",
        complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n²)",
        practice: lc(167, "two-sum-ii-input-array-is-sorted"),
        howItWorks: [
          "Put L on the smallest value and R on the largest. If their sum is too small, the only way to grow it is to move L right, because R is already as big as it gets. If the sum is too big, move R left. Each move rules out a value for good, so the pointers meet after at most n steps.",
          "The key insight is that sorting gives every comparison a direction. Brute force checks all n(n−1)/2 pairs; the two pointers skip every pair that can't possibly work.",
        ],
        whenToUse: [
          "Pair problems on sorted data: two sum, pair with a given difference, closest pair to a target.",
          "As the inner loop of 3Sum and 4Sum: fix one value, then two-pointer the rest.",
          "If the input isn't sorted and you can't sort it, use a hash set instead (O(n) time, O(n) space).",
        ],
      },
      {
        slug: "container-with-most-water",
        name: name(twoPointerProblems, "container-with-most-water"),
        summary: "Pick two walls that hold the most water, by always moving the shorter wall inward.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n²)",
        practice: lc(11, "container-with-most-water"),
        howItWorks: [
          "Start with the widest container: the first and last walls. Its water level is set by the shorter wall. Moving the taller wall inward can never help, because the width shrinks and the level is still capped by the same short wall. So the short wall is useless from now on: drop it and move that pointer.",
          "Every step throws away one wall that provably can't be part of a better answer, which is why one pass is enough.",
        ],
        whenToUse: [
          "Maximise something that depends on two ends and the distance between them.",
          "Practising the greedy argument behind two pointers: why it's safe to discard one side.",
          "Related: Trapping Rain Water uses the same two-ends idea with running maximums.",
        ],
      },
      {
        slug: "remove-duplicates",
        name: name(twoPointerProblems, "remove-duplicates"),
        summary: "Compact a sorted array in place: a read pointer scans, a write pointer keeps the unique values.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n²)",
        practice: lc(26, "remove-duplicates-from-sorted-array"),
        howItWorks: [
          "This is the fast/slow (read/write) pattern. i reads every value once. k marks the end of the unique prefix. When nums[i] differs from the last unique value, it's new: copy it to position k and grow the prefix. Duplicates are simply skipped, never moved.",
          "The brute-force way deletes each duplicate by shifting everything after it left, which costs O(n) per duplicate. Race them on the first example to see the difference.",
        ],
        whenToUse: [
          "Filtering an array in place: remove an element, remove duplicates, keep at most two copies.",
          "Any time you'd otherwise build a new array and memory is tight.",
          "The same read/write idea compacts linked lists and strings.",
        ],
      },
      {
        slug: "move-zeroes",
        name: name(twoPointerProblems, "move-zeroes"),
        summary: "Move every zero to the end while keeping the other values in order, in one pass.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n²)",
        practice: lc(283, "move-zeroes"),
        howItWorks: [
          "k is where the next non-zero belongs. i scans the array. Every non-zero is swapped into position k, and k moves on. Zeroes are left behind and naturally collect at the end, while the non-zeroes keep their original order.",
          "The swap (instead of a plain copy) is what makes it finish in a single pass: whatever was at k is always a zero or the value itself.",
        ],
        whenToUse: [
          "Partitioning an array by a condition while keeping one side's order (a stable partition).",
          "Problems like 'move all negatives to the front' or 'sort an array by parity'.",
          "It's the same read/write pattern as removing duplicates.",
        ],
      },
      {
        slug: "max-sum-subarray-k",
        technique: "Sliding Window",
        name: name(twoPointerProblems, "max-sum-subarray-k"),
        summary: "Find the largest sum of k consecutive values by sliding a window instead of re-adding it.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(1)" },
        brute: "O(n·k)",
        howItWorks: [
          "Neighbouring windows share k − 1 values. So instead of adding up every window from scratch, add the value entering on the right and subtract the one leaving on the left: two operations per slide, whatever k is.",
          "This is the simplest sliding window: the size is fixed, so the left edge just follows the right edge k places behind.",
        ],
        whenToUse: [
          "Fixed-length windows: averages of k values, max/min sum, counting anagrams of a pattern.",
          "Moving averages over a stream of numbers.",
          "When the window size isn't fixed, use a variable window instead (see the next problems).",
        ],
      },
      {
        slug: "longest-substring-without-repeating-characters",
        technique: "Sliding Window",
        name: name(twoPointerProblems, "longest-substring-without-repeating-characters"),
        summary: "Grow a window to the right; when a character repeats, jump the left edge past its earlier copy.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(alphabet)" },
        brute: "O(n²)",
        practice: lc(3, "longest-substring-without-repeating-characters"),
        howItWorks: [
          "Keep a window s[l..r] with no repeats and remember the last index of every character. Move r one step at a time. If s[r] was last seen inside the window, the window can't contain both copies, so jump l to just after the earlier one. Then the window is valid again: check its length.",
          "Neither pointer ever moves backwards, so each character is handled once. Brute force restarts from every position and rescans.",
        ],
        whenToUse: [
          "Longest/shortest substring or subarray with a property that breaks when something repeats or exceeds a limit.",
          "'At most k distinct characters', 'longest repeating character replacement' and similar variable windows.",
          "The pattern: expand right until invalid, shrink left until valid again.",
        ],
      },
      {
        slug: "minimum-window-substring",
        technique: "Sliding Window",
        name: name(twoPointerProblems, "minimum-window-substring"),
        summary: "Find the shortest part of s containing every character of t: expand until valid, then shrink.",
        complexity: { best: "O(n + m)", average: "O(n + m)", worst: "O(n + m)", space: "O(alphabet)" },
        brute: "O(n²)",
        practice: lc(76, "minimum-window-substring"),
        howItWorks: [
          "Count what t needs and track how many characters are still missing. Move r right, ticking off needed characters. Once nothing is missing, the window is valid: record it, then move l right to shrink it for as long as it stays valid. When it breaks, go back to expanding.",
          "This expand/shrink rhythm is the general variable-size sliding window. Each pointer passes over s once, so the work is linear.",
        ],
        whenToUse: [
          "'Smallest window that contains…' problems over strings or arrays.",
          "Any time a window becomes valid by growing and stays valid while you shrink it.",
          "It's the hardest classic sliding window, so it's a good one to master for interviews.",
        ],
      },
    ],
  },
  {
    slug: "backtracking",
    name: "Recursion & backtracking",
    short: "Backtracking",
    technique: "Backtracking",
    intro: "Build a solution one choice at a time and undo the choice when it leads nowhere. Watch the recursion tree grow and get pruned.",
    problems: [
      {
        slug: "subsets",
        name: name(backtrackingProblems, "subsets"),
        summary: "Generate every subset by choosing which later numbers to add, then undoing each choice.",
        complexity: { best: "O(n·2ⁿ)", average: "O(n·2ⁿ)", worst: "O(n·2ⁿ)", space: "O(n)" },
        practice: lc(78, "subsets"),
        howItWorks: [
          "Each call holds a partial subset, the path. It records the path (every node in the tree is a valid subset), then tries adding each number after the last one used. After the recursive call returns, it pops the number off: that undo step is what makes it backtracking.",
          "Only looking at later numbers means [1, 2] and [2, 1] are never both produced. There are 2ⁿ subsets, so the tree has exactly 2ⁿ nodes.",
        ],
        whenToUse: [
          "Generate every combination or selection of items.",
          "Subsets with duplicates: sort first, then skip equal neighbours at the same level.",
          "The same template powers combination sum, letter combinations and many more.",
        ],
      },
      {
        slug: "permutations",
        name: name(backtrackingProblems, "permutations"),
        summary: "Generate every ordering by picking an unused number at each level and undoing the pick.",
        complexity: { best: "O(n·n!)", average: "O(n·n!)", worst: "O(n·n!)", space: "O(n)" },
        practice: lc(46, "permutations"),
        howItWorks: [
          "At each level, try every number that isn't in the path yet. When the path holds all n numbers, it's a complete permutation: record it. Then return, pop the last choice and try the next unused number.",
          "Unlike subsets, order matters, so every unused number is a candidate at every level. The tree has n! leaves, which is why permutations get expensive fast.",
        ],
        whenToUse: [
          "Any problem that asks for all orderings or arrangements.",
          "Permutations with duplicates: sort, and skip a number if its equal neighbour hasn't been used yet.",
          "Next permutation (in place, O(n)) is a different, non-recursive technique.",
        ],
      },
      {
        slug: "combination-sum",
        name: name(backtrackingProblems, "combination-sum"),
        summary: "Find every combination that adds up to a target, cutting off branches as soon as they overshoot.",
        complexity: { best: "O(2ᵗ) roughly", average: "exponential", worst: "exponential", space: "O(target)" },
        brute: "exponential, with more dead ends",
        practice: lc(39, "combination-sum"),
        howItWorks: [
          "Like subsets, but each candidate can be reused (recurse with i, not i + 1), and a path only counts when its sum hits the target exactly.",
          "Pruning is the important part. Because the candidates are sorted, once sum + cands[i] is too big, every later candidate is too big as well, so the loop breaks and the whole rest of that branch is never explored. Race it against the version with no pruning to see how many dead-end calls that saves.",
        ],
        whenToUse: [
          "Find all ways to reach a target from building blocks (coins, numbers, durations).",
          "Any search where a partial solution can already be proven hopeless: check it before recursing.",
          "If you only need the number of ways, or the fewest pieces, use dynamic programming instead (see Coin Change).",
        ],
      },
      {
        slug: "n-queens",
        name: name(backtrackingProblems, "n-queens"),
        summary: "Place n queens so none attack each other: one per row, backtracking whenever a row has no safe square.",
        complexity: { best: "O(n!)", average: "O(n!)", worst: "O(n!)", space: "O(n)" },
        brute: "O(nⁿ)",
        practice: lc(51, "n-queens"),
        howItWorks: [
          "Fill the board row by row. In each row, try each column and check whether an earlier queen attacks it (same column or same diagonal). If the square is safe, place a queen and move to the next row. If no column in a row is safe, return: the previous row moves its queen to the next column.",
          "Checking before placing is what makes it fast. Brute force places a queen in every row without checking and only tests full boards, which means nⁿ boards: 3,125 for n = 5 compared with 220 squares checked here.",
        ],
        whenToUse: [
          "Constraint problems: Sudoku, graph colouring, scheduling with conflicts.",
          "Anywhere you can check a constraint as soon as a choice is made, instead of at the end.",
          "For speed, track attacked columns and diagonals in sets (or bitmasks) so each check is O(1).",
        ],
      },
      {
        slug: "word-search",
        name: name(backtrackingProblems, "word-search"),
        summary: "Find a word in a letter grid by walking to neighbours, marking cells and unmarking them on the way back.",
        complexity: { best: "O(1)", average: "O(cells · 3ᴸ)", worst: "O(cells · 3ᴸ)", space: "O(L)" },
        practice: lc(79, "word-search"),
        howItWorks: [
          "Try each cell as the start. From a cell that matches the next letter, mark it as used and try its four neighbours for the letter after. If none of them works, unmark the cell, which is the backtrack, so other paths may use it.",
          "The marking stops a path from using the same cell twice; the unmarking lets different paths share it. L is the word's length, and each step has at most 3 new directions (not back where it came from).",
        ],
        whenToUse: [
          "Path search on grids where cells can't be reused: word search, unique paths with obstacles.",
          "DFS with an explicit visited set that's reset on the way back.",
          "Searching many words at once: put them in a trie (Word Search II).",
        ],
      },
      {
        slug: "sudoku-solver",
        name: name(backtrackingProblems, "sudoku-solver"),
        summary: "Fill a Sudoku by writing a digit that fits, moving on, and erasing it again when the puzzle gets stuck further down.",
        complexity: { best: "O(cells)", average: "O(9ᵉ)", worst: "O(9ᵉ)", space: "O(e)" },
        practice: lc(37, "sudoku-solver"),
        howItWorks: [
          "Go through the empty cells in order. In each one, write the smallest digit that isn't already in its row, column or 3×3 box, and move on to the next cell. When a cell has no digit left that fits, one of the earlier guesses was wrong: erase this cell, go back to the previous one and try its next digit. That's backtracking.",
          "Checking the rules before writing (instead of filling the whole grid and checking at the end) cuts off a wrong guess as soon as it causes a clash. Even so, a bad early guess can take thousands of digits to undo: e is the number of empty cells, and the worst case tries every digit in every one.",
          "Race it against 'most constrained cell first'. Instead of going in order, it always fills the cell with the fewest candidates. Cells with only one option get filled at once, and a cell with none is spotted straight away. On the LeetCode example it writes 51 digits where the plain version writes 4,208.",
        ],
        whenToUse: [
          "Constraint puzzles where every choice must satisfy rules: Sudoku, N-Queens, crosswords, graph colouring, scheduling.",
          "Pick the most constrained variable first: it's the cheapest big speed-up in any backtracking search.",
          "Valid Sudoku (LeetCode 36) is just the clash check, run on every filled cell.",
        ],
      },
    ],
  },
  {
    slug: "dynamic-programming",
    name: "Dynamic programming",
    short: "Dynamic programming",
    technique: "Dynamic Programming",
    intro: "Solve each subproblem once and store the answer in a table. Race the table against plain recursion to see the repeated work disappear.",
    problems: [
      {
        slug: "climbing-stairs",
        name: name(dpProblems, "climbing-stairs"),
        summary: "Count the ways to climb n stairs taking 1 or 2 steps at a time: the gentlest intro to DP.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(n), or O(1) keeping two values" },
        brute: "O(2ⁿ)",
        practice: lc(70, "climbing-stairs"),
        howItWorks: [
          "To stand on step i, your last move came either from step i − 1 or from step i − 2. So ways(i) = ways(i − 1) + ways(i − 2), the Fibonacci recurrence. Written as plain recursion it recomputes the same steps again and again: the tree doubles at every level.",
          "Memoisation stores each answer the first time, so repeats return instantly (the blue nodes). The table version goes one step further and fills the answers bottom-up in a loop with no recursion at all. Race all three: the same answer in 465, 23 or 13 operations for n = 12.",
        ],
        whenToUse: [
          "Whenever a recursive solution keeps solving the same subproblems.",
          "Counting paths or ways: stairs, grid paths, decode ways.",
          "Spot the pattern: write the recursion first, then add a memo, then turn it into a table.",
        ],
      },
      {
        slug: "coin-change",
        name: name(dpProblems, "coin-change"),
        summary: "Find the fewest coins that make an amount, building up from every smaller amount.",
        complexity: { best: "O(amount · coins)", average: "O(amount · coins)", worst: "O(amount · coins)", space: "O(amount)" },
        brute: "exponential",
        practice: lc(322, "coin-change"),
        howItWorks: [
          "dp[a] is the fewest coins that make amount a. Whatever the best answer for a is, it ends with some coin c, and the rest must be the best answer for a − c. So try every coin as the last one: dp[a] = min(dp[a − c] + 1). dp[0] = 0, and amounts that can't be made stay ∞.",
          "A greedy 'take the biggest coin' approach fails for coins like [1, 3, 4] and amount 6 (greedy gives 4 + 1 + 1, the best is 3 + 3). Try that example. DP checks every option, but only once per amount.",
        ],
        whenToUse: [
          "Fewest or most pieces to reach a total: coins, perfect squares, minimum jumps.",
          "Counting the number of ways is a close cousin (Coin Change II): add instead of taking the minimum.",
          "If you need the actual combinations rather than a count, that's backtracking (see Combination Sum).",
        ],
      },
      {
        slug: "longest-common-subsequence",
        name: name(dpProblems, "longest-common-subsequence"),
        summary: "Find the longest sequence of letters that appears, in order, in both words, using a 2-D table.",
        complexity: { best: "O(m·n)", average: "O(m·n)", worst: "O(m·n)", space: "O(m·n)" },
        brute: "O(2^(m+n))",
        practice: lc(1143, "longest-common-subsequence"),
        howItWorks: [
          "dp[i][j] is the LCS length of the first i letters of a and the first j letters of b. If those last letters match, they can end the common subsequence: take the diagonal and add 1. If not, one of the two letters isn't part of it: take the better of dropping one from a (above) or from b (left).",
          "The table only holds lengths. To read the actual subsequence, walk back from the bottom-right corner: a diagonal step on a match is a letter of the answer.",
        ],
        whenToUse: [
          "Comparing sequences: diff tools, DNA alignment, version control.",
          "Related problems: longest common substring, shortest common supersequence, minimum deletions to make strings equal.",
          "Any two-string problem where the answer for prefixes builds the answer for the whole.",
        ],
      },
      {
        slug: "edit-distance",
        name: name(dpProblems, "edit-distance"),
        summary: "Count the fewest inserts, deletes and replacements that turn one word into another.",
        complexity: { best: "O(m·n)", average: "O(m·n)", worst: "O(m·n)", space: "O(m·n)" },
        brute: "O(3^(m+n))",
        practice: lc(72, "edit-distance"),
        howItWorks: [
          "dp[i][j] is the cost of turning the first i letters of a into the first j letters of b. The edges are easy: turning i letters into nothing takes i deletes. If the last letters match, no edit is needed: copy the diagonal. Otherwise pay 1 for the cheapest of replace (diagonal), delete (above) or insert (left).",
          "Walking back along the cheapest path reads off the actual edits, which the visualizer lists at the end.",
        ],
        whenToUse: [
          "Spell checkers and 'did you mean…' suggestions.",
          "Fuzzy matching, DNA comparison, diffing.",
          "It's the same table shape as LCS, with a different rule per cell.",
        ],
      },
      {
        slug: "knapsack",
        name: name(dpProblems, "knapsack"),
        summary: "Pick items with the most total value that fit in a bag, deciding take-or-skip for each.",
        complexity: { best: "O(n·W)", average: "O(n·W)", worst: "O(n·W)", space: "O(n·W), or O(W) with one row" },
        brute: "O(2ⁿ)",
        howItWorks: [
          "dp[i][w] is the best value using the first i items with capacity w. Item i is either skipped (the value from the row above) or taken, if it fits (the row above at w − weight, plus its value). Keep the larger.",
          "Plain recursion tries every take/skip combination, 2ⁿ of them. With just a few items that's cheap, and it can even win the race. Try the 8-item example to see the exponential cost catch up. The table's cost grows with n × W instead.",
        ],
        whenToUse: [
          "Budget problems: choose projects, ads or features under a cost limit.",
          "Partition equal subset sum and target sum are knapsack in disguise.",
          "If items can be taken many times, it's the unbounded knapsack (same table, read from the same row).",
        ],
      },
    ],
  },
  {
    slug: "grid-graphs",
    name: "Grids as graphs: BFS & DFS",
    short: "Grid graphs",
    technique: "BFS and DFS",
    intro: "Every cell is a node joined to its four neighbours. Flood fill with DFS, spread in waves with multi-source BFS, and race them against the slower ways to do it.",
    problems: [
      {
        slug: "number-of-islands",
        technique: "DFS Flood Fill",
        name: name(gridGraphProblems, "number-of-islands"),
        summary: "Count the islands in a grid of land and water by flooding each new island the moment you find it.",
        complexity: { best: "O(rows·cols)", average: "O(rows·cols)", worst: "O(rows·cols)", space: "O(rows·cols)" },
        practice: lc(200, "number-of-islands"),
        howItWorks: [
          "Scan the grid cell by cell. Most cells are boring: water, or land that already belongs to an island we've counted. The interesting moment is finding land that isn't claimed yet. That's a new island, so add one to the count and immediately flood it: claim that cell, then every land cell connected to it, until the whole island is claimed.",
          "Flooding is a graph search where each cell's neighbours are the four cells around it. DFS (a stack) dives along the island; BFS (a queue) spreads out in rings. Race them: the work is identical, only the order changes. Each cell is claimed once, so the whole thing is linear in the size of the grid.",
        ],
        whenToUse: [
          "Counting or measuring connected regions: islands, max area of an island, number of enclaves.",
          "Flood Fill (LeetCode 733) is the same flood without the counting.",
          "Surrounded Regions: flood from the border first, then everything not reached is enclosed.",
        ],
      },
      {
        slug: "rotting-oranges",
        technique: "Multi-source BFS",
        name: name(gridGraphProblems, "rotting-oranges"),
        summary: "Find how many minutes it takes for rot to spread to every orange: a BFS that starts from all rotten oranges at once.",
        complexity: { best: "O(rows·cols)", average: "O(rows·cols)", worst: "O(rows·cols)", space: "O(rows·cols)" },
        brute: "O((rows·cols)²)",
        practice: lc(994, "rotting-oranges"),
        howItWorks: [
          "Put every rotten orange in the queue before starting. Then run BFS one layer at a time: everything in the queue now rots its fresh neighbours, which form the next layer. Each layer is exactly one minute, so the number of layers is the answer.",
          "If fresh oranges are left when the queue runs dry, no rotten orange can ever reach them: return −1.",
          "The slow way simulates minute by minute, rescanning the entire grid each time to find oranges that should rot next. Race it on the long snake to see how much rescanning that costs.",
        ],
        whenToUse: [
          "Anything that spreads from several starting points at the same speed: fire, infection, signals, flooding.",
          "Distance to the nearest source for every cell, like 01 Matrix, Walls and Gates or As Far from Land as Possible.",
          "Whenever 'how many rounds until…' is asked on a grid or graph.",
        ],
      },
      {
        slug: "01-matrix",
        technique: "Multi-source BFS",
        name: name(gridGraphProblems, "01-matrix"),
        summary: "For every cell, find the distance to the nearest 0, with one BFS that starts from all the zeros together.",
        complexity: { best: "O(rows·cols)", average: "O(rows·cols)", worst: "O(rows·cols)", space: "O(rows·cols)" },
        brute: "O((rows·cols)²)",
        practice: lc(542, "01-matrix"),
        howItWorks: [
          "Flip the question around. Instead of asking every 1 'where is my nearest 0?', let every 0 ask 'who is near me?'. Put all zeros in the queue at distance 0 and run BFS. The first time the search reaches a cell, it came from the nearest zero, because BFS reaches everything at distance d before anything at d + 1.",
          "The slow way runs a separate BFS from each 1 until it bumps into a zero. Searches overlap and redo each other's work: race them on 'one zero in a corner'.",
        ],
        whenToUse: [
          "Nearest-something distances for every cell: Walls and Gates, Map of Highest Peak, As Far from Land as Possible.",
          "Any time you'd run BFS from many starts: try one BFS seeded with all of them.",
          "With weighted moves, use multi-source Dijkstra the same way.",
        ],
      },
      {
        slug: "pacific-atlantic-water-flow",
        technique: "Reverse BFS",
        name: name(gridGraphProblems, "pacific-atlantic-water-flow"),
        summary: "Find the cells whose rain can flow to both oceans, by climbing uphill from each coast instead of pouring water on every cell.",
        complexity: { best: "O(rows·cols)", average: "O(rows·cols)", worst: "O(rows·cols)", space: "O(rows·cols)" },
        brute: "O((rows·cols)²)",
        practice: lc(417, "pacific-atlantic-water-flow"),
        howItWorks: [
          "Water flows from a cell to a neighbour that's the same height or lower. The Pacific touches the top and left edges, the Atlantic the bottom and right. The obvious approach pours water on every cell and follows it downhill, repeating a lot of work.",
          "Reverse the flow. Start at the ocean edges and climb: a neighbour at least as high as the current cell can drain into it, so it reaches this ocean too. One BFS per ocean marks every cell that drains there. The answer is the cells marked by both searches.",
        ],
        whenToUse: [
          "When many starting points share a few destinations, search backwards from the destinations.",
          "Surrounded Regions and Number of Enclaves use the same 'start from the border' idea.",
          "Any reachability question where the edges can be reversed.",
        ],
      },
    ],
  },
  {
    slug: "graphs",
    name: "Graphs: topological sort, shortest paths & union-find",
    short: "Graphs",
    technique: "Graph Algorithms",
    intro: "Nodes and edges, drawn out. Order courses with Kahn's algorithm, route a signal with Dijkstra, weigh the lightest cycle by hiding one edge at a time, grow a minimum spanning tree with Prim's or Kruskal's, climb a word ladder with BFS and merge components with union-find.",
    problems: [
      {
        slug: "course-schedule",
        technique: "Topological Sort",
        name: name(graphProblems, "course-schedule"),
        summary: "Decide whether every course can be taken, given which courses must come first: topological sort with Kahn's algorithm.",
        complexity: { best: "O(V + E)", average: "O(V + E)", worst: "O(V + E)", space: "O(V + E)" },
        brute: "O(V·(V + E))",
        practice: lc(207, "course-schedule"),
        howItWorks: [
          "Draw an arrow from each course to the courses that need it. A course is ready when nothing points into it: its indegree is 0. Kahn's algorithm queues every ready course, takes them one at a time, and removes their outgoing arrows. Any course whose indegree drops to 0 becomes ready in turn.",
          "If the queue empties before every course is taken, the rest are waiting on each other in a cycle, and no order works. The order in which courses were taken is a valid schedule (Course Schedule II asks for exactly that).",
          "Race it against the DFS version, which spots a cycle when it reaches a course that's still being explored, and against the naive rescan, which loops over every course again and again looking for one that's ready.",
        ],
        whenToUse: [
          "Ordering with dependencies: build systems, package installs, spreadsheet recalculation, task scheduling.",
          "Alien Dictionary: build edges from adjacent words, then topologically sort the letters.",
          "Minimum Height Trees uses the same idea in reverse: peel off leaves layer by layer.",
        ],
      },
      {
        slug: "network-delay-time",
        technique: "Dijkstra's Algorithm",
        name: name(graphProblems, "network-delay-time"),
        summary: "Find how long a signal takes to reach every node of a weighted network: Dijkstra from the source, then take the slowest arrival.",
        complexity: { best: "O(E log V)", average: "O(E log V)", worst: "O(E log V)", space: "O(V + E)" },
        brute: "O(V·E)",
        practice: lc(743, "network-delay-time"),
        howItWorks: [
          "Each node's arrival time is the shortest path from the source. Dijkstra keeps a priority queue of (time, node) and always settles the earliest one. Once a node comes out of the queue its time is final, because every other route would start from a node that's already later. Then it relaxes the node's outgoing edges.",
          "The answer is the largest arrival time, or −1 if some node never gets a time.",
          "Bellman-Ford solves the same problem by relaxing every edge, round after round, until nothing changes. It also handles negative weights, but it can need V − 1 rounds. Race the two on 'edges in the worst order'.",
        ],
        whenToUse: [
          "Shortest paths from one source with non-negative weights: latency, travel time, cost.",
          "Path With Minimum Effort, Cheapest Flights (with a stop limit, Bellman-Ford fits better) and Swim in Rising Water are Dijkstra variants.",
          "The same algorithm on a grid is in the pathfinding visualizer, next to A*.",
        ],
      },
      {
        slug: "minimum-weight-cycle",
        technique: "Dijkstra's Algorithm",
        name: name(graphProblems, "minimum-weight-cycle"),
        summary: "Find the lightest cycle in an undirected weighted graph by hiding each edge and running Dijkstra between its ends.",
        complexity: { best: "O(E·(V + E) log V)", average: "O(E·(V + E) log V)", worst: "O(E·(V + E) log V)", space: "O(V)" },
        brute: "exponential",
        practice: { label: "GeeksforGeeks", href: "https://www.geeksforgeeks.org/problems/minimum-weight-cycle/1" },
        howItWorks: [
          "A cycle is an edge plus some other path between that edge's two ends. Hide the edge and the cheapest remaining path, plus the edge's own weight, is the lightest cycle through it. The minimum over every edge is the answer.",
          "Weights here are never negative, so Dijkstra finds that path. It grows distances from one end and stops when the other end leaves the priority queue, because that distance is final. Putting the hidden edge back closes the cycle.",
          "Race it against a search that walks every simple path between the same two ends. Both score the same kind of candidate. Dijkstra drops a route once a cheaper one has settled the node; the other search keeps walking. On a sparse graph the two stay close. Add more edges and the path search pulls away.",
        ],
        whenToUse: [
          "The lightest loop in a road or network map, when every cost is zero or positive.",
          "The same hide-an-edge step proves an edge is a bridge: if Dijkstra cannot reconnect its ends, no cycle uses it.",
          "Negative edge weights need Bellman-Ford from each vertex, or Floyd-Warshall. A settled Dijkstra distance is final only when every weight is zero or positive.",
        ],
      },
      {
        slug: "prims",
        technique: "Minimum Spanning Tree",
        name: name(graphProblems, "prims"),
        summary: "Connect every node of a weighted graph with no cycle and the smallest total edge weight, by growing one tree and always adding its cheapest outgoing edge.",
        complexity: { best: "O(V log V)", average: "O((V + E) log V)", worst: "O((V + E) log V)", space: "O(V + E)" },
        practice: { label: "GeeksforGeeks", href: "https://www.geeksforgeeks.org/problems/minimum-spanning-tree/1" },
        howItWorks: [
          "Start with node 0 in the tree and a total of 0. A priority queue holds edges that leave the tree, as (weight, node). Each step takes the cheapest one. If that node is already in the tree, a cheaper edge reached it earlier and this entry is thrown away. Otherwise the edge joins the tree and its weight is added to the total.",
          "The queue can hold the same node more than once, which is the lazy version of Prim's: you don't bother updating an old entry, you skip it when it comes out. A binary heap makes each pop logarithmic. Sorting the list, which is what the steps here do, finds the same minimum and is easier to follow.",
          "Race it against Kruskal's on the same graph. Kruskal's sorts every edge once and adds the next cheapest unless its two ends are already connected, which union-find answers. Prim's grows one piece outward; Kruskal's merges many pieces. Both totals match. On a grid with random weights, the same two algorithms carve mazes.",
        ],
        whenToUse: [
          "Connecting everything as cheaply as possible: cable, roads, circuits, clustering.",
          "Min Cost to Connect All Points and Connecting Cities With Minimum Cost are this problem on a complete graph of points.",
          "When the edges arrive already sorted, or you want to see union-find do the work, use Kruskal's, on the next page. The maze generators show both algorithms carving a grid.",
        ],
      },
      {
        slug: "kruskals",
        technique: "Minimum Spanning Tree",
        name: name(graphProblems, "kruskals"),
        summary: "Connect every node of a weighted graph with no cycle and the smallest total edge weight, by sorting the edges and adding each one that joins two separate pieces.",
        complexity: { best: "O(V log V)", average: "O(E log E)", worst: "O(E log E)", space: "O(V)" },
        howItWorks: [
          "Sort every edge by weight. Each node starts as its own component. Walk the edges cheapest first. If the two ends are already in the same component, the edge would close a cycle, so leave it out. Otherwise add its weight to the total and merge the two components.",
          "Union-find answers 'same component?'. Here each node points at a parent and find walks up to the root. Path compression and union by size, on the Number of Connected Components page, make that walk shorter. They don't change which edges get picked.",
          "Race it against Prim's on the same graph. Prim's grows one tree outward from node 0 and may queue a node twice. Kruskal's looks at each edge once, so a cheap edge can join two pieces that neither touch the start yet. On the five-node example, 3-4 is added before those nodes have a path to 0. Both totals match.",
        ],
        whenToUse: [
          "Connecting everything as cheaply as possible: cable, roads, circuits, clustering. The same problems as Prim's, when you already have an edge list to sort.",
          "Min Cost to Connect All Points and Connecting Cities With Minimum Cost. Build the edges, sort them, and run this.",
          "Any time the hard part is 'are these two already connected?'. The maze generator is this algorithm with the edge order shuffled.",
        ],
      },
      {
        slug: "word-ladder",
        technique: "BFS",
        name: name(graphProblems, "word-ladder"),
        summary: "Find the shortest chain of words from one word to another, changing one letter at a time: BFS on a graph of words.",
        complexity: { best: "O(N·L)", average: "O(N²·L)", worst: "O(N²·L)", space: "O(N)" },
        brute: "exponential",
        practice: lc(127, "word-ladder"),
        howItWorks: [
          "Every word is a node, and two words are joined when they differ in exactly one letter. The question is now the shortest path from begin to end, and every step costs the same, so it's a BFS. The level at which BFS first reaches the end word is the ladder's length.",
          "This version compares each word with the whole list (N words of length L each). With a big dictionary, generate the neighbours instead: try all 26 letters in each position and look them up in a set.",
          "Race it against a DFS that tries every chain and keeps the shortest: even on these short lists it has to explore chain after chain, because it can't know a chain is too long until it's finished.",
          "Bidirectional BFS searches from both ends and stops when they meet. With a real dictionary, where each word has many neighbours, two searches of depth d/2 visit far fewer words than one of depth d. On lists this short it barely changes the count, so race it to see where the two searches meet rather than for speed.",
        ],
        whenToUse: [
          "Shortest transformation sequences: Open the Lock, Minimum Genetic Mutation.",
          "Any implicit graph, where neighbours are generated by a rule rather than stored.",
          "Word Ladder II (all shortest ladders) adds parent tracking to the same BFS.",
        ],
      },
      {
        slug: "number-of-connected-components",
        technique: "Union-Find",
        name: name(graphProblems, "number-of-connected-components"),
        summary: "Count the connected pieces of a graph by merging nodes into groups with union-find (disjoint set union).",
        complexity: { best: "O(E·α(V))", average: "O(E·α(V))", worst: "O(E·α(V))", space: "O(V)" },
        brute: "O(E·V)",
        practice: lc(323, "number-of-connected-components-in-an-undirected-graph"),
        howItWorks: [
          "Union-find stores each group as a tree, where every node points to a parent and the root names the group. find(x) follows parent pointers up to the root. For each edge, find both ends: if the roots match, the nodes are already connected. Otherwise hang one tree under the other, and the number of components drops by one.",
          "Two tricks keep the trees flat. Union by size always hangs the smaller tree under the bigger one. Path compression makes every node that find walked past point straight at the root. Together they make each operation almost O(1) (α is the inverse Ackermann function, below 5 for any real input).",
          "Without them, trees can turn into long chains. Race the two on the star around node 0: the naive version walks a longer chain on every edge.",
        ],
        whenToUse: [
          "Graph Valid Tree: n − 1 edges and no edge joining two nodes that are already connected.",
          "Accounts Merge, Redundant Connection, Number of Provinces. Kruskal's minimum spanning tree is this same union-find after the edges are sorted by weight.",
          "When edges arrive one at a time and you keep asking 'are these two connected?'.",
        ],
      },
    ],
  },
  {
    slug: "trees",
    name: "Trees, BSTs & tries",
    short: "Trees",
    technique: "Tree Algorithms",
    intro: "Binary trees drawn as trees. Walk them level by level, use the BST order to skip whole subtrees, and store words letter by letter in a trie.",
    problems: [
      {
        slug: "binary-tree-level-order-traversal",
        technique: "BFS",
        name: name(treeProblems, "binary-tree-level-order-traversal"),
        summary: "List a binary tree's values level by level, using a queue that always holds exactly one level at a time.",
        complexity: { best: "O(n)", average: "O(n)", worst: "O(n)", space: "O(n)" },
        brute: "O(n·h)",
        practice: lc(102, "binary-tree-level-order-traversal"),
        howItWorks: [
          "Put the root in a queue. At the start of each round, the queue holds exactly the nodes of one level, so note its size, take that many nodes off the front, and push their children onto the back. Those children are the next level.",
          "A queue hands nodes back in the order they arrived, which is what makes the tree come out level by level. Every node goes in and out of the queue once, so the whole thing is O(n).",
          "Race it against collecting each level with a fresh walk from the root. Level d needs a walk through every level above it, so on a long chain the upper nodes are visited again and again: O(n·h).",
        ],
        whenToUse: [
          "Anything 'per level': Binary Tree Right Side View (the last node of each level), Zigzag Level Order, Average of Levels.",
          "Minimum Depth of a Binary Tree: the first leaf BFS reaches is the shallowest one.",
          "The same queue trick is BFS on any graph, as in the pathfinding visualizer.",
        ],
      },
      {
        slug: "validate-binary-search-tree",
        technique: "DFS with bounds",
        name: name(treeProblems, "validate-binary-search-tree"),
        summary: "Check that a binary tree is a valid BST by passing each node the range its value must fall in.",
        complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(h)" },
        brute: "O(n²)",
        practice: lc(98, "validate-binary-search-tree"),
        howItWorks: [
          "In a BST every value in a node's left subtree is smaller than it, and every value in its right subtree is bigger. Checking each node against its own children isn't enough: try '[5, 4, 6, null, null, 3, 7]', where 3 is bigger than nothing it touches but sits on the right of 5.",
          "Instead, pass each node a range. The root can be anything. Going left, the upper bound becomes the parent's value; going right, the lower bound does. Each node is checked once, against bounds that sum up everything above it.",
          "The brute force compares every node with every node below it. Race the two on the full tree of 15: deep nodes get compared again with each of their ancestors.",
        ],
        whenToUse: [
          "Any BST question: the range trick also finds the bad nodes in Recover Binary Search Tree.",
          "An in-order walk of a BST is sorted, which gives a second way to validate: check that each value beats the one before it.",
          "Passing constraints down a recursion, rather than results up, is a pattern worth remembering.",
        ],
      },
      {
        slug: "lowest-common-ancestor-of-a-binary-search-tree",
        technique: "BST Search",
        name: name(treeProblems, "lowest-common-ancestor-of-a-binary-search-tree"),
        summary: "Find the deepest node that has both p and q below it, by following the BST order down from the root.",
        complexity: { best: "O(1)", average: "O(log n)", worst: "O(h)", space: "O(1)" },
        brute: "O(n)",
        practice: lc(235, "lowest-common-ancestor-of-a-binary-search-tree"),
        howItWorks: [
          "Start at the root. If p and q are both smaller, both are in the left subtree, so the answer is too: go left. If both are bigger, go right. Otherwise they're on different sides (or one of them is this node), so this is where their paths split: it's the answer.",
          "That's a single walk down one path: O(h), the height of the tree, with no recursion and no extra memory.",
          "Without the BST order (LeetCode 236, any binary tree), you have to search both subtrees of every node: the node where p turns up on one side and q on the other is the answer. Race the two to see how much the order saves.",
        ],
        whenToUse: [
          "Any BST question where the values tell you which way to go: search, insert, floor and ceiling, range queries.",
          "For a general binary tree, use the recursive version shown as the rival (LeetCode 236).",
          "With many LCA queries on a big tree, binary lifting answers each in O(log n).",
        ],
      },
      {
        slug: "kth-smallest-element-in-a-bst",
        technique: "In-order Traversal",
        name: name(treeProblems, "kth-smallest-element-in-a-bst"),
        summary: "Walk a BST in order with a stack, which visits values from smallest up, and stop at the kth one.",
        complexity: { best: "O(h + k)", average: "O(h + k)", worst: "O(n)", space: "O(h)" },
        brute: "O(n)",
        practice: lc(230, "kth-smallest-element-in-a-bst"),
        howItWorks: [
          "An in-order walk (left subtree, node, right subtree) of a BST visits the values in sorted order. Done with an explicit stack: dive left pushing every node, pop one (that's the next smallest), then do the same from its right child.",
          "Count the pops and stop at k. Only the nodes on the way down to the kth smallest are ever touched: about h + k of them.",
          "The simple version collects all n values into a list first and then indexes it. Race them with a small k to see the difference; with k near n they do the same work.",
        ],
        whenToUse: [
          "Anything 'in sorted order' on a BST: kth smallest, BST Iterator, Two Sum IV, converting a BST to a sorted list.",
          "The iterative in-order walk is worth knowing by heart: it's also how you pause and resume a traversal.",
          "If the tree changes often and k queries are frequent, store subtree sizes in each node to answer in O(h).",
        ],
      },
      {
        slug: "delete-node-in-a-bst",
        technique: "BST Operations",
        name: name(treeProblems, "delete-node-in-a-bst"),
        summary: "Delete a key from a BST in three cases: a leaf, a node with one child, or a node with two, replaced by its successor.",
        complexity: { best: "O(1)", average: "O(log n)", worst: "O(h)", space: "O(1)" },
        brute: "O(n log n)",
        practice: lc(450, "delete-node-in-a-bst"),
        howItWorks: [
          "First find the node, going left or right by comparing with the key, the same walk as insert and search. Then there are three cases.",
          "A leaf just gets cut off. A node with one child is replaced by that child: the whole subtree was already on the correct side of the parent, so the order still holds.",
          "A node with two children can't simply disappear. Replace its value with its successor, the smallest value in its right subtree (one step right, then all the way left). That value is bigger than everything on the left and smaller than everything else on the right, so the order holds. Then delete the successor's old node, which has no left child, so it's one of the easy cases.",
        ],
        whenToUse: [
          "Implementing any ordered set or map, and the 'BST operations' interview questions: insert, search, delete.",
          "Using the predecessor (the largest value on the left) works just as well as the successor.",
          "Real libraries use self-balancing trees (red-black, AVL) so h stays O(log n); the delete cases are the same with rebalancing added.",
        ],
      },
      {
        slug: "implement-trie-prefix-tree",
        technique: "Trie",
        name: name(treeProblems, "implement-trie-prefix-tree"),
        summary: "Store words letter by letter in a tree, so that looking up a word or prefix costs only its own length.",
        complexity: { best: "O(L)", average: "O(L)", worst: "O(L)", space: "O(total letters)" },
        brute: "O(n·L) per query",
        practice: lc(208, "implement-trie-prefix-tree"),
        howItWorks: [
          "A trie is a tree where each edge is a letter. A word is a path from the root, and words that share a beginning share the same nodes: 'car', 'card' and 'care' all walk through c → a → r. A flag on a node marks where a whole word ends.",
          "Search follows the letters from the root. If a letter is missing, nothing starts with that prefix. If the path exists, startsWith is true, and search is true only if the last node has the end flag ('app' is a prefix of 'apple' but not a word until it's inserted).",
          "Race it against a plain list of words. The list is cheaper to build, and with a single query it wins. Every query has to walk the list, though, while a trie query costs only the query's own length, so the trie pulls ahead as queries pile up.",
        ],
        whenToUse: [
          "Autocomplete, spell checking, and anything that asks 'which words start with…'.",
          "Word Search II: put all the words in a trie and search the board once, instead of once per word.",
          "Design Add and Search Words: the same trie, where '.' tries every child.",
        ],
      },
    ],
  },
  {
    slug: "heaps",
    name: "Heaps & priority queues",
    short: "Heaps",
    technique: "Heap",
    intro: "A heap keeps the smallest (or largest) item on top for O(log n) a push or pop. Watch values sift up and down, and race heaps against sorting and scanning.",
    problems: [
      {
        slug: "kth-largest-element-in-an-array",
        technique: "Min-heap of size k",
        name: name(heapProblems, "kth-largest-element-in-an-array"),
        summary: "Find the kth largest number by keeping only the k largest seen so far in a min-heap.",
        complexity: { best: "O(n)", average: "O(n log k)", worst: "O(n log k)", space: "O(k)" },
        brute: "O(n log n)",
        practice: lc(215, "kth-largest-element-in-an-array"),
        howItWorks: [
          "Keep a min-heap of at most k numbers: the k largest seen so far. Its top is the smallest of them, the one any newcomer has to beat. A bigger number replaces the top and sifts down to its place; anything else is skipped with one comparison.",
          "After the last number, the top of the heap is the kth largest. Each number costs at most O(log k), and the heap never grows past k.",
          "The obvious answer is to sort everything and index from the end, O(n log n). Race them on 16 numbers with k = 3. Quickselect, the partition step of quick sort, is O(n) on average and also worth knowing.",
        ],
        whenToUse: [
          "'Top k', 'k largest', 'k closest': K Closest Points to Origin, Kth Largest Element in a Stream.",
          "Streams, where the data doesn't fit in memory or never ends: the heap only needs k slots.",
          "Use a max-heap of size k for the k smallest.",
        ],
      },
      {
        slug: "top-k-frequent-elements",
        technique: "Heap or Bucket Sort",
        name: name(heapProblems, "top-k-frequent-elements"),
        summary: "Find the k values that appear most often: count them, then keep the k most frequent in a small min-heap.",
        complexity: { best: "O(n)", average: "O(n log k)", worst: "O(n log k)", space: "O(n)" },
        brute: "O(n log n)",
        practice: lc(347, "top-k-frequent-elements"),
        howItWorks: [
          "Count every value in one pass with a hash map. Now it's the previous problem on (value, count) pairs: push each into a min-heap ordered by count, and pop whenever it holds more than k. What's left is the k most frequent.",
          "Sorting all the counts also works, at O(u log u) for u different values. Bucket sort is O(n): a value can appear at most n times, so drop each value in bucket[count] and read the buckets from the top down until you have k.",
          "Race all three. The heap and buckets beat sorting; the buckets do best when there are many values, while the heap needs only O(k) extra space.",
        ],
        whenToUse: [
          "Top K Frequent Words, Sort Characters by Frequency, Task Scheduler (always run the most frequent task next).",
          "Any 'most common' question on a stream: keep the counts and a size-k heap.",
          "Bucket sort whenever the keys are small integers with a known maximum.",
        ],
      },
      {
        slug: "merge-k-sorted-lists",
        technique: "Min-heap",
        name: name(heapProblems, "merge-k-sorted-lists"),
        summary: "Merge k sorted lists into one by repeatedly taking the smallest head, with the heads kept in a min-heap.",
        complexity: { best: "O(N log k)", average: "O(N log k)", worst: "O(N log k)", space: "O(k)" },
        brute: "O(N·k)",
        practice: lc(23, "merge-k-sorted-lists"),
        howItWorks: [
          "The next value of the merged list is always the smallest of the k heads. Keep the heads in a min-heap: take the top, append it, and put the next node of the same list in its place. One heap slot per list, so each value costs O(log k).",
          "Scanning all k heads every time also works, at O(k) per value instead of O(log k). For three lists that's no worse, and the race shows it: on the LeetCode example, scanning does less work. The heap pays off as k grows, and when lists come in separate ranges the next head often stays on top with almost no work.",
          "Merging the lists in pairs, like merge sort, is the other O(N log k) solution and needs no heap at all.",
        ],
        whenToUse: [
          "Merging sorted files or streams (external sorting), combining sorted results from many servers.",
          "Smallest Range Covering Elements from K Lists and Kth Smallest Element in a Sorted Matrix use the same heap of heads.",
          "Find K Pairs with Smallest Sums: a heap of candidate pairs, expanded one step at a time.",
        ],
      },
      {
        slug: "find-median-from-data-stream",
        technique: "Two Heaps",
        name: name(heapProblems, "find-median-from-data-stream"),
        summary: "Keep the running median of a stream with two heaps: a max-heap of the smaller half and a min-heap of the larger half.",
        complexity: { best: "O(log n)", average: "O(log n)", worst: "O(log n)", space: "O(n)" },
        brute: "O(n) per number",
        practice: lc(295, "find-median-from-data-stream"),
        howItWorks: [
          "Split the numbers into two halves. The smaller half goes in a max-heap, so its biggest value is on top; the larger half goes in a min-heap, so its smallest is on top. The median sits right between those two tops.",
          "Each new number goes into whichever half it belongs to, compared with the top of the low heap. If one heap gets two bigger than the other, move its top across. Then the median is the top of the bigger heap, or the average of both tops when they're the same size. Every number costs O(log n).",
          "A sorted list finds the place with binary search, but has to shift everything after it to make room: O(n) per number. Race them on the falling stream, where every number lands at the front. On a rising stream nothing needs shifting, and the list wins.",
        ],
        whenToUse: [
          "Running medians and percentiles: Sliding Window Median, IPO, scheduling with two priorities.",
          "Any time you need the middle of a changing set without sorting it again.",
          "Two heaps generalise to any percentile: keep the sizes in that ratio instead of 50/50.",
        ],
      },
    ],
  },
];

export function getProblemCategory(slug: string) {
  return problemCategories.find((c) => c.slug === slug);
}
