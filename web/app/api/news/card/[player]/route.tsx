/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, INK, SOFT, fallbackCard } from "@/lib/cardkit";
import { db } from "@/lib/supabase";
import { playerImpact } from "@/lib/news";

export const runtime = "nodejs";
export const revalidate = 3600;

// The "what it means" card from the home page's news lead: one Raptor, one number from our box scores.
// The text is always computed here from the player's name, never taken from the link, so the card
// can only ever say what our own numbers say.
export async function GET(_req: Request, { params }: { params: Promise<{ player: string }> }) {
  const player = decodeURIComponent((await params).player).slice(0, 60);
  if (!/^[A-Za-zÀ-ÿ.'’ -]{3,60}$/.test(player)) return fallbackCard();
  const [line, { data: idRow }] = await Promise.all([
    playerImpact(db, player).catch(() => null),
    db.from("v_player_gamelog").select("player_id").eq("full_name", player).limit(1),
  ]);
  if (!line) return fallbackCard();
  const id = (idRow as any[])?.[0]?.player_id;
  let face: string | null = null;
  if (id) {
    try {
      const r = await fetch(`https://cdn.nba.com/headshots/nba/latest/1040x760/${id}.png`, { signal: AbortSignal.timeout(3000) });
      if (r.ok) face = `data:image/png;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
    } catch { /* no photo, card still works */ }
  }
  return new ImageResponse(
    <Frame label="What it means">
      <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1 }}>
          <K size={18} color={GOLD}>{player}</K>
          <span style={{ fontSize: line.length > 80 ? 54 : 64, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05, color: INK }}>{line}</span>
          <div style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
            <Serif size={34}>from our own box scores</Serif>
            <span style={{ fontSize: 22, color: SOFT }}>· this season</span>
          </div>
        </div>
        {face ? <img src={face} width={360} height={263} style={{ objectFit: "cover" }} alt="" /> : null}
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=1800, s-maxage=3600" } },
  );
}
