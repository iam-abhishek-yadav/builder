import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { notFoundMetadata, pageMetadata } from "@/lib/seo/metadata";
import { AlgorithmPage } from "@/components/dsa/algorithm-page";
import { SearchVisualizer } from "@/components/dsa/search-visualizer";
import { getSearchingInfo, searchingAlgorithms } from "@/lib/dsa/searching/content";

export function generateStaticParams() {
  return searchingAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/dsa/searching/[algorithm]">): Promise<Metadata> {
  const info = getSearchingInfo((await params).algorithm);
  if (!info) return notFoundMetadata("Algorithm not found");
  return pageMetadata({
    title: [`${info.name} Visualizer: Step-by-Step Animation with Code`, `${info.name} Visualizer: Step-by-Step Animation`],
    socialTitle: `${info.name} visualizer`,
    description: `${info.summary} Interactive animation with synced pseudocode and live check counts${
    info.slug === "binary-search" ? ", including first/last occurrence and lower bound" : ""
  }, ${info.complexity.average} time.`,
    path: `/learn/dsa/searching/${info.slug}`,
  });
}

export default async function SearchingAlgorithmPage({ params }: PageProps<"/learn/dsa/searching/[algorithm]">) {
  const info = getSearchingInfo((await params).algorithm);
  if (!info) notFound();

  return (
    <AlgorithmPage
      category="Searching"
      technique="Searching"
      basePath="/learn/dsa/searching"
      info={info}
      siblings={searchingAlgorithms}
      badges={[info.needsSorted ? "Needs sorted input" : "Works on any order"]}
      facts={[["Needs sorted input", info.needsSorted ? "Yes" : "No"]]}
    >
      <SearchVisualizer slug={info.slug} />
    </AlgorithmPage>
  );
}
