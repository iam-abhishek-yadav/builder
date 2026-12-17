/**
 * Every visualizer with a "Predict the next step" mode, keyed like question targets (the page
 * path under /learn), and the skill a prediction counts toward. Skills use the pattern names the
 * readiness tracks score (lib/review/tracks.ts). Server-side: it imports page content.
 */

import { mazeAlgorithms } from "@/lib/dsa/maze/content";
import { pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { problemCategories } from "@/lib/dsa/problems/content";
import { searchingAlgorithms } from "@/lib/dsa/searching/content";
import { sortingAlgorithms } from "@/lib/dsa/sorting/content";

export type PredictExplainer = { title: string; skill: string };

const categorySkill: Record<string, string> = {
  "arrays-hashing": "Hash map",
  "two-pointers": "Two pointers",
  stacks: "Stack",
  "binary-search": "Binary search",
  "linked-lists": "Linked list pointers",
  backtracking: "Backtracking",
  "dynamic-programming": "Dynamic programming",
  matrix: "Matrix traversal",
  "grid-graphs": "Graph BFS/DFS",
  graphs: "Graph BFS/DFS",
  trees: "Tree DFS",
  heaps: "Heap",
  greedy: "Greedy",
  intervals: "Intervals",
  strings: "Two pointers",
  "bit-manipulation": "Bit manipulation",
};

/** A problem's technique, when it names a more specific pattern than its category. */
function techniqueSkill(technique: string | undefined): string | null {
  const t = (technique ?? "").toLowerCase();
  if (t.includes("sliding window")) return "Sliding window";
  if (t.includes("topological")) return "Topological sort";
  if (t.includes("union-find")) return "Union-find";
  if (t.includes("trie")) return "Trie";
  if (t.includes("prefix")) return "Prefix sums";
  if (t.includes("kadane")) return "Dynamic programming";
  if (t.includes("monotonic")) return "Stack";
  if (t.includes("rolling hash")) return "Sliding window";
  return null;
}

export const predictExplainers: Record<string, PredictExplainer> = {
  "how-it-works/javascript-event-loop": { title: "JavaScript event loop", skill: "Event loop" },
  "how-it-works/kafka": { title: "Kafka", skill: "Messaging" },
  ...Object.fromEntries(sortingAlgorithms.map((a) => [`dsa/sorting/${a.slug}`, { title: a.name, skill: "Sorting" }])),
  ...Object.fromEntries(
    searchingAlgorithms.map((a) => [`dsa/searching/${a.slug}`, { title: a.name, skill: a.slug === "binary-search" ? "Binary search" : "Searching" }]),
  ),
  ...Object.fromEntries(pathfindingAlgorithms.map((a) => [`dsa/pathfinding/${a.slug}`, { title: a.name, skill: "Graph BFS/DFS" }])),
  ...Object.fromEntries(mazeAlgorithms.map((a) => [`dsa/maze-generation/${a.slug}`, { title: a.name, skill: "Maze generation" }])),
  ...Object.fromEntries(
    problemCategories.flatMap((c) =>
      c.problems.map((p) => [
        `dsa/${c.slug}/${p.slug}`,
        { title: p.name, skill: techniqueSkill(p.technique) ?? (c.slug === "trees" && /level order/i.test(p.name) ? "Tree BFS" : categorySkill[c.slug]) },
      ]),
    ),
  ),
};
