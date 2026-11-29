import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const h = (new URL(req.url).searchParams.get("h") ?? "").replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_]{1,15}$/.test(h)) return Response.json({ ok: false }, { status: 400 });
  const [{ data: app }, { data: member }] = await Promise.all([
    db.from("v_wire_status").select("*").eq("handle", h).maybeSingle(),
    db.from("v_wire_members").select("handle, lane").ilike("handle", h).maybeSingle(),
  ]);
  return Response.json({ ok: true, app, member });
}
