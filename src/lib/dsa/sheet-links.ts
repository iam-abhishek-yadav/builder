/**
 * Links DSA sheet problems (by LeetCode slug) to visualizer pages. `exact` means the page
 * visualizes that very problem; otherwise it teaches the technique the problem relies on.
 * Client-safe plain data, used by sheet rows and by the visualizer pages' "practice" list.
 */

export type VisualizerLink = { path: string; name: string; exact: boolean };

const V = {
  binarySearch: ["/learn/dsa/searching/binary-search", "Binary Search"],
  mergeSort: ["/learn/dsa/sorting/merge-sort", "Merge Sort"],
  quickSort: ["/learn/dsa/sorting/quick-sort", "Quick Sort"],
  twoSum: ["/learn/dsa/two-pointers/two-sum-sorted", "Two Sum II"],
  container: ["/learn/dsa/two-pointers/container-with-most-water", "Container With Most Water"],
  removeDuplicates: ["/learn/dsa/two-pointers/remove-duplicates", "Remove Duplicates"],
  moveZeroes: ["/learn/dsa/two-pointers/move-zeroes", "Move Zeroes"],
  fixedWindow: ["/learn/dsa/two-pointers/max-sum-subarray-k", "Fixed-size sliding window"],
  longestSubstring: ["/learn/dsa/two-pointers/longest-substring-without-repeating-characters", "Longest Substring Without Repeating Characters"],
  minWindow: ["/learn/dsa/two-pointers/minimum-window-substring", "Minimum Window Substring"],
  subsets: ["/learn/dsa/backtracking/subsets", "Subsets"],
  permutations: ["/learn/dsa/backtracking/permutations", "Permutations"],
  combinationSum: ["/learn/dsa/backtracking/combination-sum", "Combination Sum"],
  nQueens: ["/learn/dsa/backtracking/n-queens", "N-Queens"],
  wordSearch: ["/learn/dsa/backtracking/word-search", "Word Search"],
  climbingStairs: ["/learn/dsa/dynamic-programming/climbing-stairs", "Climbing Stairs"],
  coinChange: ["/learn/dsa/dynamic-programming/coin-change", "Coin Change"],
  lcs: ["/learn/dsa/dynamic-programming/longest-common-subsequence", "Longest Common Subsequence"],
  editDistance: ["/learn/dsa/dynamic-programming/edit-distance", "Edit Distance"],
  knapsack: ["/learn/dsa/dynamic-programming/knapsack", "0/1 Knapsack"],
  bfs: ["/learn/dsa/pathfinding/bfs", "BFS pathfinding"],
  dijkstra: ["/learn/dsa/pathfinding/dijkstra", "Dijkstra pathfinding"],
  islands: ["/learn/dsa/grid-graphs/number-of-islands", "Number of Islands"],
  oranges: ["/learn/dsa/grid-graphs/rotting-oranges", "Rotting Oranges"],
  matrix01: ["/learn/dsa/grid-graphs/01-matrix", "01 Matrix"],
  pacific: ["/learn/dsa/grid-graphs/pacific-atlantic-water-flow", "Pacific Atlantic Water Flow"],
  courseSchedule: ["/learn/dsa/graphs/course-schedule", "Course Schedule"],
  networkDelay: ["/learn/dsa/graphs/network-delay-time", "Network Delay Time"],
  wordLadder: ["/learn/dsa/graphs/word-ladder", "Word Ladder"],
  components: ["/learn/dsa/graphs/number-of-connected-components", "Union-Find"],
} as const satisfies Record<string, readonly [string, string]>;

type Key = keyof typeof V;

