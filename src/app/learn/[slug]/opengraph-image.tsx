import { getPublishedArticle } from "@/lib/learn/queries";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "Article on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const a = await getPublishedArticle((await params).slug);
  if (!a) return brandOgImage({ eyebrow: "Learn", title: "Engineering write-ups and case studies" });
  return brandOgImage({
    eyebrow: a.topic.name,
    title: a.title,
    subtitle: a.summary,
    facts: [...(a.readingMinutes ? [`${a.readingMinutes} min read`] : []), ...a.tags.slice(0, 3).map((t) => `#${t}`)],
  });
}
