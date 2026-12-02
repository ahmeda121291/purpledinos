/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin } from "@/lib/ingest";
import { getMember, isAdmin } from "@/lib/auth";
import { draftFor, logPosted } from "@/lib/engage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST {action:"draft", id, source} -> three drafts for that post (cached per post).
// POST {action:"log", id, handle, kind, text} -> record that a person posted it on X by hand.
// Nothing here posts to X.
export async function POST(req: Request) {
  if (!(await isAdmin(await getMember()))) return new Response("Unauthorized", { status: 401 });
  const b: any = await req.json().catch(() => ({}));
  const db = admin();
  const id = String(b.id ?? "");
  if (!/^\d{5,25}$/.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  if (b.action === "draft") {
    const table = b.source === "highlights" ? "highlights" : "feed_posts";
    const { data: p } = await db.from(table).select("id, handle, text").eq("id", id).maybeSingle();
    if (!p) return Response.json({ error: "post not found" }, { status: 404 });
    try {
      const drafts = await draftFor(db, { id, source: table === "highlights" ? "highlights" : "feed", handle: p.handle ?? "", text: p.text ?? "" });
      return Response.json({ drafts });
    } catch (e: any) {
      return Response.json({ error: String(e?.message ?? e).slice(0, 160) }, { status: 502 });
    }
  }
  if (b.action === "log") {
    const kind = b.kind === "quote" ? "quote" : "reply";
    const { error } = await logPosted(db, { post_id: id, handle: String(b.handle ?? "").slice(0, 40), kind, text: String(b.text ?? "").slice(0, 400) });
    return Response.json({ ok: !error });
  }
  return Response.json({ error: "unknown action" }, { status: 400 });
}
