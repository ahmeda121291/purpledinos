import { NextResponse } from "next/server";
import { endSession, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await endSession();
  const res = NextResponse.redirect(new URL("/play", req.url), 303);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
