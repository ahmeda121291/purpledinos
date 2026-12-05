import { renderJpeg } from "@/lib/meta/render";
import { SAMPLES } from "@/lib/meta/samples";
import { KIND_META, type Kind } from "@/lib/meta/build";

export const runtime = "nodejs";

// Sample images for the preview gallery. Fixed data, so they work on preview deployments.
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; slide: string }> }) {
  const { kind, slide } = await params;
  if (!(kind in KIND_META)) return new Response("Not found", { status: 404 });
  const jpg = await renderJpeg(kind as Kind, SAMPLES[kind as Kind].data, Number.parseInt(slide, 10) || 0);
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=300" } });
}
