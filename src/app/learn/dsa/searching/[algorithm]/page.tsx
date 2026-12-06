import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlgorithmPage } from "@/components/dsa/algorithm-page";
import { SearchVisualizer } from "@/components/dsa/search-visualizer";
import { getSearchingInfo, searchingAlgorithms } from "@/lib/dsa/searching/content";

export function generateStaticParams() {
  return searchingAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/dsa/searching/[algorithm]">): Promise<Metadata> {
  const info = getSearchingInfo((await params).algorithm);
  if (!info) return { title: "Algorithm not found" };
  const title = `${info.name} visualizer`;
  const description = `${info.summary} Step through it with synced pseudocode and live check counts${
    info.slug === "binary-search" ? ", including first/last occurrence and lower bound" : ""
  }.`;
  return { title, description, openGraph: { title, description } };
}

export default async function SearchingAlgorithmPage({ params }: PageProps<"/learn/dsa/searching/[algorithm]">) {
  const info = getSearchingInfo((await params).algorithm);
  if (!info) notFound();

  return (
    <AlgorithmPage
      category="Searching"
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
