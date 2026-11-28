import { ImageResponse } from "next/og";
import { W, H, fonts } from "@/lib/cardkit";
import { MoodCard } from "@/lib/fanCard";
import { moodIndex } from "@/lib/fan";
import { db } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET() {
  const m = await moodIndex(db, 7);
  const week = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric" });
  return new ImageResponse(<MoodCard m={m} week={`Week of ${week}`} />, {
    width: W, height: H, fonts: await fonts(), emoji: "twemoji",
    headers: { "Cache-Control": "public, max-age=600, s-maxage=1800" },
  });
}
