/* eslint-disable @typescript-eslint/no-explicit-any */
import { ImageResponse } from "next/og";
import { W, H, fonts } from "@/lib/cardkit";
import { FanCard, avatarData } from "@/lib/fanCard";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const h = decodeURIComponent(handle).replace(/^@/, "").toLowerCase();
  const { data } = await db.from("v_fan").select("handle, display_handle, name, avatar_url, result").eq("handle", h).maybeSingle();
  if (!data?.result) return new Response("Not found", { status: 404 });
  const avatar = await avatarData(data.avatar_url);
  return new ImageResponse(<FanCard r={data.result} handle={data.display_handle ?? data.handle} name={data.name} avatar={avatar} />, {
    width: W, height: H, fonts: await fonts(), emoji: "twemoji",
    headers: { "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
