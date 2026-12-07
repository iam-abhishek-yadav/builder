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

// A fixed pathfinding scene: S start, G goal, # wall, * path, o explored, . open.
const SCENE = [
  "oooooo#...",
  "oooooo#...",
  "oo***o#...",
  "S**o*o#...",
  "oooo*o#..G",
  "oooo*o#.*.",
  "oooo*****.",
  "ooooooo...",
];
const sceneColor: Record<string, string> = {
  S: "#059669",
  G: "#e11d48",
  "#": "#404040",
  "*": "#facc15",
  o: "#bae6fd",
  ".": "#f5f5f5",
};

export const gridArt = (
  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
    {SCENE.map((row, r) => (
      <div key={r} style={{ display: "flex", gap: 4 }}>
        {[...row].map((ch, c) => (
          <div key={c} style={{ width: 30, height: 30, borderRadius: 5, background: sceneColor[ch] }} />
        ))}
      </div>
    ))}
  </div>
);

/** Share card for an algorithm page: name, a one-liner, a few facts and a picture (bars by default). */
export function algorithmOgImage({ name, facts, art = barsArt }: { name: string; facts: string[]; art?: React.ReactNode }) {
  return brandOgImage({
    eyebrow: "DSA visualizer",
    title: name,
    subtitle: "Watch it run step by step, with synced pseudocode.",
    facts,
    art,
  });
}
