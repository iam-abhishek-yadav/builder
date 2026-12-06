import { getPublishedSheet } from "@/lib/practice/queries";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "DSA practice sheet on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const s = await getPublishedSheet((await params).slug);
  if (!s) return brandOgImage({ eyebrow: "DSA sheets", title: "Curated problem lists for interview prep" });
  const { total, byDifficulty } = s.stats;
  return brandOgImage({
    eyebrow: "DSA sheet",
    title: `${s.title} sheet`,
    subtitle: s.summary,
    facts: [`${total} problems`, `${byDifficulty.easy} easy`, `${byDifficulty.medium} medium`, `${byDifficulty.hard} hard`],
  });
}
