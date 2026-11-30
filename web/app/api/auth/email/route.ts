import { NextResponse } from "next/server";
import { finishEmailLogin, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Email sign-in, step 2: the link from the email (good for 30 minutes).
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("t") ?? "";
  const s = t.length >= 20 ? await finishEmailLogin(t) : null;
  if (!s) return NextResponse.redirect(new URL("/raptordle?auth=expired", req.url));
  const res = NextResponse.redirect(new URL(s.next || "/raptordle", req.url));
  res.cookies.set(SESSION_COOKIE, s.id, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: s.maxAge });
  return res;
}
