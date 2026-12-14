/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin } from "@/lib/ingest";

export const dynamic = "force-dynamic";

// Ahmed's latest Raptors posts from his personal X, for the footer's "From Ahmed" strip.
// Empty list when the database can't be read (e.g. a preview without the server key).
export async function GET() {
  let posts: { id: string; text: string; at: string }[] = [];
  try {
    const { data } = await admin().from("owner_posts").select("id, text, created_at").eq("hidden", false)
      .order("created_at", { ascending: false }).limit(3);
    posts = ((data as any[]) ?? []).map((p) => ({ id: p.id, text: p.text, at: p.created_at }));
  } catch { /* static fallback */ }
  return Response.json({ posts }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
