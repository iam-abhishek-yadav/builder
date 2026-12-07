import { concepts } from "@/lib/internals/content";
import { loopArt } from "@/lib/internals/og";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "How it works: interactive explainers on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return brandOgImage({
    eyebrow: "How it works",
    title: "See what runs under the hood",
    subtitle: "Interactive simulations you can step through, or build your own.",
    facts: concepts.map((c) => c.name),
    art: loopArt,
  });
}
