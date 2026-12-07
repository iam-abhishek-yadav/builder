import { loopArt } from "@/lib/internals/og";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "JavaScript event loop visualizer on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return brandOgImage({
    eyebrow: "How it works",
    title: "JavaScript event loop, step by step",
    subtitle: "Call stack, Web APIs, microtasks, tasks and rendering. Build your own program from blocks.",
    facts: ["call stack", "Web APIs", "microtasks", "task queue", "rAF"],
    art: loopArt,
  });
}
