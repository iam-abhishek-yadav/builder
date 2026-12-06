import { ImageResponse } from "next/og";
import { SITE_NAME } from "./site";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

const BRAND = "#e05d1a";

/** Long titles step down in size so they stay within three lines. */
const titleSize = (title: string, narrow: boolean) => {
  const n = title.length * (narrow ? 1.6 : 1);
  return n <= 24 ? 84 : n <= 40 ? 72 : n <= 60 ? 60 : n <= 90 ? 50 : 42;
};

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/**
 * The site's share card: logo row, eyebrow, title, optional subtitle, optional facts row, and
 * optional art on the right. Every public page uses this so shared links look like one product.
 */
export function brandOgImage({
  eyebrow,
  title,
  subtitle,
  facts = [],
  art,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  facts?: string[];
  art?: React.ReactNode;
}) {
  const t = clip(title, 110);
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
              borderRadius: 14,
              background: "#0a0a0a",
              color: "#ffffff",
              fontSize: 20,
              fontFamily: "monospace",
              fontWeight: 700,
            }}
          >
            b1
          </div>
          {SITE_NAME}
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: art ? 600 : 1000 }}>
            <div style={{ fontSize: 26, color: BRAND, fontFamily: "monospace", letterSpacing: 3 }}>{eyebrow.toUpperCase()}</div>
            <div style={{ fontSize: titleSize(t, Boolean(art)), fontWeight: 700, color: "#0a0a0a", letterSpacing: -2, lineHeight: 1.05 }}>
              {t}
            </div>
            {subtitle ? <div style={{ fontSize: 30, color: "#404040", lineHeight: 1.3 }}>{clip(subtitle, art ? 90 : 140)}</div> : null}
          </div>
          {art ?? null}
        </div>

        <div style={{ display: "flex", gap: 36, fontSize: 26, color: "#525252", fontFamily: "monospace" }}>
          {facts.slice(0, 4).map((f) => (
            <div key={f} style={{ display: "flex" }}>
              {clip(f, 40)}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...ogSize },
  );
}

/** Image-route boilerplate for a hub page with fixed text. */
export function staticOgImage(eyebrow: string, title: string, subtitle: string, facts: string[] = []) {
  return () => brandOgImage({ eyebrow, title, subtitle, facts });
}
