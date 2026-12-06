import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };

// A fixed bar pattern: sorted (green) on the right, a compare pair in amber, one highlight.
const BARS = [38, 72, 21, 55, 30, 64, 45, 80, 26, 50, 84, 88, 92, 96];
const colorFor = (i: number) => (i >= 10 ? "#10b981" : i === 3 || i === 4 ? "#fbbf24" : i === 7 ? "#e05d1a" : "#d4d4d4");

/** Share card for an algorithm page: name, a one-liner, a few facts and a bar chart. */
export function algorithmOgImage({ name, facts }: { name: string; facts: string[] }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "#ffffff",
          backgroundImage: "radial-gradient(#e5e5e5 1.5px, transparent 1.5px)",
          backgroundSize: "28px 28px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#171717", fontWeight: 600 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 44,
              height: 44,
              borderRadius: 10,
              background: "#171717",
              color: "#ffffff",
              fontSize: 20,
            }}
          >
            b1
          </div>
          Builder One Stop
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 560 }}>
            <div style={{ fontSize: 26, color: "#e05d1a", fontFamily: "monospace", letterSpacing: 3 }}>DSA VISUALIZER</div>
            <div style={{ fontSize: 80, fontWeight: 700, color: "#0a0a0a", letterSpacing: -2, lineHeight: 1 }}>{name}</div>
            <div style={{ fontSize: 30, color: "#404040" }}>Watch it run step by step, with synced pseudocode.</div>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 300 }}>
            {BARS.map((v, i) => (
              <div key={i} style={{ width: 24, flexShrink: 0, height: `${v}%`, background: colorFor(i), borderRadius: "6px 6px 0 0" }} />
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 36, fontSize: 26, color: "#525252", fontFamily: "monospace" }}>
          {facts.map((f) => (
            <div key={f} style={{ display: "flex" }}>
              {f}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...ogSize },
  );
}
