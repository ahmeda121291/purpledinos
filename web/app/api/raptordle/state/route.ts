import { NextResponse } from "next/server";
import { admin } from "@/lib/ingest";
import { adoptAnon, getState, whoAmI } from "@/lib/raptordle";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await whoAmI();
  // Signed in after playing anonymously today: their board comes with them.
  if (me.member && me.anon) await adoptAnon(admin(), me.member, me.anon);
  const s = await getState(me.member ? `m:${me.member.x_user_id}` : me.key, me.member);
  if (!s) return NextResponse.json({ error: "No puzzle today." }, { status: 404 });
  return NextResponse.json(s, { headers: { "Cache-Control": "no-store" } });
}
