import type { AlgorithmInfo } from "../types";
import { mazeNames, type MazeSlug } from "./engine";

export type MazeInfo = AlgorithmInfo & {
  slug: MazeSlug;
  /** Suggested comparison, named in the intro above the grid. */
  rival: MazeSlug;
  raceIdea: string;
};

export const mazeAlgorithms: MazeInfo[] = [
  {
    slug: "recursive-backtracker",
    name: mazeNames["recursive-backtracker"],
    summary: "Digs one long tunnel with depth-first search and only backs up at dead ends, giving long, winding corridors.",
    complexity: { best: "O(V)", average: "O(V)", worst: "O(V)", space: "O(V)" },
    rival: "prims",
    raceIdea: "Compare it with Prim's on the same seed: one long river of a path against a bushy maze full of short dead ends.",
    howItWorks: [
      "Start with every wall standing. Carve a room, then keep walking to a random neighbour you haven't visited, knocking down the wall between you. Every room you enter goes on a stack.",
      "When you reach a room whose neighbours are all visited, you're at a dead end: pop rooms off the stack until one has an unvisited neighbour, and dig from there. When the stack is empty, every room has been visited exactly once.",
      "This is DFS on the grid of rooms, and the maze is its DFS tree: it connects every room with no loops (a perfect maze). Because DFS goes as deep as it can before turning back, the corridors are long and there are few junctions, so the path from S to G usually snakes across most of the grid.",
    ],
    whenToUse: [
      "The classic 'good-looking' maze for games and puzzles: long corridors that are hard to solve by eye.",
      "The recursive version is a few lines of code, but on a big grid use an explicit stack to avoid overflowing the call stack.",
      "If you want many short dead ends instead, use Prim's or Kruskal's.",
    ],
  },
  {
    slug: "prims",
    name: mazeNames.prims,
    summary: "Grows the maze outward from one room, always adding a random room from its edge. Short corridors, lots of dead ends.",
    complexity: { best: "O(V)", average: "O(V)", worst: "O(V)", space: "O(V)" },
    rival: "recursive-backtracker",
    raceIdea: "Compare it with the backtracker: both carve every room once, but Prim's grows like a blob and the backtracker like a worm.",
    howItWorks: [
      "Prim's algorithm builds a minimum spanning tree by growing one tree outward, always adding the cheapest edge that leaves it. For a maze, give every wall a random weight, or simply pick at random, as here.",
      "Carve the first room. The rooms next to the maze form the frontier. Each step picks a random frontier room, connects it to one random neighbour already in the maze, and adds its own unvisited neighbours to the frontier.",
      "Because any room on the edge can be picked next, the maze spreads out evenly from the start, like a stain. Each branch stays short before another one takes over, which gives many short dead ends and a fairly direct path from S to G.",
    ],
    whenToUse: [
      "A maze that's quick to generate and has lots of branching, for games where you want many choices.",
      "Seeing how Prim's minimum spanning tree algorithm grows a tree from one node. The weighted-graph version, which returns the total weight and races Kruskal's, is on the Prim's page.",
      "For long winding corridors use the backtracker instead.",
    ],
  },
  {
    slug: "kruskals",
    name: mazeNames.kruskals,
    summary: "Knocks down walls in random order, but only when they join two separate regions, tracked with union-find.",
    complexity: { best: "O(E·α(V))", average: "O(E·α(V))", worst: "O(E·α(V))", space: "O(V)" },
    rival: "prims",
    raceIdea: "Compare it with Prim's: same spanning-tree idea, but Kruskal's builds many small pieces all over the grid and merges them.",
    howItWorks: [
      "Kruskal's algorithm builds a minimum spanning tree by sorting all edges and adding each one unless it would make a loop. For a maze the edges are the walls between rooms, and the order is random.",
      "Every room starts as its own region. Take the walls one by one: if the rooms on both sides are in different regions, carve the wall and merge the regions. If they're already in the same region, there's already a route between them, so carving would create a loop: the wall stays.",
      "A union-find structure answers 'same region?' in almost constant time. Watch the highlighted region grow as pieces merge; when only one region is left, the maze is done.",
    ],
    whenToUse: [
      "A maze with no visible bias and an even texture everywhere.",
      "Learning union-find: Kruskal's maze is the most visual use of it there is.",
      "The weighted-graph version, which returns the total weight and races Prim's, is on the Kruskal's page.",
    ],
  },
  {
    slug: "recursive-division",
    name: mazeNames["recursive-division"],
    summary: "Starts with an empty field and keeps splitting it with walls that have one gap each, until the chambers are a room wide.",
    complexity: { best: "O(V)", average: "O(V)", worst: "O(V)", space: "O(log V)" },
    rival: "recursive-backtracker",
    raceIdea: "Compare it with the backtracker: one builds walls, the other carves passages, and you can see it in the shapes.",
    howItWorks: [
      "Every other generator here starts with walls everywhere and carves passages. Recursive division does the opposite: start with an open field, draw a wall across it, and leave one gap so both halves stay connected.",
      "Then do the same inside each half, and inside each quarter, until every chamber is only one room wide or tall. Splitting across the longer side keeps the chambers from turning into long thin strips.",
      "Each wall has exactly one gap, so there's exactly one route between any two rooms: a perfect maze. The long straight walls give it a boxy look, and it's the fastest generator here in steps, because each step builds a whole wall.",
    ],
    whenToUse: [
      "Mazes that look like rooms and corridors, such as building floor plans or dungeons.",
      "When you want to see divide and conquer at work: each call splits a problem into two smaller ones.",
      "The pathfinding visualizer's Maze layout uses this generator.",
    ],
  },
  {
    slug: "binary-tree",
    name: mazeNames["binary-tree"],
    summary: "The simplest maze generator: every room carves a passage north or west at random. Fast, but with a strong diagonal bias.",
    complexity: { best: "O(V)", average: "O(V)", worst: "O(V)", space: "O(1)" },
    rival: "kruskals",
    raceIdea: "Compare it with Kruskal's: both use every room once, but the binary tree's top row and left edge are always one straight corridor.",
    howItWorks: [
      "Visit the rooms in any order. Each room flips a coin and carves either the wall to its north or the wall to its west. Rooms on the top row can only go west, rooms on the left edge can only go north, and the top-left corner does nothing.",
      "Every room now has exactly one way 'up' towards the corner, so the passages form a binary tree rooted there: a perfect maze. It needs no memory beyond the current room, so it can generate a maze of any size one row at a time.",
      "The price is bias. The top row and left column are always straight corridors, and every path drifts diagonally towards the top-left. Solve it from the bottom-right and you can never take a wrong turn going up.",
    ],
    whenToUse: [
      "When you need a maze generated with almost no memory, or one row at a time (an infinite scroller).",
      "Teaching why bias matters: compare its texture with Kruskal's or the backtracker.",
      "Sidewinder is a close cousin that removes the bias on one of the two edges.",
    ],
  },
];

export function getMazeInfo(slug: string) {
  return mazeAlgorithms.find((a) => a.slug === slug);
}
