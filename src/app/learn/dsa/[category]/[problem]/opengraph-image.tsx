import { getProblemCategory, problemCategories } from "@/lib/dsa/problems/content";
import { algorithmOgImage, gridArt, ogSize } from "@/lib/dsa/og";

export const alt = "Algorithm visualizer on Builder One Stop";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return problemCategories.flatMap((c) => c.problems.map((p) => ({ category: c.slug, problem: p.slug })));
}

export default async function Image({ params }: { params: Promise<{ category: string; problem: string }> }) {
  const { category, problem } = await params;
  const c = getProblemCategory(category);
  const p = c?.problems.find((x) => x.slug === problem);
  if (!c || !p) return algorithmOgImage({ name: "DSA visualizer", facts: [] });
  return algorithmOgImage({
    name: p.name,
    facts: [p.technique ?? c.short, `time ${p.complexity.average}`, ...(p.brute ? [`brute force ${p.brute}`] : [])],
    art: c.slug === "grid-graphs" || c.slug === "graphs" || c.slug === "matrix" ? gridArt : undefined,
  });
}
