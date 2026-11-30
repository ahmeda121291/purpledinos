import { NextResponse } from "next/server";
import { ANON_COOKIE, getState, makeGuess, newAnon, whoAmI } from "@/lib/raptordle";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const playerId = Number(b?.player_id);
  if (!Number.isFinite(playerId)) return NextResponse.json({ error: "Pick a Raptor from the list." }, { status: 400 });
  const me = await whoAmI();
  // First guess from a browser we haven't seen: give it an id so the board survives a refresh.
  let anon = me.anon, setCookie = false;
  if (!me.member && !anon) { anon = newAnon(); setCookie = true; }
  const key = me.member ? `m:${me.member.x_user_id}` : `a:${anon}`;
  const r = await makeGuess(key, me.member, playerId);
  const state = await getState(key, me.member);
  const res = NextResponse.json({ ...(r.error ? { error: r.error } : {}), state }, { status: r.error ? 400 : 200 });
  if (setCookie && anon) res.cookies.set(ANON_COOKIE, anon, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 400 * 86400 });
  return res;
}
