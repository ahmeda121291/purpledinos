import { ImageResponse } from "next/og";
import { Frame, Serif, K, fonts, W, H, SOFT, GOLD } from "@/lib/cardkit";

export const size = { width: W, height: H };
export const contentType = "image/png";
export const alt = "Purple Dinos: Raptors basketball from the 6ix";

// The default share card for any page that doesn't have its own.
export default async function OG() {
  return new ImageResponse(
    (
      <Frame label="Purpledinos.ca">
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontWeight: 800, fontSize: 132, lineHeight: 0.9, letterSpacing: -6 }}>Raptors</div>
          <div style={{ display: "flex" }}><Serif size={92}>from the 6ix</Serif></div>
          <div style={{ display: "flex", fontSize: 30, color: SOFT, marginTop: 14, maxWidth: 900 }}>Stats Lab, Jurassic Park Grades, game previews and every season since 1995.</div>
          <div style={{ display: "flex", marginTop: 8 }}><K size={18} color={GOLD}>Here since the purple days</K></div>
        </div>
      </Frame>
    ),
    { ...size, fonts: await fonts() },
  );
}
