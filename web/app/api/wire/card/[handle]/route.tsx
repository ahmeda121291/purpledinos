/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { W, H, fonts, Frame, K, Serif, GOLD, SOFT, MUTED, MONO } from "@/lib/cardkit";
import { avatarData } from "@/lib/fanCard";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }) {
  const h = decodeURIComponent((await params).handle).replace(/^@/, "").toLowerCase();
  const { data: m } = await db.from("v_wire_members").select("*").ilike("handle", h).maybeSingle();
  if (!m) return new Response("Not on the Wire", { status: 404 });
  const { data: app } = await db.from("v_wire_status").select("summary, stats").eq("handle", h).maybeSingle();
  const avatar = await avatarData(m.avatar_url);
  const featured = m.lane === "writers";
  return new ImageResponse(
    <Frame label={featured ? "Featured on the Wire" : "On the Wire"}>
      <div style={{ display: "flex", alignItems: "center", gap: 56 }}>
        {avatar ? <img src={avatar} width={260} height={260} style={{ borderRadius: 130, border: `6px solid ${GOLD}` }} alt="" /> : <div style={{ display: "flex", width: 260, height: 260, borderRadius: 130, border: `6px solid ${GOLD}`, alignItems: "center", justifyContent: "center", fontSize: 110, fontWeight: 800 }}>{h[0].toUpperCase()}</div>}
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <span style={{ fontFamily: MONO, fontSize: 40, color: GOLD }}>@{m.handle}</span>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 10 }}>
            <span style={{ fontSize: 88, fontWeight: 800, letterSpacing: -4, lineHeight: 0.95 }}>{featured ? "Featured" : "Now on"}</span>
            <Serif size={88}>{featured ? "on the Wire" : "the Wire"}</Serif>
          </div>
          {app?.summary ? <span style={{ fontSize: 30, color: SOFT, marginTop: 20, lineHeight: 1.3 }}>{app.summary}</span> : null}
          <div style={{ display: "flex", marginTop: 22 }}><K size={18} color={MUTED}>{app?.stats?.per_week ? `${app.stats.per_week} Raptors posts a week · purpledinos.ca/feed` : "Raptors Twitter, curated · purpledinos.ca/feed"}</K></div>
        </div>
      </div>
    </Frame>,
    { width: W, height: H, fonts: await fonts(), headers: { "Cache-Control": "public, max-age=600, s-maxage=3600" } },
  );
}
