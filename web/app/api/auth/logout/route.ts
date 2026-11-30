import { NextResponse } from "next/server";
import { endSession, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await endSession();
  // Back to the page they signed out from (same site only).
  let back = "/play";
  try { const r = new URL(req.headers.get("referer") ?? ""); if (r.host === new URL(req.url).host) back = r.pathname; } catch { /* no referer */ }
  const res = NextResponse.redirect(new URL(back, req.url), 303);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
