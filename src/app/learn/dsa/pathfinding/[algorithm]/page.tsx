import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlgorithmPage } from "@/components/dsa/algorithm-page";
import { PathfindingVisualizer } from "@/components/dsa/pathfinding-visualizer";
import { getPathfindingInfo, pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { pathfindingShort, pathfindingTraits } from "@/lib/dsa/pathfinding/engine";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return pathfindingAlgorithms.map((a) => ({ algorithm: a.slug }));
}

const shortestLabel = { steps: "Fewest steps", cost: "Cheapest (weighted)", no: "No" } as const;

export async function generateMetadata({ params }: PageProps<"/learn/dsa/pathfinding/[algorithm]">): Promise<Metadata> {
  const info = getPathfindingInfo((await params).algorithm);
  if (!info) return notFoundMetadata("Algorithm not found");
  const short = pathfindingShort[info.slug];
  return pageMetadata({
    // People search "a* pathfinding visualizer", "dijkstra visualizer", "bfs pathfinding".
    title: [
      `${short} Pathfinding Visualizer: Interactive Grid, Mazes and Race Mode`,
      `${short} Pathfinding Visualizer: Draw Walls, Watch It Search`,
      `${short} Pathfinding Visualizer`,
    ],
    socialTitle: `${short} pathfinding visualizer`,
    description: `${info.summary} Draw walls and mud, drag the start and goal, generate mazes, and race it against ${pathfindingShort[info.rival]} on the same grid.`,
    path: `/learn/dsa/pathfinding/${info.slug}`,
  });
}

export default async function PathfindingPage({ params }: PageProps<"/learn/dsa/pathfinding/[algorithm]">) {
  const info = getPathfindingInfo((await params).algorithm);
  if (!info) notFound();
  const t = pathfindingTraits[info.slug];

  return (
    <AlgorithmPage
      category="Pathfinding"
      technique="Pathfinding"
      basePath="/learn/dsa/pathfinding"
      info={info}
      siblings={pathfindingAlgorithms}
      badges={[t.shortest === "no" ? "Path not always shortest" : t.shortest === "cost" ? "Cheapest path" : "Fewest steps", t.weights ? "Handles weights" : "Ignores weights"]}
      facts={[
        ["Shortest path", shortestLabel[t.shortest]],
        ["Handles weights", t.weights ? "Yes" : "No"],
        ["Uses a heuristic", t.heuristic ? "Yes" : "No"],
      ]}
    >
      <p className="mb-4 max-w-3xl text-sm text-pretty text-muted-foreground">{info.raceIdea}</p>
      <PathfindingVisualizer slug={info.slug} initialLayout={info.layout} />
    </AlgorithmPage>
  );
}
