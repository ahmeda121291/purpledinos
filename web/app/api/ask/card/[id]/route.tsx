/* eslint-disable @typescript-eslint/no-explicit-any */
import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, SOFT, MUTED, MONO, INK } from "@/lib/cardkit";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const { data: q } = await db.from("v_lab_answers").select("*").eq("id", id).maybeSingle();
  if (!q?.answer) return new Response("Not found", { status: 404 });
  const a = q.answer as any;
  const rows = (a.rows as any[]) ?? [];
  return new ImageResponse(
    <Frame label="Ask the Lab">
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex" }}><Serif size={30} color={SOFT}>{`“${String(q.question).slice(0, 120)}”`}</Serif></div>
        <span style={{ fontSize: a.headline.length > 60 ? 50 : 60, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1.02, marginTop: 18, color: INK }}>{a.headline}</span>
        {rows.length ? (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 26, borderRadius: 22, border: "1.5px solid rgba(217,184,120,.4)", background: "rgba(20,17,28,.8)", padding: "6px 26px" }}>
            {rows.map((r, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderTop: i ? "1px solid rgba(243,238,230,.1)" : "none" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 24, fontWeight: 700 }}>{r.label}</span>
                  {r.note ? <span style={{ fontFamily: MONO, fontSize: 15, color: MUTED, letterSpacing: 1 }}>{String(r.note).toUpperCase()}</span> : null}
                </div>
                <span style={{ fontFamily: MONO, fontSize: 30, color: GOLD }}>{r.value}</span>
              </div>
            ))}
          </div>
        ) : a.detail ? <span style={{ fontSize: 28, color: SOFT, marginTop: 20, lineHeight: 1.35 }}>{a.detail}</span> : null}
        <div style={{ display: "flex", marginTop: 22 }}><K size={16} color={MUTED}>{`ASKED BY ${String(q.handle).startsWith("web") ? "A FAN" : "@" + String(q.handle).toUpperCase()} · RAPTORS BOX SCORES SINCE 1995–96 · ASK: @PURPLEDINOSTO LAB: …`}</K></div>
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
