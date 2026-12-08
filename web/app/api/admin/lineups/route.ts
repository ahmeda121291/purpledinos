/* eslint-disable @typescript-eslint/no-explicit-any */
// Ops: rebuild Raptors lineups from ESPN play-by-play (lib/lineups.ts).
//   ?all=1           every game this season (backfill); saves only games whose checks pass
//   ?date=YYYY-MM-DD one game; add &force=1 to save even if a check fails
//   ?dry=1           build and check, save nothing
//   ?probe=EVENT_ID  play types and a sample substitution from one ESPN game
// Token-protected like every admin route. On a preview deployment (behind Vercel's login) no token is needed.
import { admin, tokenOk } from "@/lib/ingest";
import { espnSummary, syncLineups } from "@/lib/lineups";
import { db as publicDb } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const preview = process.env.VERCEL_ENV === "preview";
  // Preview deployments may not carry the service key: then read with the public key and save nothing.
  let db: any, canWrite = true;
  try { db = admin(); } catch (e) { if (!preview) throw e; db = publicDb; canWrite = false; }
  if (!preview && !(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams;
  const probe = q.get("probe");
  if (probe) {
    const sum: any = await espnSummary(probe);
    const plays: any[] = sum?.plays ?? [];
    const types: Record<string, number> = {};
    for (const p of plays) types[String(p.type?.text)] = (types[String(p.type?.text)] ?? 0) + 1;
    const name = q.get("name");
    if (name) return Response.json(plays.filter((p) => String(p.text ?? "").includes(name)).map((p) => `Q${p.period?.number} ${p.clock?.displayValue} #${p.sequenceNumber} ${p.type?.text}: ${p.text}`));
    const sub = plays.find((p) => / enters the game for /i.test(String(p.text ?? "")));
    return Response.json({ plays: plays.length, types, sample: plays.slice(0, 3), sub, teams: sum?.boxscore?.teams?.map((t: any) => ({ team: t.team?.abbreviation, stats: t.statistics?.map((s: any) => [s.name, s.displayValue]) })) });
  }
  const out = await syncLineups(db, {
    all: q.get("all") === "1", dry: q.get("dry") === "1" || !canWrite, force: q.get("force") === "1", date: q.get("date") ?? undefined, budgetMs: 50000,
  });
  const results = q.get("rows") === "1" ? out : out.map(({ rows, ...r }: any) => r);
  return Response.json({ saved: canWrite, games: out.length, ok: out.filter((r) => r.ok).length, results });
}
