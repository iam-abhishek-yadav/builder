import { ImageResponse } from "next/og";
import { SITE_NAME } from "./site";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";


/** Long titles step down in size so they stay within three lines. */
const titleSize = (title: string, narrow: boolean) => {
  const n = title.length * (narrow ? 1.6 : 1);
  return n <= 24 ? 96 : n <= 40 ? 80 : n <= 60 ? 68 : n <= 90 ? 56 : 48;
};

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/**
 * The site's share card (design.md, fixed graphics): the name in plain type, a short context
 * line, the title, optional subtitle, optional facts row, and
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
          padding: "64px",
          background: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, color: "#171717", fontWeight: 600, letterSpacing: -0.6 }}>{SITE_NAME}</div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: art ? 600 : 1000 }}>
            <div style={{ fontSize: 28, color: "#4d4d4d" }}>{eyebrow}</div>
            <div style={{ fontSize: titleSize(t, Boolean(art)), fontWeight: 600, color: "#171717", letterSpacing: "-0.05em", lineHeight: 1.02 }}>
              {t}
            </div>
            {subtitle ? <div style={{ fontSize: 30, color: "#4d4d4d", lineHeight: 1.3 }}>{clip(subtitle, art ? 90 : 140)}</div> : null}
          </div>
          {art ?? null}
        </div>

        <div style={{ display: "flex", gap: 36, fontSize: 26, color: "#4d4d4d" }}>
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
