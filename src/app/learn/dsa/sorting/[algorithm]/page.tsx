import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { AlgorithmPage } from "@/components/dsa/algorithm-page";
import { SortingVisualizer } from "@/components/dsa/sorting-visualizer";
import { getSortingInfo, sortingAlgorithms } from "@/lib/dsa/sorting/content";

export function generateStaticParams() {
  return sortingAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/dsa/sorting/[algorithm]">): Promise<Metadata> {
  const info = getSortingInfo((await params).algorithm);
  if (!info) return notFoundMetadata("Algorithm not found");
  return pageMetadata({
    title: [`${info.name} Visualizer: Step-by-Step Animation with Code`, `${info.name} Visualizer: Step-by-Step Animation`],
    socialTitle: `${info.name} visualizer`,
    description: `${info.summary} Interactive ${info.name.toLowerCase()} animation with synced pseudocode, live comparison and swap counts, ${info.complexity.average} average time, and race mode against other sorts.`,
    path: `/learn/dsa/sorting/${info.slug}`,
  });
}

export default async function SortingAlgorithmPage({ params }: PageProps<"/learn/dsa/sorting/[algorithm]">) {
  const info = getSortingInfo((await params).algorithm);
  if (!info) notFound();

  return (
    <AlgorithmPage
      category="Sorting"
      technique="Sorting"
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
