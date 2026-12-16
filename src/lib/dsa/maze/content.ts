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
  {
    slug: "wilsons",
    name: mazeNames.wilsons,
    summary: "Grows the maze from loop-erased random walks, so every possible maze is equally likely: a perfectly unbiased maze.",
    complexity: { best: "O(V)", average: "O(V log V) expected walk steps", worst: "unbounded", space: "O(V)" },
    rival: "aldous-broder",
    raceIdea: "Race it against Aldous-Broder: both make perfectly unbiased mazes, but Wilson's wastes far fewer steps.",
    howItWorks: [
      "Start with one room in the maze. Pick any room outside it and take a random walk until the walk touches the maze. Whenever the walk crosses its own path, erase the loop it just made, so what's left is a simple path. Carve that path into the maze, then repeat from another room outside it.",
      "The first walk is slow: it's looking for a single room. Each walk adds a whole corridor, so the maze becomes an easier target, and the last walks finish almost at once.",
      "The result is a uniform spanning tree: every possible perfect maze on the grid has exactly the same chance. Algorithms like the backtracker or Prim's have a recognisable texture; this one has none.",
    ],
    whenToUse: [
      "When you need an unbiased maze, or a uniformly random spanning tree in general (random graph sampling, statistical physics).",
      "Learning about loop-erased random walks, a classic tool in probability.",
      "If speed matters more than fairness, the backtracker or Kruskal's is faster.",
    ],
  },
  {
    slug: "aldous-broder",
    name: mazeNames["aldous-broder"],
    summary: "Wanders the grid at random and carves a wall only when it enters a room for the first time. Unbiased, but very wasteful.",
    complexity: { best: "O(V)", average: "O(V log² V) expected steps on a grid", worst: "unbounded", space: "O(V)" },
    rival: "wilsons",
    raceIdea: "Race it against Wilson's on the same seed: same unbiased mazes, very different step counts.",
    howItWorks: [
      "Stand in a room and step to a random neighbour, over and over. When you step into a room you've never visited, carve the wall you came through. Rooms you've visited before are walked through without carving. Stop when every room has been visited.",
      "Because each room is joined by the first wall it was entered through, there are no loops, and the maze is a uniform spanning tree: every perfect maze is equally likely, just like Wilson's.",
      "The catch is the cover time. Towards the end, the walk spends most of its time crossing old ground hunting for the last few rooms. Watch the step counter.",
    ],
    whenToUse: [
      "The simplest possible unbiased maze generator: a few lines of code.",
      "Small grids, or as a teaching example of random walks and cover time.",
      "For anything big, Wilson's gives the same mazes far faster.",
    ],
  },
  {
    slug: "hunt-and-kill",
    name: mazeNames["hunt-and-kill"],
    summary: "Walks at random until it gets stuck, then scans the grid for an unvisited room next to the maze and carries on from there. No stack needed.",
    complexity: { best: "O(V)", average: "O(V²) with naive scans", worst: "O(V²)", space: "O(1) extra" },
    rival: "recursive-backtracker",
    raceIdea: "Race it against the backtracker: similar long corridors, but it trades the stack for row scans.",
    howItWorks: [
      "The walk phase is the backtracker: from the current room, carve into a random unvisited neighbour, again and again. When every neighbour is visited, it's a dead end.",
      "Instead of backing up along a stack, hunt: scan the rooms row by row from the top, and stop at the first unvisited room that touches the maze. Carve it into the maze and start walking again from it.",
      "No stack means almost no extra memory. The price is the scans, which can revisit the same rows many times; remembering where the last hunt stopped makes them much cheaper.",
    ],
    whenToUse: [
      "Long-corridor mazes on memory-limited hardware (old games, microcontrollers).",
      "When you want the backtracker's look without recursion or a stack.",
    ],
  },
  {
    slug: "sidewinder",
    name: mazeNames.sidewinder,
    summary: "Builds each row out of east-going runs and links every run upward once. Fast and row by row, with a clear northward bias.",
    complexity: { best: "O(V)", average: "O(V)", worst: "O(V)", space: "O(width)" },
    rival: "binary-tree",
    raceIdea: "Compare it with the binary tree maze: both are one-pass and biased, but sidewinder's bias is only upward, not diagonal.",
    howItWorks: [
      "The top row is one long corridor. For every other row, go west to east building a run: at each room, flip a coin to carve east and keep the run going, or close it. Closing a run means picking one random room in it and carving north from there. The east edge always closes the run.",
      "Each run connects upward exactly once, and the top row connects everything, so the maze is perfect. It only needs the current run in memory, so it can build a maze one row at a time.",
      "The texture gives it away: from anywhere there's a path that only ever goes up and sideways, so solving it from the bottom is easy.",
    ],
    whenToUse: [
      "Very fast, streaming maze generation where a mild bias is fine.",
      "A step up from the binary tree maze: it removes the diagonal bias but keeps the speed.",
    ],
  },
  {
    slug: "ellers",
    name: mazeNames.ellers,
    summary: "Builds the maze one row at a time, tracking only which rooms in the current row are connected. It can make endless mazes.",
    complexity: { best: "O(V)", average: "O(V)", worst: "O(V)", space: "O(width)" },
    rival: "kruskals",
    raceIdea: "Compare it with Kruskal's: both join sets of rooms, but Eller's only ever looks at one row.",
    howItWorks: [
      "Every room in the row belongs to a set: rooms in the same set are already connected (through earlier rows). Walk along the row and randomly knock down walls between neighbours in different sets, merging the sets. Never join two rooms of the same set, because that would make a loop.",
      "Then every set carves at least one passage down to the next row, or that set would be sealed off forever. Rooms in the next row under a passage inherit its set; the rest start new sets. On the last row, join every pair of neighbours in different sets so nothing is left cut off.",
      "It's Kruskal's algorithm squeezed into a single row of memory, which is why it can generate an infinitely tall maze.",
    ],
    whenToUse: [
      "Infinite or streamed mazes (endless runners, procedurally generated levels).",
      "Very large mazes that don't fit in memory.",
      "A neat interview-adjacent example of union-find applied row by row.",
    ],
  },
  {
    slug: "growing-tree",
    name: mazeNames["growing-tree"],
    summary: "Keeps a list of active rooms and grows from one of them each step. Pick the newest and it's the backtracker; pick at random and it's Prim's.",
    complexity: { best: "O(V)", average: "O(V)", worst: "O(V)", space: "O(V)" },
    rival: "prims",
    raceIdea: "Race it against Prim's and the backtracker: it sits halfway between their textures.",
    howItWorks: [
      "Put a room in an active list. Each step, choose a room from the list. If it has an unvisited neighbour, carve into it and add that neighbour to the list; if not, remove the room from the list. Stop when the list is empty.",
      "The whole personality of the maze comes from how you choose. Always the newest room gives long corridors, exactly the recursive backtracker. Always a random room gives short dead ends, like Prim's. This one picks the newest half the time and a random one otherwise.",
      "It's a good reminder that DFS, Prim's and many other traversals are the same loop with a different rule for which item to take next.",
    ],
    whenToUse: [
      "Game levels where you want to tune the texture with one number.",
      "Seeing how stack versus random order changes a traversal.",
    ],
  },
];

export function getMazeInfo(slug: string) {
  return mazeAlgorithms.find((a) => a.slug === slug);
}
