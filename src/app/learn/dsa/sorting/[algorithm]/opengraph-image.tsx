import { getSortingInfo, sortingAlgorithms } from "@/lib/dsa/sorting/content";
import { algorithmOgImage, ogSize } from "@/lib/dsa/og";

export const alt = "Sorting algorithm visualizer on Builder One Stop";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return sortingAlgorithms.map((a) => ({ algorithm: a.slug }));
}

export default async function Image({ params }: { params: Promise<{ algorithm: string }> }) {
  const info = getSortingInfo((await params).algorithm);
  if (!info) return algorithmOgImage({ name: "Sorting visualizer", facts: [] });
  const { average, worst, space } = info.complexity;
  return algorithmOgImage({
    name: info.name,
    facts: [`avg ${average}`, `worst ${worst}`, `space ${space}`, info.stable ? "stable" : "not stable"],
  });
}
