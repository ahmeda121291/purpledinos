import { NextResponse } from "next/server";
import { dayStats } from "@/lib/hl/runs";
import { torontoDay } from "@/lib/hl/engine";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("day");
  const day = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : torontoDay();
  try {
    return NextResponse.json(await dayStats(day), { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ day, runs: 0, best: null, avg: null, hist: [] });
  }
}
