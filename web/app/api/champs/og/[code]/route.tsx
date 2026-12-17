import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, SOFT, INK, LILAC, fallbackCard } from "@/lib/cardkit";
import { SLOTS, decode, play, short, validRun } from "@/lib/champs/engine";

export const runtime = "nodejs";

// The card for one shared result: the series line, the five, and each game as a box.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = decode(code);
  if (!r || !validRun(r.seed, r.five)) return fallbackCard();
  const s = play(r.seed, r.five);
  return new ImageResponse(
    <Frame label="Beat the '19 Champs">
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <span style={{ fontSize: 84, fontWeight: 800, letterSpacing: -4, lineHeight: 0.9, color: INK }}>{s.line}</span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {s.games.map((g) => (
            <div key={g.n} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: 118, height: 70, borderRadius: 14,
              background: g.won ? "rgba(107,63,212,.55)" : "rgba(243,238,230,.07)", border: g.won ? "2px solid #9A72F5" : "2px solid rgba(243,238,230,.14)" }}>
              <span style={{ fontFamily: "JetBrains Mono", fontSize: 15, color: g.won ? INK : SOFT }}>G{g.n} {g.won ? "W" : "L"}</span>
              <span style={{ fontSize: 24, fontWeight: 800, color: INK }}>{g.you}-{g.them}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {r.five.map((x) => (
            <div key={x.slot} style={{ display: "flex", flexDirection: "column", gap: 6, width: 206, padding: "14px 16px", borderRadius: 18, border: "1.5px solid rgba(217,184,120,.5)", background: "rgba(217,184,120,.06)" }}>
              <K size={14} color={GOLD}>{SLOTS[x.slot]}</K>
              <span style={{ fontSize: 27, fontWeight: 800, color: INK, lineHeight: 1 }}>{x.p.name.split(" ").slice(-1)[0]}</span>
              <span style={{ fontSize: 20, color: SOFT }}>{short(x.p.season)}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <K size={16} color={LILAC}>Series MVP</K>
          <span style={{ fontSize: 26, color: SOFT }}>{s.mvp.name}, {s.mvp.ppg} a game</span>
          <Serif size={30}>· can your five do better?</Serif>
        </div>
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable" } },
  );
}
