import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, SOFT, INK } from "@/lib/cardkit";

export const runtime = "nodejs";
export const revalidate = 86400;

// The share image for /raptordle. Never shows anything about the answer.
const EX = "#3E9B5C", CL = "#C8922E", MISS = "rgba(243,238,230,.08)";
const GRID = [[MISS, CL, MISS, MISS, CL, MISS], [CL, EX, MISS, CL, EX, MISS], [EX, EX, CL, EX, EX, CL], [EX, EX, EX, EX, EX, EX]];

export async function GET() {
  return new ImageResponse(
    <Frame label="Daily game">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, width: 560 }}>
          <span style={{ fontSize: 104, fontWeight: 800, letterSpacing: -5, lineHeight: 0.9, color: INK }}>Raptordle</span>
          <Serif size={50}>one mystery Raptor a day</Serif>
          <span style={{ fontSize: 27, color: SOFT, lineHeight: 1.3, marginTop: 8 }}>Guess him from his numbers as a Raptor. Eight tries. Every Raptor since 1995.</span>
          <div style={{ display: "flex", marginTop: 10 }}><K size={18} color={GOLD}>New puzzle every midnight</K></div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {GRID.map((row, i) => (
            <div key={i} style={{ display: "flex", gap: 10 }}>
              {row.map((c, j) => <div key={j} style={{ display: "flex", width: 62, height: 62, borderRadius: 14, background: c, border: c === MISS ? "1.5px solid rgba(243,238,230,.14)" : "0" }} />)}
            </div>
          ))}
        </div>
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
