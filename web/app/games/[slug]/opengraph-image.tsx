/* eslint-disable @typescript-eslint/no-explicit-any */
import { ImageResponse } from "next/og";
import { W, H, GOLD, MUTED, SOFT, INK, LILAC, MONO, fonts, K, Serif, Frame } from "@/lib/cardkit";
import { getGamePage, shortDay } from "@/lib/game";

export const runtime = "nodejs";
export const size = { width: W, height: H };
export const contentType = "image/png";
export const revalidate = 3600;

// The link preview for a game page: final score plus the Lab's top three grades.
export default async function OG({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getGamePage(slug);
  if (!p) return new ImageResponse(<Frame label="Game"><K>Purple Dinos</K></Frame>, { ...size, fonts: await fonts() });
  const top = p.box.filter((r: any) => r.lab && r.lab !== "INC").sort((a: any, b: any) => Number(b.lab_score) - Number(a.lab_score)).slice(0, 3);
  return new ImageResponse(
    <Frame label={`Final · ${shortDay(p.game.game_date)}`}>
      <div style={{ display: "flex", flexDirection: "column", gap: 26, width: "100%" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20, flexWrap: "wrap" }}>
          <span style={{ fontSize: 84, fontWeight: 800, letterSpacing: -3, lineHeight: 0.95, color: INK }}>{`Raptors ${p.game.team_pts}`}</span>
          <Serif size={84}>{`${p.oppName} ${p.game.opp_pts}`}</Serif>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: SOFT }}>{`${p.won ? "Win" : "Loss"} · ${p.game.is_home ? "home" : "road"} · record ${p.ctx.w}-${p.ctx.l}`}</div>
        <div style={{ display: "flex", gap: 22 }}>
          {top.map((r: any) => (
            <div key={r.player_id} style={{ display: "flex", alignItems: "center", gap: 16, padding: "16px 20px", borderRadius: 20, border: "1px solid rgba(243,238,230,.18)" }}>
              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 74, height: 60, borderRadius: 14, background: "rgba(107,63,212,.35)", border: `2px solid ${LILAC}`, fontSize: 32, fontWeight: 800, color: "#fff" }}>{r.lab}</span>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 26, fontWeight: 700, color: INK }}>{String(r.full_name).split(" ").slice(-1)[0]}</span>
                <span style={{ fontFamily: MONO, fontSize: 20, color: MUTED }}>{`${r.pts} PTS · ${r.reb} REB · ${r.ast} AST`}</span>
              </div>
            </div>
          ))}
        </div>
        <K size={18} color={GOLD}>Box score · Lab and fan grades · what decided it</K>
      </div>
    </Frame>,
    { ...size, fonts: await fonts() },
  );
}
