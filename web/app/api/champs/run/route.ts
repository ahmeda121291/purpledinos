import { NextResponse } from "next/server";
import { ANON_COOKIE, newAnon, whoAmI } from "@/lib/raptordle";
import { dayStats, recordRun } from "@/lib/champs/runs";

export const dynamic = "force-dynamic";

// Saves a finished run (the series is re-played here from the code, so a result can't be faked)
// and returns the day's numbers for daily runs.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const code = typeof b?.code === "string" ? b.code.slice(0, 80) : "";
  const me = await whoAmI();
  let anon = me.anon, setCookie = false;
  if (!anon) { anon = newAnon(); setCookie = true; }
  const client = me.member ? `m:${me.member.x_user_id}` : `a:${anon}`;
  try {
    const r = await recordRun(code, client);
    if ("error" in r) return NextResponse.json({ error: r.error }, { status: 400 });
    const stats = r.day ? await dayStats(r.day) : null;
    const res = NextResponse.json({ ok: true, stats }, { headers: { "Cache-Control": "no-store" } });
    if (setCookie && anon) res.cookies.set(ANON_COOKIE, anon, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 400 * 86400 });
    return res;
  } catch {
    return NextResponse.json({ ok: false, stats: null }, { status: 200 });
  }
}
