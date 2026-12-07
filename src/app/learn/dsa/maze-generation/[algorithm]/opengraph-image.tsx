import { getMazeInfo, mazeAlgorithms } from "@/lib/dsa/maze/content";
import { mazeShort, mazeTraits } from "@/lib/dsa/maze/engine";
import { algorithmOgImage, gridArt, ogSize } from "@/lib/dsa/og";

export const alt = "Maze generation visualizer on Builder One Stop";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return mazeAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export default async function Image({ params }: { params: Promise<{ algorithm: string }> }) {
  const info = getMazeInfo((await params).algorithm);
  if (!info) return algorithmOgImage({ name: "Maze generator", facts: [], art: gridArt });
  const t = mazeTraits[info.slug];
  return algorithmOgImage({
    name: `${mazeShort[info.slug]} maze generator`,
    facts: [`time ${info.complexity.average}`, t.builds === "walls" ? "adds walls" : "carves passages", t.texture.toLowerCase(), "perfect maze"],
    art: gridArt,
  });
}