/** LeetCode slug → [visualizer, exact match?] */
const bySlug: Record<string, [Key, boolean]> = {
  // Searching
  "binary-search": ["binarySearch", true],
  "find-first-and-last-position-of-element-in-sorted-array": ["binarySearch", true],
  "search-insert-position": ["binarySearch", true],
  "first-bad-version": ["binarySearch", false],
  "search-in-rotated-sorted-array": ["binarySearch", false],
  "find-minimum-in-rotated-sorted-array": ["binarySearch", false],
  "search-a-2d-matrix": ["binarySearch", false],
  "koko-eating-bananas": ["binarySearch", false],
  "time-based-key-value-store": ["binarySearch", false],
  // Sorting
  "sort-an-array": ["mergeSort", true],
  "merge-sorted-array": ["mergeSort", false],
  "merge-two-sorted-lists": ["mergeSort", false],
  "kth-largest-element-in-an-array": ["quickSort", false],
  // Two pointers & sliding window
  "two-sum-ii-input-array-is-sorted": ["twoSum", true],
  "3sum": ["twoSum", false],
  "3sum-closest": ["twoSum", false],
  "valid-palindrome": ["twoSum", false],
  "squares-of-a-sorted-array": ["twoSum", false],
  "container-with-most-water": ["container", true],
  "trapping-rain-water": ["container", false],
  "remove-duplicates-from-sorted-array": ["removeDuplicates", true],
  "remove-element": ["removeDuplicates", false],
  "move-zeroes": ["moveZeroes", true],
  "sort-colors": ["moveZeroes", false],
  "maximum-average-subarray-i": ["fixedWindow", false],
  "find-all-anagrams-in-a-string": ["fixedWindow", false],
  "permutation-in-string": ["fixedWindow", false],
  "longest-substring-without-repeating-characters": ["longestSubstring", true],
  "longest-repeating-character-replacement": ["longestSubstring", false],
  "fruit-into-baskets": ["longestSubstring", false],
  "minimum-window-substring": ["minWindow", true],
  "minimum-size-subarray-sum": ["minWindow", false],
  // Backtracking
  subsets: ["subsets", true],
  "subsets-ii": ["subsets", false],
  "letter-combinations-of-a-phone-number": ["subsets", false],
  permutations: ["permutations", true],
  "permutations-ii": ["permutations", false],
  "combination-sum": ["combinationSum", true],
  "combination-sum-ii": ["combinationSum", false],
  "n-queens": ["nQueens", true],
  "n-queens-ii": ["nQueens", false],
  "word-search": ["wordSearch", true],
  "word-search-ii": ["wordSearch", false],
  // Dynamic programming
  "climbing-stairs": ["climbingStairs", true],
  "min-cost-climbing-stairs": ["climbingStairs", false],
  "fibonacci-number": ["climbingStairs", false],
  "house-robber": ["climbingStairs", false],
  "house-robber-ii": ["climbingStairs", false],
  "decode-ways": ["climbingStairs", false],
  "coin-change": ["coinChange", true],
  "coin-change-ii": ["coinChange", false],
  "perfect-squares": ["coinChange", false],
  "longest-common-subsequence": ["lcs", true],
  "longest-palindromic-subsequence": ["lcs", false],
  "delete-operation-for-two-strings": ["lcs", false],
  "unique-paths": ["lcs", false],
  "edit-distance": ["editDistance", true],
  "partition-equal-subset-sum": ["knapsack", false],
  "target-sum": ["knapsack", false],
  "last-stone-weight-ii": ["knapsack", false],
  // Grids as graphs
  "number-of-islands": ["islands", true],
  "flood-fill": ["islands", false],
  "max-area-of-island": ["islands", false],
  "surrounded-regions": ["pacific", false],
  "rotting-oranges": ["oranges", true],
  "01-matrix": ["matrix01", true],
  "walls-and-gates": ["matrix01", false],
  "pacific-atlantic-water-flow": ["pacific", true],
  "shortest-path-in-binary-matrix": ["bfs", false],
  "path-with-minimum-effort": ["dijkstra", false],
  // Graphs
  "clone-graph": ["bfs", false],
  "course-schedule": ["courseSchedule", true],
  "course-schedule-ii": ["courseSchedule", false],
  "alien-dictionary": ["courseSchedule", false],
  "minimum-height-trees": ["courseSchedule", false],
  "network-delay-time": ["networkDelay", true],
  "cheapest-flights-within-k-stops": ["networkDelay", false],
  "word-ladder": ["wordLadder", true],
  "word-ladder-ii": ["wordLadder", false],
  "open-the-lock": ["wordLadder", false],
  "number-of-connected-components-in-an-undirected-graph": ["components", true],
  "graph-valid-tree": ["components", false],
  "accounts-merge": ["components", false],
  "redundant-connection": ["components", false],
  "number-of-provinces": ["components", false],
};

/** The visualizer for a sheet problem key (e.g. "lc:3sum"), if there is one. */
export function visualizerFor(problemKey: string): VisualizerLink | null {
  if (!problemKey.startsWith("lc:")) return null;
  const hit = bySlug[problemKey.slice(3)];
  if (!hit) return null;
  const [path, name] = V[hit[0]];
  return { path, name, exact: hit[1] };
}

/** DOM id for a problem row on a sheet page, so other pages can link straight to it. */
export const problemAnchor = (problemKey: string) => problemKey.replace(/[^a-z0-9-]/gi, "-");
