/* eslint-disable @typescript-eslint/no-explicit-any */
// Team Pulse: where the Raptors stand in the league and which way they're heading.
// League context comes from ESPN's standings (all 30 teams, refreshed every 10 minutes);
// the Raptors' own detail comes from our box scores, so it moves the moment a game is filed.
import { db } from "./supabase";
import { getSeasonPulse, getCurrentSeason } from "./data";
import { getSchedule } from "./schedule";

const ABBR: Record<string, string> = { GS: "GSW", NY: "NYK", SA: "SAS", NO: "NOP", UTAH: "UTA", WSH: "WAS", PHO: "PHX" };
const rec = (s: string) => { const [w, l] = String(s ?? "0-0").split("-").map(Number); return { w: w || 0, l: l || 0 }; };

export type Team = {
  abbr: string; name: string; short: string; logo: string | null; conf: "East" | "West"; seed: number;
  wins: number; losses: number; pct: number; ppg: number; oppg: number; diff: number;
  l10: { w: number; l: number }; streak: string; home: string; road: string; power: number; powerRank: number;
};

export async function getStandings(): Promise<Team[]> {
  const j: any = await fetch("https://site.api.espn.com/apis/v2/sports/basketball/nba/standings", { next: { revalidate: 600 } }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const teams: Team[] = [];
  for (const c of (j?.children as any[]) ?? []) {
    const conf = /east/i.test(c.name) ? "East" : "West";
    for (const e of (c.standings?.entries as any[]) ?? []) {
      const s = Object.fromEntries(((e.stats as any[]) ?? []).map((x) => [x.name ?? x.type, x.value ?? x.displayValue]));
      const d = Object.fromEntries(((e.stats as any[]) ?? []).map((x) => [x.name ?? x.type, x.displayValue]));
      const wins = Number(s.wins) || 0, losses = Number(s.losses) || 0;
      const pct = wins + losses ? wins / (wins + losses) : 0;
      const l10 = rec(d["Last Ten Games"] ?? (e.stats as any[]).find((x: any) => /last ten/i.test(x.displayName ?? x.name ?? ""))?.displayValue);
      const diff = Number(s.differential) || 0;
      const l10pct = l10.w + l10.l ? l10.w / (l10.w + l10.l) : pct;
      teams.push({
        abbr: ABBR[e.team.abbreviation] ?? e.team.abbreviation, name: e.team.displayName, short: e.team.shortDisplayName ?? e.team.name,
        logo: e.team.logos?.[0]?.href ?? null, conf, seed: Number(s.playoffSeed) || 0, wins, losses, pct,
        ppg: Number(s.avgPointsFor) || 0, oppg: Number(s.avgPointsAgainst) || 0, diff,
        l10, streak: String(d.streak ?? ""), home: String(d.Home ?? ""), road: String(d.Road ?? ""),
        // Power score: point differential per game, nudged toward recent form (last 10 vs season win rate).
        power: Math.round((diff + 12 * (l10pct - pct)) * 10) / 10, powerRank: 0,
      });
    }
  }
  [...teams].sort((a, b) => b.power - a.power).forEach((t, i) => { t.powerRank = i + 1; });
  return teams;
}

const rankOf = (teams: Team[], f: (t: Team) => number, lowerIsBetter = false) => {
  const sorted = [...teams].sort((a, b) => (lowerIsBetter ? f(a) - f(b) : f(b) - f(a)));
  return sorted.findIndex((t) => t.abbr === "TOR") + 1;
};

export async function getTeamPulse() {
  const [teams, pulse, season, sched] = await Promise.all([getStandings(), getSeasonPulse(), getCurrentSeason(), getSchedule().catch(() => [])]);
  const { data: gamesRaw } = await db.from("v_team_games").select("game_date, opponent_abbr, is_home, wl, team_pts, opp_pts, poss, fg3a, fg3m, fta, oreb").eq("season_id", season?.season_id ?? "").eq("season_type", "Regular Season").order("game_date");
  const games = ((gamesRaw as any[]) ?? []).map((g) => ({ ...g, margin: g.team_pts - g.opp_pts }));
  const tor = teams.find((t) => t.abbr === "TOR") ?? null;
  const sp = (pulse as any[]).find((p) => p.span === "season"), l10 = (pulse as any[]).find((p) => p.span === "last10");

  // Game-by-game margin with a 5-game rolling average.
  const series = games.map((g, i) => {
    const win = games.slice(Math.max(0, i - 4), i + 1);
    return { date: g.game_date, opp: g.opponent_abbr, home: g.is_home, wl: g.wl, score: `${g.team_pts}–${g.opp_pts}`, margin: g.margin, roll: Math.round((win.reduce((a, x) => a + x.margin, 0) / win.length) * 10) / 10 };
  });

  // What's up, what's down: last 10 against the season, per 100 possessions.
  const metrics = sp && l10 ? [
    { key: "ortg", label: "Offence", unit: "pts per 100", better: "up" },
    { key: "drtg", label: "Defence", unit: "allowed per 100", better: "down" },
    { key: "ts_pct", label: "True shooting", unit: "%", better: "up" },
    { key: "tov_pct", label: "Turnovers", unit: "% of possessions", better: "down" },
    { key: "three_rate", label: "Three-point volume", unit: "% of shots", better: "neutral" },
  ].map((m): any => {
    const a = Number(sp[m.key]), b = Number(l10[m.key]), d = Math.round((b - a) * 10) / 10;
    const good = m.better === "neutral" ? null : (m.better === "up" ? d > 0 : d < 0);
    return { ...m, season: a, last10: b, delta: d, good };
  }) : [];
  // A few box-score trends on top: three-point shooting, trips to the line, second chances.
  const agg = (xs: any[]) => {
    const sum = (k: string) => xs.reduce((a, g) => a + Number(g[k] ?? 0), 0);
    return { fg3_pct: sum("fg3a") ? (sum("fg3m") / sum("fg3a")) * 100 : 0, fta: xs.length ? sum("fta") / xs.length : 0, oreb: xs.length ? sum("oreb") / xs.length : 0 };
  };
  if (games.length >= 12) {
    const a = agg(games), b = agg(games.slice(-10));
    for (const [key, label, unit] of [["fg3_pct", "Three-point %", "%"], ["fta", "Free throws", "attempts a game"], ["oreb", "Offensive rebounds", "a game"]] as const) {
      const d = Math.round(((b as any)[key] - (a as any)[key]) * 10) / 10;
      metrics.push({ key, label, unit, better: "up", season: (a as any)[key], last10: (b as any)[key], delta: d, good: d > 0 });
    }
  }
  const ups = metrics.filter((m) => m.good === true && Math.abs(m.delta) >= 0.5).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const downs = metrics.filter((m) => m.good === false && Math.abs(m.delta) >= 0.5).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  // Splits from our games, using today's standings for "winning teams".
  const pctOf = new Map(teams.map((t) => [t.abbr, t.pct]));
  const split = (xs: any[]) => ({ w: xs.filter((g) => g.wl === "W").length, l: xs.filter((g) => g.wl === "L").length });
  const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;
  const b2b = games.filter((g, i) => i > 0 && days(games[i - 1].game_date, g.game_date) === 1);
  const splits = [
    { label: "Home", ...split(games.filter((g) => g.is_home)) },
    { label: "Road", ...split(games.filter((g) => !g.is_home)) },
    { label: "vs winning teams", ...split(games.filter((g) => (pctOf.get(g.opponent_abbr) ?? 0) > 0.5)) },
    { label: "vs losing teams", ...split(games.filter((g) => (pctOf.get(g.opponent_abbr) ?? 1) < 0.5)) },
    { label: "Within 5 points", ...split(games.filter((g) => Math.abs(g.margin) <= 5)) },
    { label: "Second of a back-to-back", ...split(b2b) },
  ].filter((s) => s.w + s.l > 0);

  // The road ahead: next 10 opponents' win rate, ranked against every team's next 10.
  const next10 = (sched as any[]).filter((g) => !g.done).slice(0, 10);
  const sos = next10.length ? next10.reduce((a, g) => a + (pctOf.get(g.oppAbbr) ?? 0.5), 0) / next10.length : null;

  const east = teams.filter((t) => t.conf === "East").sort((a, b) => a.seed - b.seed || b.pct - a.pct);
  return {
    tor, teams, east, series, ups, downs, metrics, splits, sp, l10,
    ranks: tor ? {
      power: tor.powerRank, diff: rankOf(teams, (t) => t.diff), ppg: rankOf(teams, (t) => t.ppg), oppg: rankOf(teams, (t) => t.oppg, true), record: rankOf(teams, (t) => t.pct),
    } : null,
    ahead: sos == null ? null : { games: next10.length, oppPct: sos, home: next10.filter((g) => g.home).length, list: next10.map((g) => ({ opp: g.oppAbbr, home: g.home, date: g.tipISO, pct: pctOf.get(g.oppAbbr) ?? null })) },
  };
}

export const ordinal = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`; };
