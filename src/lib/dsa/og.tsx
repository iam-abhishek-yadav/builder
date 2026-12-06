import { brandOgImage } from "@/lib/seo/og";

export { ogSize } from "@/lib/seo/og";

// A fixed bar pattern: sorted (green) on the right, a compare pair in amber, one highlight.
const BARS = [38, 72, 21, 55, 30, 64, 45, 80, 26, 50, 84, 88, 92, 96];
const colorFor = (i: number) => (i >= 10 ? "#10b981" : i === 3 || i === 4 ? "#fbbf24" : i === 7 ? "#e05d1a" : "#d4d4d4");

export const barsArt = (
  <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 300 }}>
    {BARS.map((v, i) => (
      <div key={i} style={{ width: 24, flexShrink: 0, height: `${v}%`, background: colorFor(i), borderRadius: "6px 6px 0 0" }} />
    ))}
  </div>
);

/** Share card for an algorithm page: name, a one-liner, a few facts and a bar chart. */
export function algorithmOgImage({ name, facts }: { name: string; facts: string[] }) {
  return brandOgImage({
    eyebrow: "DSA visualizer",
    title: name,
    subtitle: "Watch it run step by step, with synced pseudocode.",
    facts,
    art: barsArt,
  });
}
