import { ImageResponse } from "next/og";
import { fonts } from "@/lib/cardkit";
import { getPack, PackImage, FORMATS, SLOTS, type PackFormat, type PackSlot } from "@/lib/pack";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

// Always-fresh links: /pack/lineups.png, /pack/lineups-story.png, /pack/lineups-wide.png
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const m = decodeURIComponent(file).match(/^([a-z]+)(?:-(post|story|wide))?\.png$/);
  if (!m || !SLOTS.includes(m[1] as PackSlot)) return new Response("Not found", { status: 404 });
  const slot = m[1] as PackSlot, f = (m[2] ?? "post") as PackFormat;
  const card = (await getPack(db)).find((c) => c.slot === slot);
  if (!card) return new Response("This card isn't in today's pack", { status: 404 });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const dl = new URL(req.url).searchParams.has("dl");
  return new ImageResponse(<PackImage card={card} f={f} />, {
    width: FORMATS[f].w, height: FORMATS[f].h, fonts: await fonts(), emoji: "twemoji",
    headers: {
      "Cache-Control": "public, max-age=600, s-maxage=900, stale-while-revalidate=3600",
      ...(dl ? { "Content-Disposition": `attachment; filename="6ix-pack-${slot}-${f}-${today}.png"` } : {}),
    },
  });
}
