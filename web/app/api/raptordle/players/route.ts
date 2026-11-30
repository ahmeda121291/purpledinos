import { admin } from "@/lib/ingest";

export const dynamic = "force-dynamic"; // cached at the edge by the header below

// Every Raptor since 1995, for the guess box. Names and ids only.
export async function GET() {
  const { data } = await admin().from("raptordle_players").select("player_id, full_name").order("full_name");
  return Response.json(((data as { player_id: number; full_name: string }[]) ?? []).map((p) => [p.player_id, p.full_name]), { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
