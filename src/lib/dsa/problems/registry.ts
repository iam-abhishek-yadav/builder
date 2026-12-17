/** Every problem visualizer, by category slug and problem slug. Client-safe. */

import { arrayHashingProblems } from "./arrays-hashing";
import { backtrackingProblems } from "./backtracking";
import { binarySearchProblems } from "./binary-search";
import { bitProblems } from "./bits";
import { dpProblems } from "./dp";
import { graphProblems } from "./graphs";
import { greedyProblems } from "./greedy";
import { gridGraphProblems } from "./grid-graphs";
import { heapProblems } from "./heaps";
import { intervalProblems } from "./intervals";
import { linkedListProblems } from "./linked-lists";
import { matrixProblems } from "./matrix";
import { stackProblems } from "./stacks";
import { stringProblems } from "./strings";
import { treeProblems } from "./trees";
import { twoPointerProblems } from "./two-pointers";
import type { AnyProblem } from "./types";

export const problemRegistries: Record<string, Record<string, AnyProblem>> = {
  "arrays-hashing": arrayHashingProblems,
  "two-pointers": twoPointerProblems,
  stacks: stackProblems,
  "binary-search": binarySearchProblems,
  "linked-lists": linkedListProblems,
  backtracking: backtrackingProblems,
  "dynamic-programming": dpProblems,
  matrix: matrixProblems,
  "grid-graphs": gridGraphProblems,
  graphs: graphProblems,
  trees: treeProblems,
  heaps: heapProblems,
  greedy: greedyProblems,
  intervals: intervalProblems,
  strings: stringProblems,
  "bit-manipulation": bitProblems,
};
