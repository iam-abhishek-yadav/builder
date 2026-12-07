import type { AlgorithmInfo } from "../types";
import { backtrackingProblems } from "./backtracking";
import { dpProblems } from "./dp";
import { graphProblems } from "./graphs";
import { gridGraphProblems } from "./grid-graphs";
import { twoPointerProblems } from "./two-pointers";

export type ProblemInfo = AlgorithmInfo & {
  /** Brute-force complexity, shown next to the solution's. */
  brute?: string;
  practice?: { label: string; href: string };
  /** The technique, in title case, when it differs from the category's (e.g. Sliding Window). */
  technique?: string;
};

export type ProblemCategory = {
  slug: "two-pointers" | "backtracking" | "dynamic-programming" | "grid-graphs" | "graphs";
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
    intro: "Nodes and edges, drawn out. Order courses with Kahn's algorithm, route a signal with Dijkstra, climb a word ladder with BFS and merge components with union-find.",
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
          "Accounts Merge, Redundant Connection, Number of Provinces, Kruskal's minimum spanning tree.",
          "When edges arrive one at a time and you keep asking 'are these two connected?'.",
        ],
      },
    ],
  },
];

export function getProblemCategory(slug: string) {
  return problemCategories.find((c) => c.slug === slug);
}
