import type { AlgorithmInfo } from "../types";
import { pathfindingNames, type Layout, type PathfindingSlug } from "./engine";

export type PathfindingInfo = AlgorithmInfo & {
  slug: PathfindingSlug;
  /** Layout the page opens with: the one that shows this algorithm's character best. */
  layout: Layout;
  /** Suggested race opponent, named in the intro under the grid. */
  rival: PathfindingSlug;
  /** One line on why that race is worth watching. */
  raceIdea: string;
};

export const pathfindingAlgorithms: PathfindingInfo[] = [
  {
    slug: "bfs",
    name: pathfindingNames.bfs,
    summary: "Explores a grid in rings around the start, so the first time it reaches the goal it has found a path with the fewest steps.",
    complexity: { best: "O(1)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)" },
    layout: "wall",
    rival: "dfs",
    raceIdea: "Race it against DFS: DFS may finish first, but look at the path it brings back.",
    howItWorks: [
      "BFS keeps a queue. It takes the oldest cell off the front, and puts each neighbour it hasn't seen yet on the back. Because older cells always go first, every cell at distance 1 is explored before any cell at distance 2, and so on: the search spreads out in rings.",
      "That ordering is the whole trick. The first time BFS takes the goal off the queue, no shorter route can exist, because all shorter distances were already explored. Following the parent pointers back from the goal gives that path.",
      "BFS counts steps, not cost. Paint some mud on the grid and watch it walk straight through: every move looks the same to it. When moves have different costs, you need Dijkstra or A*.",
    ],
    whenToUse: [
      "Shortest path when every move costs the same: grid mazes, knight moves, word ladders, social-network 'degrees of separation'.",
      "Level-by-level problems: Rotting Oranges, 01 Matrix and Binary Tree Level Order Traversal are all BFS.",
      "Start from many cells at once (multi-source BFS) to get each cell's distance to the nearest source in one pass.",
    ],
  },
  {
    slug: "dfs",
    name: pathfindingNames.dfs,
    summary: "Dives down one corridor as far as it can before backing up. It finds a path, but not necessarily a short one.",
    complexity: { best: "O(1)", average: "O(V + E)", worst: "O(V + E)", space: "O(V)" },
    layout: "open",
    rival: "bfs",
    raceIdea: "Race it against BFS on the open field: same work, wildly different paths.",
    howItWorks: [
      "DFS uses a stack instead of a queue. It always continues from the newest cell, so it keeps going in one direction until it hits a wall or a visited cell, and only then backs up to try something else.",
      "That makes it great for questions like 'is there any path?', 'how big is this region?' or 'is there a cycle?'. It is a poor shortest-path algorithm: on an open grid it snakes back and forth and returns a winding path many times longer than needed.",
      "Here it's written with an explicit stack. The recursive version does the same thing, with the call stack playing the role of the stack.",
    ],
    whenToUse: [
      "Reachability and counting regions: Number of Islands, Flood Fill, connected components.",
      "Cycle detection and topological sort (Course Schedule).",
      "Backtracking searches like Word Search, where you explore one choice fully before undoing it.",
      "Not for shortest paths: use BFS or Dijkstra.",
    ],
  },
  {
    slug: "dijkstra",
    name: pathfindingNames.dijkstra,
    summary: "Finds the cheapest path when moves cost different amounts, by always expanding the cheapest cell it knows about.",
    complexity: { best: "O(1)", average: "O((V + E) log V)", worst: "O((V + E) log V)", space: "O(V)" },
    layout: "swamp",
    rival: "bfs",
    raceIdea: "Race it against BFS through the swamp: BFS wades through the mud, Dijkstra walks around it.",
    howItWorks: [
      "Dijkstra stores a best-known distance for every cell and keeps the open cells in a priority queue. Each step pops the cell with the smallest distance, marks it done, and tries to improve each neighbour's distance through it (relaxation).",
      "Once a cell is popped, its distance is final: every other open cell is already at least as expensive, and costs are never negative, so no detour can come back cheaper. That's why the goal's distance is optimal the moment it's popped.",
      "On a grid where every move costs 1 it explores in the same rings as BFS. The difference shows up with weights: here mud costs 5, and Dijkstra happily takes a longer route around it if that's cheaper.",
    ],
    whenToUse: [
      "Shortest paths with non-negative weights: road networks, network latency (Network Delay Time), cheapest flights.",
      "When you don't know where the goal is, or need distances to every node: Dijkstra gives them all.",
      "With negative edge weights, use Bellman-Ford instead.",
      "With a single known goal and a good distance estimate, A* gets the same answer with less exploring.",
    ],
  },
  {
    slug: "a-star",
    name: pathfindingNames["a-star"],
    summary: "Dijkstra with a sense of direction: it ranks cells by cost so far plus a guess of the cost left, so it heads for the goal.",
    complexity: { best: "O(d)", average: "O((V + E) log V)", worst: "O((V + E) log V)", space: "O(V)" },
    layout: "wall",
    rival: "dijkstra",
    raceIdea: "Race it against Dijkstra: both find the same cheapest path, but A* explores a fraction of the grid.",
    howItWorks: [
      "A* runs exactly like Dijkstra, except the priority queue is ordered by f = g + h. g is the real cost from the start, as in Dijkstra. h is a heuristic: an estimate of the cost from the cell to the goal. Cells that are cheap to reach and look close to the goal go first, so the search leans towards the goal instead of spreading in every direction.",
      "If h never overestimates the true remaining cost (it's admissible), A* still returns the optimal path. On a 4-way grid, the Manhattan distance |Δrow| + |Δcol| is admissible and very accurate on open ground.",
      "Try the heuristic switch. Euclidean is admissible but weaker, so A* explores more. Zero gives A* no hint at all, and it explores exactly like Dijkstra: race the two to check.",
    ],
    whenToUse: [
      "Point-to-point routing when you can estimate the remaining distance: games, maps, robot motion planning.",
      "Puzzles like the 8-puzzle, with heuristics such as 'tiles out of place'.",
      "Pick the strongest heuristic that never overestimates. An inflated one (weighted A*) is faster but gives up the optimality guarantee.",
    ],
  },
  {
    slug: "greedy-best-first",
    name: pathfindingNames["greedy-best-first"],
    summary: "Always steps to whichever cell looks closest to the goal. Very fast on open ground, easily fooled by dead ends.",
    complexity: { best: "O(d)", average: "O((V + E) log V)", worst: "O((V + E) log V)", space: "O(V)" },
    layout: "trap",
    rival: "a-star",
    raceIdea: "Race it against A* on the U-shaped trap, where greedy walks straight into the cup. Then switch to the mud swamp: greedy still explores less, but its path costs almost twice as much.",
    howItWorks: [
      "Greedy best-first orders its priority queue by h alone: the estimated distance to the goal. It never looks at how far it has already walked.",
      "On open ground that makes it beeline to the goal while barely exploring anything. But an obstacle in the way fools it: it charges into the U-shaped trap, has to fill the whole cup before the estimate lets it back out, and only then finds the way around. On the mud swamp it ploughs straight through, because it never adds up what the path costs.",
      "It's A* with the g term dropped. Keeping g is what lets A* realise that a route has become too expensive and switch to a better one.",
    ],
    whenToUse: [
      "When any reasonable path will do and speed matters more than quality.",
      "As a quick first guess, or inside larger heuristic searches.",
      "Not when the path must be shortest, or the map has dead ends facing the goal.",
    ],
  },
  {
    slug: "bidirectional-bfs",
    name: pathfindingNames["bidirectional-bfs"],
    summary: "Runs one BFS from the start and one from the goal, and stops where they meet: two small circles instead of one big one.",
    complexity: { best: "O(1)", average: "O(b^(d/2))", worst: "O(V + E)", space: "O(V)" },
    layout: "maze",
    rival: "bfs",
    raceIdea: "Race it against plain BFS on the maze: the two small searches cover far less of it than one big one.",
    howItWorks: [
      "A BFS that has to reach distance d explores everything within d of the start: on an open grid that's a diamond with area about 2d². Two searches that each go d/2 cover two diamonds of about d²/2 each, half the work. In graphs that branch more, like word ladders, the saving is enormous: b^(d/2) instead of b^d.",
      "Each round expands one full layer of the side with the smaller queue. When a cell's neighbour has already been seen by the other side, the two searches have met. Finishing that layer and keeping the shortest meeting guarantees the shortest path.",
      "The path is then the start side's parent pointers to the meeting point, joined with the goal side's pointers from there to the goal.",
    ],
    whenToUse: [
      "Shortest paths with unit weights when both ends are known: Word Ladder, Open the Lock, social-network distance.",
      "Huge or implicit graphs, where a single BFS would blow up.",
      "Not when the goal is unknown (a condition rather than a node), or edges can only be followed forwards.",
    ],
  },
  {
    slug: "bellman-ford",
    name: pathfindingNames["bellman-ford"],
    summary: "Finds the cheapest path by relaxing every edge, round after round, until nothing improves. Slower than Dijkstra, but it handles negative costs.",
    complexity: { best: "O(E)", average: "O(V·E)", worst: "O(V·E)", space: "O(V)" },
    layout: "swamp",
    rival: "dijkstra",
    raceIdea: "Race it against Dijkstra on the mud swamp: the same cheapest path, at many times the work.",
    howItWorks: [
      "Start with dist[S] = 0 and every other distance at infinity. One round goes through every edge (u, n) and relaxes it: if going through u is cheaper than n's current distance, lower it. After round k, every cell whose cheapest path uses at most k moves has its final distance, so V − 1 rounds are always enough.",
      "There's no priority queue and no 'done' set, so cells are scanned again and again. That's why it costs O(V·E) where Dijkstra costs O((V + E) log V). If a whole round changes nothing, the distances are final and it can stop early; here the scan goes in row order, so good news travels right and down in one round but left and up only one cell per round.",
      "What you get for the extra work: it doesn't care about the order cells are finished in, so it still works when some edges have negative costs, where Dijkstra breaks. If round V still improves something, there's a negative cycle.",
    ],
    whenToUse: [
      "Graphs with negative edge weights: currency arbitrage, some scheduling problems.",
      "Detecting negative cycles (one more round that still improves something).",
      "Cheapest Flights Within K Stops: stop after K + 1 rounds to limit the number of edges.",
      "Distance-vector routing (RIP) is Bellman-Ford running across routers.",
    ],
  },
  {
    slug: "jump-point-search",
    name: pathfindingNames["jump-point-search"],
    summary: "A* for uniform-cost grids that slides along straight lines and only stops at jump points, so it puts far fewer cells in the queue.",
    complexity: { best: "O(d)", average: "O((V + E) log V)", worst: "O((V + E) log V)", space: "O(V)" },
    layout: "wall",
    rival: "a-star",
    raceIdea: "Race it against A* on the open field or the wall: a handful of jump points against hundreds of expanded cells.",
    howItWorks: [
      "On a grid where every move costs the same, many shortest paths are equally good, and A* wastes time putting all of them in its queue. JPS picks one canonical form, here 'go across first, then turn', and refuses to expand cells that a canonical path wouldn't stop at.",
      "From a jump point it slides in a straight line without queueing anything. A vertical slide stops at the goal or where a wall ends beside it (a forced neighbour: the only shortest route turns here). A horizontal slide also stops wherever a vertical slide from that cell would find something. Only those stopping points go into the priority queue.",
      "It returns the same shortest path as A* but expands a tiny fraction of the cells. The work moves into the slides instead: the scanned cells light up as the frontier, and the race clock here counts only expanded jump points. JPS treats mud as ordinary ground, because it relies on every step costing the same.",
    ],
    whenToUse: [
      "Game pathfinding on large open uniform-cost grids, where it's often 10× faster than A*.",
      "Not for weighted grids (mud, roads, terrain costs): use A* or Dijkstra.",
      "Classic JPS is defined for 8-way movement; this is the 4-way version, which follows the same idea.",
    ],
  },
];

export function getPathfindingInfo(slug: string) {
  return pathfindingAlgorithms.find((a) => a.slug === slug);
}
