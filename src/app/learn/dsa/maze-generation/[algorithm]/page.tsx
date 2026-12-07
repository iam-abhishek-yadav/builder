import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlgorithmPage } from "@/components/dsa/algorithm-page";
import { MazeVisualizer } from "@/components/dsa/maze-visualizer";
import { getMazeInfo, mazeAlgorithms } from "@/lib/dsa/maze/content";
import { mazeShort, mazeTraits } from "@/lib/dsa/maze/engine";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return mazeAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/dsa/maze-generation/[algorithm]">): Promise<Metadata> {
  const info = getMazeInfo((await params).algorithm);
  if (!info) return notFoundMetadata("Algorithm not found");
  const short = mazeShort[info.slug];
  return pageMetadata({
    // People search "recursive backtracking maze", "prim's maze generation", "kruskal maze".
    title: [
      `${info.name} Generator: Visualized Step by Step`,
      `${info.name} Generation Visualized`,
      `${short} Maze Generator Visualized`,
    ],
    socialTitle: `${short} maze generator, visualized`,
    description: `${info.summary} Watch it build a maze step by step, compare it with ${mazeShort[info.rival]}, then solve it with A*.`,
    path: `/learn/dsa/maze-generation/${info.slug}`,
  });
}

export default async function MazePage({ params }: PageProps<"/learn/dsa/maze-generation/[algorithm]">) {
  const info = getMazeInfo((await params).algorithm);
  if (!info) notFound();
  const t = mazeTraits[info.slug];

  return (
    <AlgorithmPage
      category="Maze generation"
      technique="Maze Generation"
      basePath="/learn/dsa/maze-generation"
      info={info}
      siblings={mazeAlgorithms}
      badges={["Perfect maze", t.builds === "walls" ? "Adds walls" : "Carves passages"]}
      facts={[
        ["Builds by", t.builds === "walls" ? "Adding walls" : "Carving passages"],
        ["Texture", t.texture],
        ["Bias", t.bias],
      ]}
    >
      <p className="mb-4 max-w-3xl text-sm text-pretty text-muted-foreground">{info.raceIdea}</p>
      <MazeVisualizer slug={info.slug} />
    </AlgorithmPage>
  );
}
