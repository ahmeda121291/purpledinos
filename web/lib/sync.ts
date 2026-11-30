/* eslint-disable @typescript-eslint/no-explicit-any */
// Fast post-game sync. stats.nba.com can take hours to list a finished game (and our full
// ingest is slow through the proxy), so the site used to show the previous game until 4am.
// This runs every few minutes: when ESPN says a Raptors game is final and we don't have it,
// file the result straight away (NBA game id from the small scoreboard call, score from ESPN),
// fill the box score from ESPN, update the season record, and refresh the pages that show it.
// The nightly NBA ingest later overwrites everything with the official numbers, same keys.
import { revalidatePath } from "next/cache";
import { nba, TOR, currentSeason } from "./nba";
import { espnBackfill } from "./espn";

const SCHEDULE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule";
const etDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
// ESPN abbreviations that differ from the NBA's tricodes.
const ABBR: Record<string, string> = { GS: "GSW", NY: "NYK", SA: "SAS", NO: "NOP", UTAH: "UTA", WSH: "WAS", PHO: "PHX" };
const TYPES: Record<string, string> = { "2": "Regular Season", "4": "Playoffs", "5": "Play-In" }; // NBA Cup final ("6") isn't counted, same as the nightly ingest

export async function fastSync(db: any) {
  const out: string[] = [];
  const sched: any = await (await fetch(SCHEDULE, { cache: "no-store" })).json().catch(() => ({}));
  const finals = ((sched?.events as any[]) ?? []).filter((e) => e?.competitions?.[0]?.status?.type?.completed && Date.now() - Date.parse(e.date) < 3 * 86400000);
  let filed = 0;
  for (const ev of finals) {
    const date = etDate(ev.date);
    const { data: have } = await db.from("games").select("game_id").eq("game_date", date).limit(1);
    if ((have as any[])?.length) continue;
    const comp = ev.competitions[0];
    const us = comp.competitors.find((c: any) => c.team?.abbreviation === "TOR");
    const them = comp.competitors.find((c: any) => c.team?.abbreviation !== "TOR");
    if (!us || !them) continue;
    const score = (c: any) => Number(c.score?.value ?? c.score?.displayValue ?? c.score);
    const board = await nba.scoreboard(date).catch((e: any) => { out.push(`sync: NBA scoreboard failed (${String(e?.message).slice(0, 60)})`); return [] as any[]; });
    const g = board.find((r: any) => String(r.HOME_TEAM_ID) === TOR || String(r.VISITOR_TEAM_ID) === TOR);
    if (!g?.GAME_ID) { out.push(`sync: no NBA game id yet for ${date}`); continue; }
    const type = TYPES[String(g.GAME_ID)[2]];
    if (!type) continue;
    const pts = score(us), opp = score(them);
    const row = {
      game_id: g.GAME_ID, season_id: currentSeason(new Date(ev.date)), season_type: type,
      game_date: date, is_home: us.homeAway === "home", opponent_abbr: ABBR[them.team.abbreviation] ?? them.team.abbreviation,
      team_pts: pts, opp_pts: opp, wl: pts > opp ? "W" : "L", updated_at: new Date().toISOString(),
    };
    const { error } = await db.from("games").upsert(row, { onConflict: "game_id" });
    if (error) { out.push(`sync: ${error.message}`); continue; }
    out.push(`sync: filed ${date} ${row.wl} ${pts}-${opp} vs ${row.opponent_abbr}`);
    filed++;
  }
  // Box scores for any recent game still missing one (also covers a slow NBA ingest).
  const box = await espnBackfill(db, 3).catch((e: any) => [`espn failed: ${String(e?.message).slice(0, 80)}`]);
  out.push(...box);
  if (filed || box.some((l) => l.includes("filled"))) {
    await recordFromGames(db);
    for (const p of ["/", "/grades", "/stats-lab", "/players", "/preview", "/schedule", "/pack", "/play"]) revalidatePath(p);
    revalidatePath("/players/[slug]", "page");
  }
  return out;
}

// Season W-L from our own games table, so the record moves the moment a game is filed.
async function recordFromGames(db: any) {
  const season = currentSeason();
  const { data } = await db.from("games").select("wl").eq("season_id", season).eq("season_type", "Regular Season");
  const rows = (data as any[]) ?? [];
  const wins = rows.filter((r) => r.wl === "W").length, losses = rows.filter((r) => r.wl === "L").length;
  const { data: cur } = await db.from("seasons").select("wins, losses").eq("season_id", season).maybeSingle();
  if (cur && cur.wins + cur.losses >= wins + losses) return; // the official record is already as fresh
  await db.from("seasons").upsert({ season_id: season, start_year: Number(season.slice(0, 4)), wins, losses, updated_at: new Date().toISOString() }, { onConflict: "season_id" });
}
