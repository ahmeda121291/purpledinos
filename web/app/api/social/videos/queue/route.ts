/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin } from "@/lib/ingest";
import { checkRendered } from "@/lib/video/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Read by the "Render videos" GitHub workflow: the Reels waiting to be rendered. Public on purpose
// (the props are box-score numbers that are already on the site); it never exposes anything else.
export async function GET() {
  const { data: mode } = await admin().from("app_settings").select("value").eq("key", "video_mode").maybeSingle();
  if (!["preview", "live"].includes((mode as any)?.value)) return Response.json({ jobs: [] });
  await checkRendered(admin()).catch(() => null); // so an uploaded file isn't rendered twice
  const { data } = await admin().from("social_videos").select("comp, file, props").eq("status", "queued").order("created_at").limit(5);
  return Response.json({ jobs: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}
