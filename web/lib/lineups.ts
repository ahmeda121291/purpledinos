/* eslint-disable @typescript-eslint/no-explicit-any */
// Raptors lineups (5, 3 and 2-man units) built from ESPN's play-by-play.
// stats.nba.com stopped answering our proxy on Nov 28, so the NBA's own lineup numbers froze.
// ESPN's game summary has every play and every substitution, but not who starts each quarter
// after the first, so that is inferred (see periodStarters). Each game is checked against the
// box score: every player's tracked minutes and both teams' points must line up.
//
// One row per game per unit goes into lineup_games; the view v_lineups sums the season.
import { currentSeason } from "./nba";

const SCHEDULE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule";
const SUMMARY = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=";
const etDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });

const periodLen = (p: number) => (p <= 4 ? 720 : 300);
const periodStart = (p: number) => (p <= 4 ? (p - 1) * 720 : 2880 + (p - 5) * 300);
function clockSec(v: any) {
  const s = String(v ?? "0");
  if (s.includes(":")) { const [m, sec] = s.split(":"); return Number(m) * 60 + Number(sec); }
  return Number(s) || 0;
}
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z]/g, "");
const short = (full: string) => { const parts = full.trim().split(/\s+/); return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(" ")}` : full; };

// Play types that end a possession by turnover. ESPN names most of them "… Turnover"; these don't say so.
// "Kicked Ball Turnover" is a defensive violation, and fouls are logged as their own plays, so neither counts.
const TOV_TYPES = /turnover|traveling|double dribble|discontinued dribble|palming|offensive 3-seconds|backcourt|8-second|5-second/i;
const NOT_TOV = /kicked ball|defensive/i;
// Plays that can name a player who isn't on the floor (bench techs, ejections, team calls).
const OFF_FLOOR = /technical|ejection|delay|timeout|end of|start of|jump ball violation|coach|challenge|instant replay/i;

type Tally = { sec: number; ptsFor: number; ptsAg: number; fga: [number, number]; fta: [number, number]; oreb: [number, number]; tov: [number, number] };
const blank = (): Tally => ({ sec: 0, ptsFor: 0, ptsAg: 0, fga: [0, 0], fta: [0, 0], oreb: [0, 0], tov: [0, 0] });

export type GameLineups = {
  rows: { group_size: number; group_id: string; player_ids: number[]; player_names: string[]; seconds: number; poss_for: number; poss_against: number; pts_for: number; pts_against: number }[];
  checks: Record<string, any>;
};

// Pure: one ESPN summary in, unit rows and checks out.
export function buildLineups(sum: any, idFor: (espnId: string, name: string) => number): GameLineups {
  const sides = (sum?.boxscore?.players as any[]) ?? [];
  const tor = sides.find((s) => s?.team?.abbreviation === "TOR");
  if (!tor) throw new Error("no Raptors box score");
  const torTeamId = String(tor.team.id);
  const comp = sum?.header?.competitions?.[0] ?? {};
  const torHome = (comp.competitors ?? []).find((c: any) => String(c.team?.id ?? c.id) === torTeamId)?.homeAway === "home";

  // Raptors who played: ESPN id -> name, starter flag, box minutes.
  const st = tor.statistics?.[0] ?? {};
  const keys: string[] = st.keys ?? [];
  const athletes = new Map<string, { name: string; starter: boolean; boxMin: number }>();
  for (const a of (st.athletes as any[]) ?? []) {
    if (a.didNotPlay || !a.stats?.length) continue;
    const min = Number(String(a.stats[keys.indexOf("minutes")] ?? "0").split(":")[0]) || 0;
    athletes.set(String(a.athlete.id), { name: String(a.athlete.displayName), starter: Boolean(a.starter), boxMin: min });
  }
  const isTor = (id: any) => athletes.has(String(id));

  // ESPN's array is in game order; sequenceNumber is not (late-entered subs get high numbers).
  // Stable sort by game clock only, so ties keep ESPN's order.
  const at = (p: any) => periodStart(Number(p.period?.number)) + periodLen(Number(p.period?.number)) - clockSec(p.clock?.displayValue);
  const plays = ((sum?.plays as any[]) ?? []).map((p, i) => ({ p, i })).sort((a, b) => at(a.p) - at(b.p) || a.i - b.i).map((x) => x.p);
  // For counting, a substitution takes effect after everything else at the same moment, so free throws
  // and and-ones count for the five who were on the floor for the foul (the NBA's convention).
  const isSubP = (p: any) => /substitution/i.test(String(p.type?.text ?? "")) || / enters the game for /i.test(String(p.text ?? ""));
  const counted = plays.map((p, i) => ({ p, i })).sort((a, b) => at(a.p) - at(b.p) || Number(isSubP(a.p)) - Number(isSubP(b.p)) || a.i - b.i).map((x) => x.p);
  const periods = [...new Set(plays.map((p) => Number(p.period?.number)).filter(Boolean))].sort((a, b) => a - b);
  const subParts = (p: any) => {
    // "A enters the game for B": work out who is who from the text, not the participant order.
    const ids: string[] = ((p.participants as any[]) ?? []).map((x) => String(x.athlete?.id)).filter(isTor);
    if (ids.length < 2) return null;
    const text = String(p.text ?? "");
    const i = text.toLowerCase().indexOf(" enters the game for ");
    if (i > 0) {
      const inName = norm(text.slice(0, i));
      const a = ids.find((id) => norm(athletes.get(id)!.name) === inName);
      if (a) return { inn: a, out: ids.find((id) => id !== a)! };
    }
    return { inn: ids[0], out: ids[1] };
  };
  const isSub = (p: any) => /substitution/i.test(String(p.type?.text ?? "")) || / enters the game for /i.test(String(p.text ?? ""));

  // Who starts a quarter: the first time each Raptor shows up in it, was it by checking in?
  // If not, he was on the floor when it began. Gaps (someone on the floor the whole quarter
  // without touching the ball) are filled from the end of the last quarter, then from box minutes.
  const tracked = new Map<string, number>();
  const prevEnd: string[] = [];
  function periodStarters(per: number, pp: any[]): string[] {
    if (per === 1) {
      const s = [...athletes].filter(([, a]) => a.starter).map(([id]) => id);
      if (s.length === 5) return s;
    }
    const first = new Map<string, { starter: boolean; at: number }>();
    pp.forEach((p, idx) => {
      if (isSub(p)) {
        const s = subParts(p);
        if (!s) return;
        if (!first.has(s.out)) first.set(s.out, { starter: true, at: idx });
        if (!first.has(s.inn)) first.set(s.inn, { starter: false, at: idx });
        return;
      }
      if (OFF_FLOOR.test(String(p.type?.text ?? ""))) return;
      for (const x of (p.participants as any[]) ?? []) {
        const id = String(x.athlete?.id);
        if (isTor(id) && !first.has(id)) first.set(id, { starter: true, at: idx });
      }
    });
    let s = [...first].filter(([, v]) => v.starter).sort((a, b) => a[1].at - b[1].at).map(([id]) => id);
    if (s.length > 5) s = s.slice(0, 5);
    if (s.length < 5) for (const id of prevEnd) if (s.length < 5 && !s.includes(id) && !first.has(id)) s.push(id);
    if (s.length < 5) {
      const behind = [...athletes].filter(([id]) => !s.includes(id) && !first.has(id))
        .map(([id, a]) => [id, a.boxMin * 60 - (tracked.get(id) ?? 0)] as const).sort((a, b) => b[1] - a[1]);
      for (const [id] of behind) if (s.length < 5) s.push(id);
    }
    return s;
  }

  const units = new Map<string, Tally>(); // key: sorted 5 ids
  const anomalies: string[] = [];
  let lastHome = 0, lastAway = 0, inferred = 0;
  const starters: string[] = [];
  for (const per of periods) {
    const pp = plays.filter((p) => Number(p.period?.number) === per);
    let floor = periodStarters(per, pp);
    const cp = counted.filter((p) => Number(p.period?.number) === per);
    starters.push(`Q${per}: ${floor.map((id) => athletes.get(id)?.name.split(" ").slice(-1)[0]).join(", ")}`);
    if (per > 1 || floor.length !== 5) inferred++;
    let lastT = periodStart(per);
    const tally = () => { const k = [...floor].sort().join(","); if (!units.has(k)) units.set(k, blank()); return units.get(k)!; };
    const tick = (t: number) => {
      if (t > lastT) {
        const d = t - lastT;
        tally().sec += d;
        for (const id of floor) tracked.set(id, (tracked.get(id) ?? 0) + d);
        lastT = t;
      }
    };
    for (const p of cp) {
      const t = periodStart(per) + periodLen(per) - clockSec(p.clock?.displayValue);
      tick(t);
      // Points: each time a team's running score passes its high so far. ESPN's score sometimes dips
      // and recovers, and some games repeat scoring plays, so neither raw deltas nor scoreValue add up.
      const h = p.homeScore != null ? Number(p.homeScore) : lastHome, a = p.awayScore != null ? Number(p.awayScore) : lastAway;
      if (h > lastHome) { if (torHome) tally().ptsFor += h - lastHome; else tally().ptsAg += h - lastHome; lastHome = h; }
      if (a > lastAway) { if (torHome) tally().ptsAg += a - lastAway; else tally().ptsFor += a - lastAway; lastAway = a; }

      if (isSub(p)) {
        const s = subParts(p);
        if (s) {
          if (!floor.includes(s.out)) anomalies.push(`P${per} ${p.clock?.displayValue}: ${athletes.get(s.out)?.name} subbed out but not on floor`);
          if (floor.includes(s.inn)) anomalies.push(`P${per} ${p.clock?.displayValue}: ${athletes.get(s.inn)?.name} subbed in but already on`);
          else floor = [...floor.filter((id) => id !== s.out), s.inn].slice(-5);
          if (floor.length < 5 && !floor.includes(s.inn)) floor.push(s.inn);
        }
        continue;
      }
      // Possession pieces, per team (0 = Raptors, 1 = opponent).
      const teamId = p.team?.id != null ? String(p.team.id) : null;
      if (!teamId) continue;
      const side = teamId === torTeamId ? 0 : 1;
      const type = String(p.type?.text ?? "");
      const u = tally();
      if (/free throw/i.test(type)) u.fta[side]++;
      else if (p.shootingPlay) u.fga[side]++;
      // Team rebounds (no player named, mostly after a missed first free throw) aren't in the box score's OREB.
      else if (/offensive rebound/i.test(type) && ((p.participants as any[]) ?? []).length) u.oreb[side]++;
      else if (TOV_TYPES.test(type) && !NOT_TOV.test(type)) u.tov[side]++;
    }
    tick(periodStart(per) + periodLen(per));
    prevEnd.length = 0; prevEnd.push(...floor);
  }

  // Checks against the box score.
  const minOff = [...athletes].map(([id, a]) => ({ name: a.name, box: a.boxMin, tracked: Math.round((tracked.get(id) ?? 0) / 6) / 10 }))
    .filter((r) => Math.abs(r.box - r.tracked) > 1.5);
  // The final from the game header, not the play log, so this check means something.
  const scoreOf = (us: boolean) => Number((comp.competitors ?? []).find((c: any) => (String(c.team?.id ?? c.id) === torTeamId) === us)?.score ?? NaN);
  const finalFor = scoreOf(true), finalAg = scoreOf(false);
  let sumFor = 0, sumAg = 0;
  for (const u of units.values()) { sumFor += u.ptsFor; sumAg += u.ptsAg; }

  // Every 5-man unit, and every 3 and 2 Raptors inside it.
  const combos = (ids: string[], k: number): string[][] => k === 0 ? [[]] : ids.flatMap((id, i) => combos(ids.slice(i + 1), k - 1).map((c) => [id, ...c]));
  const agg = new Map<string, any>();
  for (const [key, u] of units) {
    const ids = key.split(",");
    if (ids.length !== 5 || u.sec <= 0) continue;
    const possFor = u.fga[0] - u.oreb[0] + u.tov[0] + 0.44 * u.fta[0];
    const possAg = u.fga[1] - u.oreb[1] + u.tov[1] + 0.44 * u.fta[1];
    for (const size of [5, 3, 2]) {
      for (const c of combos(ids, size)) {
        const people = c.map((id) => ({ id: idFor(id, athletes.get(id)!.name), name: short(athletes.get(id)!.name) })).sort((a, b) => a.id - b.id);
        const gid = `-${people.map((x) => x.id).join("-")}-`;
        const r = agg.get(`${size}|${gid}`) ?? { group_size: size, group_id: gid, player_ids: people.map((x) => x.id), player_names: people.map((x) => x.name), seconds: 0, poss_for: 0, poss_against: 0, pts_for: 0, pts_against: 0 };
        r.seconds += u.sec; r.poss_for += possFor; r.poss_against += possAg; r.pts_for += u.ptsFor; r.pts_against += u.ptsAg;
        agg.set(`${size}|${gid}`, r);
      }
    }
  }
  const rows = [...agg.values()].map((r) => ({ ...r, seconds: Math.round(r.seconds), poss_for: Math.round(r.poss_for * 100) / 100, poss_against: Math.round(r.poss_against * 100) / 100 }));
  const fiveMan = rows.filter((r) => r.group_size === 5);
  const checks = {
    units: fiveMan.length,
    minutes_tracked: Math.round(fiveMan.reduce((s, r) => s + r.seconds, 0) / 60),
    points: { for: sumFor, against: sumAg, final_for: finalFor, final_against: finalAg },
    team_counts: Object.fromEntries((["fga", "fta", "oreb", "tov"] as const).map((k) => [k, [0, 1].map((i) => [...units.values()].reduce((s, u) => s + u[k][i], 0))])),
    possessions: { for: Math.round(fiveMan.reduce((s, r) => s + r.poss_for, 0)), against: Math.round(fiveMan.reduce((s, r) => s + r.poss_against, 0)) },
    minutes_off: minOff,
    anomalies: anomalies.slice(0, 8),
    inferred_periods: inferred,
    ...(minOff.length ? { starters } : {}),
  };
  return { rows, checks };
}

// A game passes when the points add up and nobody's minutes are off by more than a minute and a half.
export const checksOk = (c: any) => c.points.for === c.points.final_for && c.points.against === c.points.final_against && c.minutes_off.length === 0 && c.anomalies.length === 0;

export async function espnSummary(eventId: string) {
  const res = await fetch(SUMMARY + eventId, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`espn summary ${res.status}`);
  return res.json();
}

async function playerIdLookup(db: any) {
  const { data } = await db.from("players").select("player_id, full_name");
  const byName = new Map(((data as any[]) ?? []).map((p) => [norm(String(p.full_name)), Number(p.player_id)]));
  // Someone not in our players table yet keeps a stand-in id (minus the ESPN id) until he is.
  return (espnId: string, name: string) => byName.get(norm(name)) ?? -Number(espnId);
}

// Build (or rebuild) one game's units. Saves the rows only when the checks pass, unless force.
export async function lineupsForGame(db: any, game: { game_id: string; game_date: string }, opts: { eventId?: string; events?: any[]; force?: boolean; dry?: boolean; idFor?: (a: string, b: string) => number } = {}) {
  let eventId = opts.eventId ?? (game.game_id.startsWith("E") ? game.game_id.slice(1) : undefined);
  if (!eventId) {
    const ev = (opts.events ?? []).find((e) => etDate(e.date) === game.game_date);
    eventId = ev?.id;
  }
  if (!eventId) return { game_id: game.game_id, ok: false, error: "no ESPN event" };
  const sum = await espnSummary(eventId);
  const idFor = opts.idFor ?? (await playerIdLookup(db));
  const { rows, checks } = buildLineups(sum, idFor);
  const ok = checksOk(checks);
  if (!opts.dry) {
    if (ok || opts.force) {
      await db.from("lineup_games").delete().eq("game_id", game.game_id);
      const now = new Date().toISOString();
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await db.from("lineup_games").insert(rows.slice(i, i + 500).map((r) => ({ ...r, game_id: game.game_id, updated_at: now })));
        if (error) throw new Error(`lineup_games: ${error.message}`);
      }
    }
    await db.from("lineup_sources").upsert({ game_id: game.game_id, espn_event_id: eventId, ok: ok || Boolean(opts.force), detail: checks, checked_at: new Date().toISOString() }, { onConflict: "game_id" });
  }
  return { game_id: game.game_id, date: game.game_date, event: eventId, ok, saved: !opts.dry && (ok || Boolean(opts.force)), checks, rows };
}

export async function seasonEvents() {
  const res = await fetch(SCHEDULE, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  const sched: any = await res.json();
  return ((sched?.events as any[]) ?? []).filter((e) => e?.competitions?.[0]?.status?.type?.completed);
}

// Post-game (runs in the 5-minute feed job): any finished game this season without lineups yet.
// A game whose checks failed is retried at most hourly, and given up after 2 days, when it is
// saved as-is so one bad quarter can't hold the season back.
export async function syncLineups(db: any, opts: { budgetMs?: number; all?: boolean; dry?: boolean; force?: boolean; date?: string } = {}) {
  const started = Date.now();
  const budget = opts.budgetMs ?? 20000;
  const season = currentSeason();
  let q = db.from("games").select("game_id, game_date").eq("season_id", season).eq("season_type", "Regular Season").order("game_date", { ascending: false });
  if (opts.date) q = q.eq("game_date", opts.date);
  const { data: games } = await q;
  const { data: srcs } = await db.from("lineup_sources").select("game_id, ok, checked_at");
  const src = new Map(((srcs as any[]) ?? []).map((s) => [s.game_id, s]));
  const todo = ((games as any[]) ?? []).filter((g) => {
    if (opts.all || opts.date) return true;
    const s = src.get(g.game_id);
    if (!s) return true;
    return !s.ok && Date.now() - Date.parse(s.checked_at) > 3600000;
  });
  if (!todo.length) return [] as any[];
  const events = await seasonEvents();
  const idFor = await playerIdLookup(db);
  const out: any[] = [];
  for (const g of todo) {
    if (Date.now() - started > budget) { out.push({ game_id: g.game_id, skipped: "time budget" }); continue; }
    const stale = Date.now() - Date.parse(g.game_date) > 2 * 86400000 && !opts.all;
    try {
      out.push(await lineupsForGame(db, g, { events, idFor, dry: opts.dry, force: opts.force || stale }));
    } catch (e: any) {
      out.push({ game_id: g.game_id, ok: false, error: String(e?.message ?? e).slice(0, 120) });
    }
  }
  return out;
}
