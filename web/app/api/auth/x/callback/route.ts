import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSession, exchangeCode, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = (await cookies()).get("pd_oauth")?.value;
  let saved: { v: string; s: string; n: string } | null = null;
  try { saved = raw ? JSON.parse(raw) : null; } catch { saved = null; }
  const next = saved?.n ?? "/play";
  const fail = (why: string) => { const r = NextResponse.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}auth=${why}`, req.url)); r.cookies.delete({ name: "pd_oauth", path: "/api/auth" }); return r; };
  if (url.searchParams.get("error")) return fail("cancelled");
  const code = url.searchParams.get("code"), state = url.searchParams.get("state");
  if (!saved || !code || state !== saved.s) return fail("expired");
  try {
    const me = await exchangeCode(code, saved.v);
    const s = await createSession(me);
    const res = NextResponse.redirect(new URL(next, req.url));
    res.cookies.set(SESSION_COOKIE, s.id, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: s.maxAge });
    res.cookies.delete({ name: "pd_oauth", path: "/api/auth" });
    return res;
  } catch {
    return fail("failed");
  }
}
