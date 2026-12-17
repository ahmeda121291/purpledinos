import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, SOFT, INK, LILAC } from "@/lib/cardkit";
import { CHAMPS, SLOTS } from "@/lib/champs/engine";

export const runtime = "nodejs";
export const revalidate = 86400;

// The share image for /champs: the opponent, and five open spots.
export async function GET() {
  return new ImageResponse(
    <Frame label="New game">
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
          <span style={{ fontSize: 96, fontWeight: 800, letterSpacing: -5, lineHeight: 0.9, color: INK }}>Beat the &rsquo;19 Champs</span>
        </div>
        <Serif size={44}>spin five Raptors seasons, draft one from each</Serif>
        <div style={{ display: "flex", gap: 14, marginTop: 6 }}>
          {SLOTS.map((s, k) => (
            <div key={k} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 196, height: 110, padding: "14px 16px", borderRadius: 18, border: "2px dashed rgba(243,238,230,.28)" }}>
              <K size={15} color={GOLD}>{s}</K>
              <span style={{ fontSize: 26, color: SOFT }}>Your pick</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <K size={16} color={LILAC}>vs</K>
          <span style={{ fontSize: 28, color: SOFT }}>{CHAMPS.map((c) => c.p.name.split(" ").slice(-1)[0]).join(" · ")}. Best of seven.</span>
        </div>
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
