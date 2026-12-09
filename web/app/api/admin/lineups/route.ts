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
  // Side by side with the NBA's own numbers for the games both cover (through Nov 27).
  if (q.get("compare") === "1") {
    const res = await syncLineups(db, { all: true, dry: true, budgetMs: 55000 });
    const until = q.get("until") ?? "2026-11-27";
    const size = Number(q.get("size") ?? "5");
    const agg = new Map<string, any>();
    for (const g of res) {
      if (!g.rows || g.date > until) continue;
      for (const r of g.rows) {
        if (r.group_size !== size) continue;
        const a = agg.get(r.group_id) ?? { name: r.player_names.join(", "), sec: 0, pf: 0, pa: 0, ptsF: 0, ptsA: 0 };
        a.sec += r.seconds; a.pf += r.poss_for; a.pa += r.poss_against; a.ptsF += r.pts_for; a.ptsA += r.pts_against;
        agg.set(r.group_id, a);
      }
    }
    const { data: nbaRows } = await publicDb.from("lineups").select("group_id, minutes, possessions, off_rtg, def_rtg, net_rtg").eq("season_id", "2026-27").eq("group_size", size).order("minutes", { ascending: false }).limit(Number(q.get("n") ?? "15"));
    const r1 = (x: number) => Math.round(x * 10) / 10;
    return Response.json(((nbaRows as any[]) ?? []).map((n) => {
      const e = agg.get(n.group_id);
      return { unit: e?.name ?? n.group_id, nba: [Number(n.minutes), Number(n.possessions), Number(n.off_rtg), Number(n.def_rtg), Number(n.net_rtg)],
        espn: e ? [r1(e.sec / 60), Math.round((e.pf + e.pa) / 2), r1(200 * e.ptsF / (e.pf + e.pa)), r1(200 * e.ptsA / (e.pf + e.pa)), r1(200 * (e.ptsF - e.ptsA) / (e.pf + e.pa))] : null };
    }));
  }
  const out = await syncLineups(db, {
    all: q.get("all") === "1", dry: q.get("dry") === "1" || !canWrite, force: q.get("force") === "1", date: q.get("date") ?? undefined, budgetMs: 50000,
  });
  const results = q.get("rows") === "1" ? out : out.map(({ rows, ...r }: any) => r);
  return Response.json({ saved: canWrite, games: out.length, ok: out.filter((r) => r.ok).length, results });
}
