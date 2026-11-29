import { ImageResponse } from "next/og";
import { fonts } from "@/lib/cardkit";
import { PreviewCard, PREVIEW_CARDS, PW, PH, type PreviewCardKind } from "@/lib/previewCards";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ date: string; kind: string }> }) {
  const { date, kind } = await params;
  const k = kind.replace(/\.png$/, "") as PreviewCardKind;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !PREVIEW_CARDS.includes(k)) return new Response("Not found", { status: 404 });
  const { data: pv } = await db.from("v_previews").select("*").eq("game_date", date).maybeSingle();
  if (!pv?.content || !pv?.facts) return new Response("Not found", { status: 404 });
  const dl = new URL(req.url).searchParams.has("dl");
  return new ImageResponse(<PreviewCard kind={k} pv={pv} />, {
    width: PW, height: PH, fonts: await fonts(), emoji: "twemoji",
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600",
      ...(dl ? { "Content-Disposition": `attachment; filename="raptors-${pv.opponent?.toLowerCase().replace(/\s+/g, "-") ?? "preview"}-${k}-${date}.png"` } : {}),
    },
  });
}
