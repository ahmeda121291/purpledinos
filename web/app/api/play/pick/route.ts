import { admin } from "@/lib/ingest";
import { getMember } from "@/lib/auth";
import { savePick } from "@/lib/play";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const m = await getMember();
  if (!m) return Response.json({ ok: false, error: "Sign in with X to make picks." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const r = await savePick(admin(), m.x_user_id, String(b?.game_date ?? ""), String(b?.pick_id ?? ""), String(b?.call ?? ""));
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
