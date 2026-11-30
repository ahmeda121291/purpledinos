/* eslint-disable @typescript-eslint/no-explicit-any */
import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, SOFT, MUTED, MONO, INK, LILAC } from "@/lib/cardkit";
import { getLatestGrades } from "@/lib/cards";
import { decodeMine } from "@/lib/myGrades";
import { teamName } from "@/lib/teams";

export const runtime = "nodejs";

const ORDER = ["A+", "A", "B+", "B", "C+", "C", "D", "F"];
const color = (g: string) => (ORDER.indexOf(g) <= 1 ? GOLD : ORDER.indexOf(g) <= 3 ? INK : ORDER.indexOf(g) <= 5 ? SOFT : "#E5484D");

// A fan's own report card for one game: their grade next to the Lab's and the fan consensus.
export async function GET(req: Request, { params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const mine = decodeMine(new URL(req.url).searchParams.get("v"));
  const g = await getLatestGrades(gameId);
  if (!g) return new Response("Not found", { status: 404 });
  const rows = (g.rows as any[]).filter((r) => mine[String(r.player_id)]).sort((a, b) => ORDER.indexOf(mine[String(a.player_id)]) - ORDER.indexOf(mine[String(b.player_id)])).slice(0, 8);
  const harsh = rows.filter((r) => r.lab && r.lab !== "INC" && ORDER.indexOf(mine[String(r.player_id)]) - ORDER.indexOf(r.lab) >= 2).length;
  const soft = rows.filter((r) => r.lab && r.lab !== "INC" && ORDER.indexOf(r.lab) - ORDER.indexOf(mine[String(r.player_id)]) >= 2).length;
  const verdict = !rows.length ? "No grades yet" : harsh > soft ? "Tougher than the numbers" : soft > harsh ? "Softer than the numbers" : "In sync with the Lab";
  const last = (n: string) => n.split(" ").slice(-1)[0];
  const two = rows.length > 4;
  return new ImageResponse(
    <Frame label="My report card">
      <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
          <span style={{ fontSize: 46, fontWeight: 800, letterSpacing: -2, color: INK }}>{`Raptors ${g.game.team_pts}–${g.game.opp_pts}`}</span>
          <Serif size={44}>{`${g.game.is_home ? "vs" : "at"} ${teamName(g.game.opponent_abbr)}`}</Serif>
        </div>
        <div style={{ display: "flex", marginTop: 4 }}><K size={17} color={MUTED}>{`${verdict.toUpperCase()} · MY GRADE / LAB${g.fanReady ? " / FANS" : ""}`}</K></div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 20 }}>
          {rows.map((r) => {
            const me = mine[String(r.player_id)];
            return (
              <div key={r.player_id} style={{ display: "flex", alignItems: "center", gap: 14, width: two ? 528 : 1072, padding: "10px 18px", borderRadius: 18, border: "1.5px solid rgba(243,238,230,.14)", background: "rgba(20,17,28,.8)" }}>
                <span style={{ fontSize: 46, fontWeight: 800, width: 74, color: color(me), letterSpacing: -2 }}>{me}</span>
                <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                  <span style={{ fontSize: 26, fontWeight: 700, color: INK }}>{two ? last(r.full_name) : r.full_name}</span>
                  <span style={{ fontFamily: MONO, fontSize: 15, color: MUTED }}>{`${r.pts} PTS · ${r.reb} REB · ${r.ast} AST`}</span>
                </div>
                <span style={{ fontFamily: MONO, fontSize: 20, color: LILAC }}>{r.lab === "INC" ? "INC" : r.lab ?? "–"}</span>
                {g.fanReady ? <span style={{ fontFamily: MONO, fontSize: 20, color: GOLD, width: 40, textAlign: "right" }}>{r.fan ?? ""}</span> : null}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", marginTop: 16 }}><K size={16} color={SOFT}>GRADE THEM YOURSELF · PURPLEDINOS.CA/GRADES</K></div>
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), emoji: "twemoji", headers: { "Cache-Control": "public, max-age=600, s-maxage=600" } },
  );
}
