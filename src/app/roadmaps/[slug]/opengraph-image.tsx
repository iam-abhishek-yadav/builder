import { getPublishedRoadmap } from "@/lib/roadmaps/queries";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "Learning roadmap on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const r = await getPublishedRoadmap((await params).slug);
  if (!r) return brandOgImage({ eyebrow: "Roadmaps", title: "Step-by-step learning paths for engineers" });
  return brandOgImage({
    eyebrow: "Roadmap",
    title: `${r.title} roadmap`,
    subtitle: r.summary,
    facts: [`${r.parsed.stages.length} stages`, `${r.parsed.stepCount} steps`, "track your progress"],
  });
}
