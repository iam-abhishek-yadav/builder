import { getProjectBySlug } from "@/lib/launchpad/queries";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "Project on Builder One Stop Launchpad";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProjectBySlug((await params).slug);
  if (!p) return brandOgImage({ eyebrow: "Launchpad", title: "This week's launches, ranked by builders" });
  return brandOgImage({
    eyebrow: "Launchpad",
    title: p.name,
    subtitle: p.tagline,
    facts: [`by ${p.maker.name}`, `${p.voteCount} upvotes`, ...p.techStack.slice(0, 2)],
  });
}
