/* eslint-disable @typescript-eslint/no-explicit-any */
// Fast post-game sync. stats.nba.com can take hours to list a finished game (and our full
// ingest is slow through the proxy), so the site used to show the previous game until 4am.
// This runs every few minutes: when ESPN says a Raptors game is final and we don't have it,
// file the result straight away (NBA game id from the small scoreboard call, score from ESPN),
// fill the box score from ESPN, update the season record, and refresh the pages that show it.
// The nightly NBA ingest later overwrites everything with the official numbers, same keys.
import { revalidatePath } from "next/cache";
import { indexNow } from "./indexnow";
import { currentSeason } from "./nba";
import { espnBackfill } from "./espn";
import { syncLineups } from "./lineups";
import { gameHref } from "./gameHref";

const SCHEDULE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule";
const etDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
// ESPN abbreviations that differ from the NBA's tricodes.
const ABBR: Record<string, string> = { GS: "GSW", NY: "NYK", SA: "SAS", NO: "NOP", UTAH: "UTA", WSH: "WAS", PHO: "PHX" };

export async function fastSync(db: any) {
  const out: string[] = [];
  const sched: any = await (await fetch(SCHEDULE, { cache: "no-store" })).json().catch(() => ({}));
  const finals = ((sched?.events as any[]) ?? []).filter((e) => e?.competitions?.[0]?.status?.type?.completed && Date.now() - Date.parse(e.date) < 3 * 86400000);
  let filed = 0;
  const fresh: string[] = [];
  for (const ev of finals) {
    const date = etDate(ev.date);
    const { data: have } = await db.from("games").select("game_id").eq("game_date", date).limit(1);
    if ((have as any[])?.length) continue;
    const comp = ev.competitions[0];
    const us = comp.competitors.find((c: any) => c.team?.abbreviation === "TOR");
    const them = comp.competitors.find((c: any) => c.team?.abbreviation !== "TOR");
    if (!us || !them) continue;
    const score = (c: any) => Number(c.score?.value ?? c.score?.displayValue ?? c.score);
    // stats.nba.com is often unreachable for hours, so the game is filed under a stand-in id
    // (E + ESPN event id). The nightly NBA ingest swaps in the official id (adopt_game_id), and the
    // box scores, fan grades and post keys follow it.
    const gameId = `E${ev.id}`;
    const isPlayoffs = ev.seasonType?.type === 3 || /post/i.test(String(ev.seasonType?.abbreviation ?? ""));
    const type = isPlayoffs ? "Playoffs" : /play-?in/i.test(String(comp.notes?.[0]?.headline ?? "")) ? "Play-In" : /championship/i.test(String(comp.notes?.[0]?.headline ?? "")) && /cup/i.test(String(comp.notes?.[0]?.headline ?? "")) ? null : "Regular Season";
    if (!type) continue;
    const pts = score(us), opp = score(them);
    const row = {
      game_id: gameId, season_id: currentSeason(new Date(ev.date)), season_type: type,
      game_date: date, is_home: us.homeAway === "home", opponent_abbr: ABBR[them.team.abbreviation] ?? them.team.abbreviation,
      team_pts: pts, opp_pts: opp, wl: pts > opp ? "W" : "L", updated_at: new Date().toISOString(),
    };
    const { error } = await db.from("games").upsert(row, { onConflict: "game_id" });
    if (error) { out.push(`sync: ${error.message}`); continue; }
    out.push(`sync: filed ${date} ${row.wl} ${pts}-${opp} vs ${row.opponent_abbr}`);
    filed++;
    fresh.push(gameHref(row));
  }
  // Box scores for any recent game still missing one (also covers a slow NBA ingest).
  const box = await espnBackfill(db, 3).catch((e: any) => [`espn failed: ${String(e?.message).slice(0, 80)}`]);
  out.push(...box);
  // Lineups for any finished game that doesn't have them yet (ESPN play-by-play, lib/lineups).
  const lu = await syncLineups(db, { budgetMs: 15000 }).catch((e: any) => [{ error: String(e?.message).slice(0, 80) }]);
  for (const r of lu as any[]) out.push(r.error ? `lineups: ${r.game_id ?? ""} ${r.error}` : `lineups: ${r.date} ${r.saved ? "saved" : "checks failed"}`);
  const luSaved = (lu as any[]).some((r) => r.saved);
  if (luSaved && !filed && !box.some((l) => l.includes("filled"))) for (const p of ["/", "/stats-lab", "/pack"]) revalidatePath(p);
  if (filed || box.some((l) => l.includes("filled"))) {
    await recordFromGames(db);
    for (const p of ["/", "/grades", "/stats-lab", "/players", "/preview", "/schedule", "/pack", "/play"]) revalidatePath(p);
    revalidatePath("/games/[slug]", "page");
    revalidatePath("/players/[slug]", "page");
    if (filed) out.push(await indexNow(["/", "/grades", "/schedule", "/stats-lab", ...fresh]));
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
