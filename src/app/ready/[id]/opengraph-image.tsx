import { getReadinessShare } from "@/lib/review/share-queries";
import { READY_HEADLINE_MIN, readinessHeadline } from "@/lib/review/tracks";
import { brandOgImage, ogContentType, ogSize } from "@/lib/seo/og";

export const alt = "Interview readiness card on Builder One Stop";
export const size = ogSize;
export const contentType = ogContentType;

const BRAND = "#e05d1a";

/** The card LinkedIn and X show: "I'm 72% ready for backend interviews", with a score gauge. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const share = await getReadinessShare((await params).id);
  if (!share) return brandOgImage({ eyebrow: "Interview readiness", title: "How ready are you for interviews?" });

  const handle = share.handle ? `@${share.handle}` : share.name;
  return brandOgImage({
    eyebrow: `Interview readiness · ${share.trackName.replace(/ interview$/, "")}`,
    title: readinessHeadline(share.percent, share.goal),
    subtitle: share.handle ? `${share.name} · ${handle}` : share.name,
    facts: [
      `${share.practised}/${share.skills} skills practised`,
      ...share.topSkills.slice(0, 2).map((s) => `${s.skill} ${s.percent}%`),
    ],
    art: <Gauge percent={share.percent} />,
  });
}

function Gauge({ percent }: { percent: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: 340,
        height: 300,
        borderRadius: 32,
        background: "#ffffff",
        border: "3px solid #e5e5e5",
        padding: 32,
        gap: 14,
      }}
    >
      <div style={{ display: "flex", fontSize: 128, fontWeight: 700, color: "#0a0a0a", letterSpacing: -4, lineHeight: 1 }}>
        {`${percent}%`}
      </div>
      <div style={{ display: "flex", fontSize: 24, color: "#525252", fontFamily: "monospace", letterSpacing: 3 }}>
        {percent < READY_HEADLINE_MIN ? "READY SO FAR" : "READY"}
      </div>
      <div style={{ display: "flex", width: 260, height: 18, borderRadius: 999, background: "#f0f0f0", overflow: "hidden" }}>
        <div style={{ display: "flex", width: `${Math.max(percent, 3)}%`, height: "100%", borderRadius: 999, background: BRAND }} />
      </div>
    </div>
  );
}
