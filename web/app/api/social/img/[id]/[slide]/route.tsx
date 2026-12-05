/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin } from "@/lib/ingest";
import { renderJpeg } from "@/lib/meta/render";
import type { Kind } from "@/lib/meta/build";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The JPEG Instagram and Facebook fetch for a queued post. The picture comes from the data
// stored with the post, so it always matches the caption. Public on purpose: Meta has to fetch it.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; slide: string }> }) {
  const { id, slide } = await params;
  const n = Number.parseInt(slide, 10) || 0;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const { data: row } = await admin().from("social_posts").select("kind, payload, slides").eq("id", id).maybeSingle();
  if (!row || n < 0 || n >= Math.max(1, Number((row as any).slides) || 1)) return new Response("Not found", { status: 404 });
  const jpg = await renderJpeg((row as any).kind as Kind, (row as any).payload, n);
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
}
