import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, SOFT, INK, fallbackCard } from "@/lib/cardkit";
import { STATS, dayNo, dayOf, decode, extend, fmt, short, val, type Round } from "@/lib/hl/engine";

export const runtime = "nodejs";

// The card for one shared result: the streak, a box per round, and the round that ended it.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = decode(code);
  if (!r) return fallbackCard();
  let rs: Round[] = [];
  for (let i = 0; i <= r.streak; i++) rs = extend(r.seed, rs);
  const m = rs[r.streak];
  const boxes = Math.min(r.streak, 30);
  const side = (k: "a" | "b") => {
    const p = m[k], win = m.answer === k;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 4, width: 300, padding: "14px 18px", borderRadius: 18, border: `2px solid ${win ? "#7FD69A" : "rgba(243,238,230,.16)"}` }}>
        <K size={14} color={GOLD}>{short(p.season)}</K>
        <span style={{ fontSize: 28, fontWeight: 800, color: INK, lineHeight: 1 }}>{p.name}</span>
        <span style={{ fontFamily: "JetBrains Mono", fontSize: 34, color: win ? "#7FD69A" : SOFT }}>{fmt(val(p, m.stat)!, m.stat)}</span>
      </div>
    );
  };
  return new ImageResponse(
    <Frame label={r.seed.startsWith("d") ? `Higher or Lower #${dayNo(dayOf(r.seed))}` : "Higher or Lower"}>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <span style={{ fontSize: 100, fontWeight: 800, letterSpacing: -5, lineHeight: 0.9, color: INK }}>Streak: {r.streak}</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxWidth: 1000 }}>
          {Array.from({ length: boxes }, (_, i) => <div key={i} style={{ width: 26, height: 26, borderRadius: 6, background: "#6B3FD4" }} />)}
          {r.streak > 30 ? <span style={{ fontSize: 22, color: SOFT }}>+{r.streak - 30}</span> : null}
          <div style={{ width: 26, height: 26, borderRadius: 6, background: "rgba(243,238,230,.14)", border: "2px solid #F08A7E" }} />
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, width: 220 }}>
            <K size={14} color={SOFT}>Out on</K>
            <span style={{ fontSize: 26, color: INK, fontWeight: 600 }}>{m.dir === "hi" ? "Higher" : "Lower"}: {STATS[m.stat].label}</span>
          </div>
          {side("a")}{side("b")}
        </div>
        <Serif size={32}>how long can your streak go?</Serif>
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable" } },
  );
}
