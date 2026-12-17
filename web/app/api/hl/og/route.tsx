import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, SOFT, INK, LILAC } from "@/lib/cardkit";

export const runtime = "nodejs";
export const revalidate = 86400;

// The share image for /higher-lower: one sample round with the numbers hidden.
export async function GET() {
  const card = (season: string, name: string) => (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 360, height: 200, padding: "20px 24px", borderRadius: 24, border: "2px solid rgba(243,238,230,.2)", background: "rgba(10,9,12,.4)" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <K size={16} color={GOLD}>{season}</K>
        <span style={{ fontSize: 40, fontWeight: 800, color: INK, lineHeight: 1 }}>{name}</span>
      </div>
      <span style={{ fontFamily: "JetBrains Mono", fontSize: 54, color: "rgba(243,238,230,.25)" }}>?</span>
    </div>
  );
  return new ImageResponse(
    <Frame label="New game">
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <span style={{ fontSize: 96, fontWeight: 800, letterSpacing: -5, lineHeight: 0.9, color: INK }}>Higher or Lower</span>
        <Serif size={40}>two Raptors, one hidden stat. Who&apos;s higher?</Serif>
        <div style={{ display: "flex", gap: 22, alignItems: "center", marginTop: 4 }}>
          {card("'18-19 · 58-24", "Kawhi Leonard")}
          <K size={18} color={LILAC}>vs</K>
          {card("'18-19 · 58-24", "Danny Green")}
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginLeft: 10 }}>
            <K size={15} color={SOFT}>Plus-minus</K>
            <span style={{ fontSize: 24, color: SOFT }}>per game</span>
          </div>
        </div>
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
