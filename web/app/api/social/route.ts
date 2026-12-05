/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin } from "@/lib/ingest";
import { teaser } from "@/lib/socials";

export const dynamic = "force-dynamic";

// The latest thing each of our accounts posted, for the footer's social dock.
// Our own captions only. Empty object when the database can't be read (e.g. previews).
export async function GET() {
  const out: Record<string, { line: string; at: string }> = {};
  try {
    const db = admin();
    const [x, ig, fb] = await Promise.all([
      db.from("x_posts").select("caption, posted_at").eq("status", "posted").not("posted_at", "is", null).order("posted_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("social_posts").select("caption, posted_at").eq("platform", "ig").eq("status", "posted").not("posted_at", "is", null).order("posted_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("social_posts").select("caption, posted_at").eq("platform", "fb").eq("status", "posted").not("posted_at", "is", null).order("posted_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    for (const [k, r] of [["x", x], ["ig", ig], ["fb", fb]] as [string, any][]) {
      const d = r?.data;
      if (d?.posted_at && teaser(d.caption)) out[k] = { line: teaser(d.caption), at: d.posted_at };
    }
  } catch { /* fall back to the static dock */ }
  return Response.json(out, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
