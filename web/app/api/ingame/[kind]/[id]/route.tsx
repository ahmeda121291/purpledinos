/* eslint-disable @typescript-eslint/no-explicit-any */
import { ImageResponse } from "next/og";
import { admin } from "@/lib/ingest";
import { W, H, GOLD, INK, MUTED, SOFT, LILAC, PURPLE, MONO, fonts, K, Serif, Frame } from "@/lib/cardkit";

export const runtime = "nodejs";

const gradeColor = (g: string) => (g.startsWith("A") ? GOLD : g.startsWith("B") ? INK : g.startsWith("C") ? SOFT : LILAC);

function Score({ s, opp, sub, compact = false }: { s: any; opp: string; sub: string; compact?: boolean }) {
  const lead = s.tor - s.opp;
  // Narrow column: one team per line so names and scores never collide.
  if (compact) return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <K size={16} color={MUTED}>{sub}</K>
      {[["Raptors", s.tor, lead >= 0 ? GOLD : INK], [opp, s.opp, lead < 0 ? LILAC : INK]].map(([name, pts, col]) => (
        <div key={String(name)} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", width: 400 }}>
          <span style={{ fontWeight: 800, fontSize: 46, letterSpacing: -1.8 }}>{String(name)}</span>
          <span style={{ fontFamily: MONO, fontSize: 58, color: String(col) }}>{String(pts)}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <K size={16} color={MUTED}>{sub}</K>
      <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 6 }}>
        <span style={{ fontWeight: 800, fontSize: 64, letterSpacing: -2.5 }}>Raptors</span>
        <span style={{ fontFamily: MONO, fontSize: 72, color: lead >= 0 ? GOLD : INK }}>{s.tor}</span>
        <span style={{ fontFamily: MONO, fontSize: 40, color: MUTED }}>–</span>
        <span style={{ fontFamily: MONO, fontSize: 72, color: lead < 0 ? LILAC : INK }}>{s.opp}</span>
        <Serif size={52}>{opp}</Serif>
      </div>
    </div>
  );
}

function half(d: any) {
  return (
    <Frame label="Halftime">
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <Score s={d.score} opp={d.oppName} sub="First half" />
        <div style={{ display: "flex", gap: 16 }}>
          {(d.top as any[]).map((p) => (
            <div key={p.name} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "18px 22px", borderRadius: 22, border: "1.5px solid rgba(243,238,230,.14)", background: "rgba(20,17,28,.8)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 26, fontWeight: 800 }}>{p.name.split(" ").slice(1).join(" ") || p.name}</span>
                <span style={{ fontFamily: MONO, fontSize: 40, color: gradeColor(p.grade) }}>{p.grade}</span>
              </div>
              <span style={{ fontFamily: MONO, fontSize: 19, color: SOFT, marginTop: 8 }}>{`${p.pts} PTS · ${p.reb} REB · ${p.ast} AST`}</span>
              <span style={{ fontFamily: MONO, fontSize: 16, color: MUTED, marginTop: 4 }}>{`${p.fgm}/${p.fga} FG · ${p.min} MIN`}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "14px 22px", borderRadius: 18, border: "1.5px solid rgba(217,184,120,.45)", background: "rgba(217,184,120,.07)" }}>
            <K size={13}>On pace</K>
            <span style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{`${d.leader.name.split(" ").slice(1).join(" ") || d.leader.name}: ${d.leader.pts} at the half, on pace for ${d.leader.pts * 2}`}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "14px 22px", borderRadius: 18, border: "1.5px solid rgba(185,164,240,.45)", background: "rgba(107,63,212,.12)" }}>
            <K size={13} color={LILAC}>The stat deciding it</K>
            <span style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{d.stat}</span>
          </div>
        </div>
        <span style={{ fontFamily: MONO, fontSize: 14, color: MUTED, letterSpacing: 1.5 }}>LAB GRADES FOR THE FIRST HALF · PER MINUTE PLAYED</span>
      </div>
    </Frame>
  );
}

function q3(d: any) {
  const v = d.vibe, c = v.score >= 70 ? GOLD : v.score >= 45 ? LILAC : v.score >= 25 ? "#8C8CB8" : "#6E7390";
  const delta = v.morning != null ? v.score - v.morning : null;
  return (
    <Frame label="Vibe Check · After three">
      <div style={{ display: "flex", gap: 56, alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 520 }}>
          <K size={18}>Raptors Twitter, live</K>
          <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 4 }}>
            <span style={{ fontFamily: MONO, fontSize: 168, lineHeight: 0.95, color: c }}>{v.score}</span>
            <span style={{ fontFamily: MONO, fontSize: 34, color: MUTED }}>/100</span>
          </div>
          {delta ? <div style={{ display: "flex", fontFamily: MONO, fontSize: 20, color: delta > 0 ? GOLD : LILAC, letterSpacing: 1.5 }}>{`${delta > 0 ? "+" : "−"}${Math.abs(delta)} SINCE THIS MORNING`}</div> : null}
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 16 }}>
            <span style={{ fontSize: v.label.length > 16 ? 44 : 54, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }}>{v.label}</span>
            <span style={{ fontSize: 46, lineHeight: 1 }}>{v.emoji}</span>
          </div>
          <div style={{ display: "flex", position: "relative", height: 12, borderRadius: 6, background: "rgba(243,238,230,.09)", marginTop: 24 }}>
            <div style={{ display: "flex", width: `${Math.max(3, v.score)}%`, height: 12, borderRadius: 6, background: `linear-gradient(90deg, #3B2A7A, ${PURPLE}, ${c})` }} />
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 22 }}>
          <Score s={d.score} opp={d.oppName} sub="After three quarters" compact />
          {v.line ? <span style={{ fontSize: 28, lineHeight: 1.3, color: SOFT }}>{v.line}</span> : null}
          <span style={{ fontFamily: MONO, fontSize: 14, color: MUTED, letterSpacing: 1.5 }}>{`READ FROM ${v.posts} FAN POSTS SINCE TIP-OFF`}</span>
        </div>
      </div>
    </Frame>
  );
}

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (kind !== "half" && kind !== "q3vibe") return new Response("Not found", { status: 404 });
  const { data } = await admin().from("x_posts").select("payload").eq("dedupe_key", `${kind}:${id}`).maybeSingle();
  const d: any = data?.payload;
  if (!d?.score) return new Response("Not found", { status: 404 });
  return new ImageResponse(kind === "half" ? half(d) : q3(d), { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=600" } });
}
