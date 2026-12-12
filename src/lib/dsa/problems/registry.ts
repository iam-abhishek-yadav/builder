/** Every problem visualizer, by category slug and problem slug. Client-safe. */

import { arrayHashingProblems } from "./arrays-hashing";
import { backtrackingProblems } from "./backtracking";
import { dpProblems } from "./dp";
import { graphProblems } from "./graphs";
import { gridGraphProblems } from "./grid-graphs";
import { heapProblems } from "./heaps";
import { treeProblems } from "./trees";
import { twoPointerProblems } from "./two-pointers";
import type { AnyProblem } from "./types";

export const problemRegistries: Record<string, Record<string, AnyProblem>> = {
  "arrays-hashing": arrayHashingProblems,
  "two-pointers": twoPointerProblems,
  backtracking: backtrackingProblems,
  "dynamic-programming": dpProblems,
  "grid-graphs": gridGraphProblems,
  graphs: graphProblems,
  trees: treeProblems,
  heaps: heapProblems,
};
