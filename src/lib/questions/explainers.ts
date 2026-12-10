/** Interactive explainer pages that questions can attach to. Imports page content, so keep it off the client. */

import { mazeAlgorithms } from "@/lib/dsa/maze/content";
import { pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { problemCategories } from "@/lib/dsa/problems/content";
import { searchingAlgorithms } from "@/lib/dsa/searching/content";
import { sortingAlgorithms } from "@/lib/dsa/sorting/content";
import { concepts } from "@/lib/internals/content";
import { predictExplainers } from "./predict-explainers";

export { predictExplainers };

export type Explainer = { key: string; title: string; group: string; skill: string };

/** Every interactive explainer page, keyed by its path under /learn. */
export const explainers: Explainer[] = [
  ...sortingAlgorithms.map((a) => ({ key: `dsa/sorting/${a.slug}`, title: a.name, group: "Sorting", skill: "Sorting" })),
  ...searchingAlgorithms.map((a) => ({ key: `dsa/searching/${a.slug}`, title: a.name, group: "Searching", skill: "Binary search" })),
  ...pathfindingAlgorithms.map((a) => ({ key: `dsa/pathfinding/${a.slug}`, title: a.name, group: "Pathfinding", skill: "Graph traversal" })),
  ...mazeAlgorithms.map((a) => ({ key: `dsa/maze-generation/${a.slug}`, title: a.name, group: "Maze generation", skill: "Graph traversal" })),
  ...problemCategories.flatMap((c) =>
    c.problems.map((p) => ({ key: `dsa/${c.slug}/${p.slug}`, title: p.name, group: c.name, skill: c.name })),
  ),
  ...concepts.map((c) => ({ key: `how-it-works/${c.slug}`, title: c.name, group: "How it works", skill: c.topic })),
];

const explainerByKey = new Map(explainers.map((e) => [e.key, e]));
export const getExplainer = (key: string) => explainerByKey.get(key);

