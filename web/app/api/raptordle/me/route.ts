import { admin } from "@/lib/ingest";
import { cleanName, whoAmI } from "@/lib/raptordle";

export const dynamic = "force-dynamic";

// Settings for a signed-in player: X players opt in to being tagged; email players can rename.
export async function POST(req: Request) {
  const me = await whoAmI();
  if (!me.member) return Response.json({ error: "Sign in first." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  if (typeof b?.tag_ok === "boolean" && me.member.kind === "x") patch.tag_ok = b.tag_ok;
  if (typeof b?.display_name === "string" && me.member.kind === "email") {
    const c = cleanName(b.display_name);
    if ("error" in c) return Response.json({ error: c.error }, { status: 400 });
    patch.display_name = c.name;
  }
  if (!Object.keys(patch).length) return Response.json({ ok: true });
  await admin().from("members").update(patch).eq("x_user_id", me.member.x_user_id);
  return Response.json({ ok: true, ...patch });
}
