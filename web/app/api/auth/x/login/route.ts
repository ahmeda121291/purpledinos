import { NextResponse } from "next/server";
import { authConfigured, authorizeUrl, pkce } from "@/lib/auth";

export const dynamic = "force-dynamic";
const safeNext = (n: string | null) => (n && /^\/[a-z0-9/_\-?=&.%]*$/i.test(n) && !n.startsWith("//") ? n : "/play");

export async function GET(req: Request) {
  const next = safeNext(new URL(req.url).searchParams.get("next"));
  if (!authConfigured()) return NextResponse.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}auth=off`, req.url));
  const { verifier, challenge, state } = pkce();
  const res = NextResponse.redirect(authorizeUrl(state, challenge));
  res.cookies.set("pd_oauth", JSON.stringify({ v: verifier, s: state, n: next }), { httpOnly: true, secure: true, sameSite: "lax", path: "/api/auth", maxAge: 600 });
  return res;
}
