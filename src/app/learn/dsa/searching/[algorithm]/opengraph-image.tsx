import { getSearchingInfo, searchingAlgorithms } from "@/lib/dsa/searching/content";
import { algorithmOgImage, ogSize } from "@/lib/dsa/og";

export const alt = "Search algorithm visualizer on Builder One Stop";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return searchingAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export default async function Image({ params }: { params: Promise<{ algorithm: string }> }) {
  const info = getSearchingInfo((await params).algorithm);
  if (!info) return algorithmOgImage({ name: "Search visualizer", facts: [] });
  const { average, worst, space } = info.complexity;
  return algorithmOgImage({
    name: info.name,
    facts: [`avg ${average}`, `worst ${worst}`, `space ${space}`, info.needsSorted ? "needs sorted input" : "any order"],
  });
}
