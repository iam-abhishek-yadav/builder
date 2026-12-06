import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlgorithmPage } from "@/components/dsa/algorithm-page";
import { SortingVisualizer } from "@/components/dsa/sorting-visualizer";
import { getSortingInfo, sortingAlgorithms } from "@/lib/dsa/sorting/content";

export function generateStaticParams() {
  return sortingAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/dsa/sorting/[algorithm]">): Promise<Metadata> {
  const info = getSortingInfo((await params).algorithm);
  if (!info) return { title: "Algorithm not found" };
  const title = `${info.name} visualizer`;
  const description = `${info.summary} Step through it with synced pseudocode, live comparison counts and ${info.complexity.average} complexity explained.`;
  return { title, description, openGraph: { title, description } };
}

export default async function SortingAlgorithmPage({ params }: PageProps<"/learn/dsa/sorting/[algorithm]">) {
  const info = getSortingInfo((await params).algorithm);
  if (!info) notFound();

  return (
    <AlgorithmPage
      category="Sorting"
      basePath="/learn/dsa/sorting"
      info={info}
      siblings={sortingAlgorithms}
      badges={[info.stable ? "Stable" : "Not stable", info.inPlace ? "In place" : "Needs extra memory"]}
      facts={[
        ["Stable", info.stable ? "Yes" : "No"],
        ["In place", info.inPlace ? "Yes" : "No"],
      ]}
    >
      <SortingVisualizer slug={info.slug} />
    </AlgorithmPage>
  );
}
