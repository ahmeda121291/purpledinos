/* eslint-disable @typescript-eslint/no-explicit-any */
// Backup box-score source. When stats.nba.com stalls (it does, for days at a time),
// fill any recent Raptors game that has no box score from ESPN's public game summary,
// which answers instantly with no proxy. Same tables and keys as the NBA ingest, so
// grades, cards and the Stats Lab can't tell the difference.

const SCHEDULE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule";
const SUMMARY = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=";
const etDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });

const num = (v: any) => (v == null || v === "" || v === "--" ? 0 : Number(String(v).replace("+", "")) || 0);
const pair = (v: any) => { const [a, b] = String(v ?? "0-0").split("-"); return [num(a), num(b)]; };

export function readLine(keys: string[], vals: any[]) {
  const g = (k: string) => vals[keys.indexOf(k)];
  const [fgm, fga] = pair(g("fieldGoalsMade-fieldGoalsAttempted"));
  const [fg3m, fg3a] = pair(g("threePointFieldGoalsMade-threePointFieldGoalsAttempted"));
  const [ftm, fta] = pair(g("freeThrowsMade-freeThrowsAttempted"));
  const oreb = num(g("offensiveRebounds")), dreb = num(g("defensiveRebounds"));
  return {
    minutes: num(String(g("minutes") ?? "0").split(":")[0]), pts: num(g("points")), reb: num(g("rebounds")) || oreb + dreb,
    ast: num(g("assists")), stl: num(g("steals")), blk: num(g("blocks")), tov: num(g("turnovers")), pf: num(g("fouls")),
    fgm, fga, fg3m, fg3a, ftm, fta, oreb, dreb, plus_minus: g("plusMinus") == null ? null : num(g("plusMinus")),
  };
}
const trad = (l: any, extra: any = {}) => ({
  PTS: l.pts, FGM: l.fgm, FGA: l.fga, FG3M: l.fg3m, FG3A: l.fg3a, FTM: l.ftm, FTA: l.fta, OREB: l.oreb, DREB: l.dreb, REB: l.reb,
  AST: l.ast, STL: l.stl, BLK: l.blk, TOV: l.tov, PF: l.pf, PLUS_MINUS: l.plus_minus, ...extra, SOURCE: "espn",
});

export async function espnBackfill(db: any, days = 4) {
  const out: string[] = [];
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const { data: games } = await db.from("games").select("game_id, game_date, opponent_abbr").gte("game_date", since);
  const missing: any[] = [];
  for (const g of (games as any[]) ?? []) {
    const { count } = await db.from("player_game_box").select("game_id", { count: "exact", head: true }).eq("game_id", g.game_id).eq("team_side", "TOR");
    if (!count) missing.push(g);
  }
  if (!missing.length) return out;

  const sched: any = await (await fetch(SCHEDULE, { cache: "no-store" })).json();
  const events = ((sched?.events as any[]) ?? []).filter((e) => e?.competitions?.[0]?.status?.type?.completed);
  const { data: players } = await db.from("players").select("player_id, full_name");
  const idByName = new Map(((players as any[]) ?? []).map((p) => [String(p.full_name).toLowerCase(), p.player_id]));

  for (const g of missing) {
    const ev = events.find((e) => etDate(e.date) === g.game_date);
    if (!ev) { out.push(`espn: no event for ${g.game_date}`); continue; }
    const sum: any = await (await fetch(SUMMARY + ev.id, { cache: "no-store" })).json();
    const sides = (sum?.boxscore?.players as any[]) ?? [];
    const tor = sides.find((s) => s?.team?.abbreviation === "TOR");
    const opp = sides.find((s) => s?.team?.abbreviation !== "TOR");
    if (!tor || !opp) { out.push(`espn: no box for ${g.game_date}`); continue; }

    const pgb: any[] = [];
    const skipped: string[] = [];
    let torMin = 0, oppMin = 0;
    for (const [side, label] of [[tor, "TOR"], [opp, "OPP"]] as const) {
      const st = side.statistics?.[0] ?? {};
      const keys: string[] = st.keys ?? [];
      for (const a of (st.athletes as any[]) ?? []) {
        if (a.didNotPlay || !a.stats?.length) continue;
        const l = readLine(keys, a.stats);
        if (label === "TOR") torMin += l.minutes; else oppMin += l.minutes;
        if (label !== "TOR") continue; // opponent players aren't stored individually
        const id = idByName.get(String(a.athlete?.displayName ?? "").toLowerCase());
        if (!id) { skipped.push(a.athlete?.displayName); continue; }
        pgb.push({ game_id: g.game_id, player_id: id, team_side: "TOR", ...l, traditional: trad(l, { PLAYER_NAME: a.athlete?.displayName }) });
      }
    }
    const torTot = readLine(tor.statistics?.[0]?.keys ?? [], tor.statistics?.[0]?.totals ?? []);
    const oppTot = readLine(opp.statistics?.[0]?.keys ?? [], opp.statistics?.[0]?.totals ?? []);
    const tgb = [
      { game_id: g.game_id, team_side: "TOR", traditional: trad(torTot, { MIN: Math.round(torMin / 5), GAME_ID: g.game_id, PLUS_MINUS: torTot.pts - oppTot.pts }) },
      { game_id: g.game_id, team_side: "OPP", traditional: trad(oppTot, { MIN: Math.round(oppMin / 5), GAME_ID: g.game_id, PLUS_MINUS: oppTot.pts - torTot.pts, TEAM_ABBREVIATION: g.opponent_abbr }) },
    ];
    if (pgb.length) {
      const { error: e1 } = await db.from("player_game_box").upsert(pgb, { onConflict: "game_id,player_id" });
      if (e1) throw new Error(`espn player box: ${e1.message}`);
    }
    const { error: e2 } = await db.from("team_game_box").upsert(tgb, { onConflict: "game_id,team_side" });
    if (e2) throw new Error(`espn team box: ${e2.message}`);
    out.push(`espn: ${g.game_date} vs ${g.opponent_abbr} filled (${pgb.length} players${skipped.length ? `, unmatched: ${skipped.join(", ")}` : ""})`);
  }
  return out;
}
