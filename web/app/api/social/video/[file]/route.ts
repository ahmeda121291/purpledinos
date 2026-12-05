import { releaseUrl } from "@/lib/video/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The MP4 Instagram and Facebook fetch for a Reel, served from our own domain. The file lives in the
// repo's "videos" release; this streams it through so Meta never has to follow a redirect.
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^[a-z0-9-]+\.mp4$/.test(file)) return new Response("Not found", { status: 404 });
  const up = await fetch(releaseUrl(file), { redirect: "follow", cache: "no-store" });
  if (!up.ok || !up.body) return new Response("Not found", { status: 404 });
  const headers: Record<string, string> = { "Content-Type": "video/mp4", "Cache-Control": "public, max-age=86400" };
  const len = up.headers.get("content-length");
  if (len) headers["Content-Length"] = len;
  return new Response(up.body, { headers });
}
