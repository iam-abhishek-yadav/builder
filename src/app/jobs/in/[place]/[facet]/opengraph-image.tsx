import { parseLanding } from "@/lib/jobs/pages";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "Tech jobs on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ place: string; facet: string }> }) {
  const { place, facet } = await params;
  const landing = parseLanding(place, facet);
  return brandOgImage({
    eyebrow: "Jobs",
    title: landing?.heading ?? "Tech jobs in India and remote",
    subtitle: "Checked daily on company career sites. Apply directly.",
  });
}
