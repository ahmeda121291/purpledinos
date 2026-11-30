/* eslint-disable @typescript-eslint/no-explicit-any */
import { ImageResponse } from "next/og";
import { W, H, fonts } from "@/lib/cardkit";
import { FanCard, FanCardTall, FAN_FORMATS, avatarData, type FanFormat } from "@/lib/fanCard";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

// ?f=wide (default, 1200x675) | square (1080x1080) | story (1080x1920); ?dl=1 downloads.
export async function GET(req: Request, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const h = decodeURIComponent(handle).replace(/^@/, "").toLowerCase();
  const { data } = await db.from("v_fan").select("handle, display_handle, name, avatar_url, result").eq("handle", h).maybeSingle();
  if (!data?.result) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const f = (q.get("f") ?? "wide") as FanFormat;
  const format: FanFormat = f in FAN_FORMATS ? f : "wide";
  const avatar = await avatarData(data.avatar_url);
  const shown = data.display_handle ?? data.handle;
  const el = format === "wide"
    ? <FanCard r={data.result} handle={shown} name={data.name} avatar={avatar} />
    : <FanCardTall r={data.result} handle={shown} name={data.name} avatar={avatar} format={format} />;
  const headers: Record<string, string> = { "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" };
  if (q.get("dl")) headers["Content-Disposition"] = `attachment; filename="raptors-fan-diagnosis-${data.handle}-${format}.png"`;
  return new ImageResponse(el, {
    width: format === "wide" ? W : FAN_FORMATS[format].w, height: format === "wide" ? H : FAN_FORMATS[format].h,
    fonts: await fonts(), emoji: "twemoji", headers,
  });
}
