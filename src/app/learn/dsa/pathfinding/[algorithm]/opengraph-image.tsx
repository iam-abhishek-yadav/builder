import { getPathfindingInfo, pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { pathfindingShort, pathfindingTraits } from "@/lib/dsa/pathfinding/engine";
import { algorithmOgImage, gridArt, ogSize } from "@/lib/dsa/og";

export const alt = "Pathfinding visualizer on Builder One Stop";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return pathfindingAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export default async function Image({ params }: { params: Promise<{ algorithm: string }> }) {
  const info = getPathfindingInfo((await params).algorithm);
  if (!info) return algorithmOgImage({ name: "Pathfinding visualizer", facts: [], art: gridArt });
  const t = pathfindingTraits[info.slug];
  return algorithmOgImage({
    name: `${pathfindingShort[info.slug]} pathfinding`,
    facts: [
      `time ${info.complexity.average}`,
      t.shortest === "no" ? "path not always shortest" : t.shortest === "cost" ? "cheapest path" : "fewest steps",
      t.weights ? "handles weights" : "ignores weights",
      `race vs ${pathfindingShort[info.rival]}`,
    ],
    art: gridArt,
  });
}
