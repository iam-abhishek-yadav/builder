import { barsArt } from "@/lib/dsa/og";
import { pathfindingAlgorithms } from "@/lib/dsa/pathfinding/content";
import { problemCategories } from "@/lib/dsa/problems/content";
import { searchingAlgorithms } from "@/lib/dsa/searching/content";
import { sortingAlgorithms } from "@/lib/dsa/sorting/content";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "DSA visualizer on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  const problems = problemCategories.reduce((n, c) => n + c.problems.length, 0);
  return brandOgImage({
    eyebrow: "DSA visualizer",
    title: "See algorithms think, step by step",
    subtitle: "Synced pseudocode, live counters, and race mode against brute force.",
    facts: [`${pathfindingAlgorithms.length} pathfinders`, `${sortingAlgorithms.length} sorts`, `${searchingAlgorithms.length} searches`, `${problems} interview problems`],
    art: barsArt,
  });
}
