/* eslint-disable @typescript-eslint/no-explicit-any */
// One page per Raptors game (/games/2026-11-27-raptors-vs-nets): the box score with a grade
// column, a plain recap written from our own numbers (no AI, so every number is real), what
// decided it, game flow, milestones, fan grades and mood. The address uses the date and teams,
// so it never changes when the official NBA id replaces ESPN's stand-in id.
import { cache } from "react";
import { db } from "./supabase";
import { getLatestGrades } from "./cards";
import { teamName } from "./teams";
import { readLine } from "./espn";

const SCHEDULE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule";
const SUMMARY = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=";
const TZ = "America/Toronto";
const etDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });

export type GameRef = { game_id: string; game_date: string; opponent_abbr: string; is_home: boolean };

import { gameSlug } from "./gameHref";
export { gameSlug, gameHref } from "./gameHref";

export const longDay = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
export const shortDay = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const GAME_COLS = "game_id, season_id, season_type, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts";

export const findGame = cache(async (slug: string) => {
  const m = /^(\d{4}-\d{2}-\d{2})(?:-|$)/.exec(slug);
  if (!m) return null;
  const { data } = await db.from("games").select(GAME_COLS).eq("game_date", m[1]).limit(1).maybeSingle();
  return (data as any) ?? null;
});

// ---------- ESPN: opponent box, line score, venue, play-by-play (all public, cached a day) ----------
async function espnSummary(game: any): Promise<any | null> {
  try {
    let id = /^E(\d+)$/.exec(game.game_id)?.[1];
    if (!id) {
      const sched: any = await fetch(SCHEDULE + "?seasontype=2", { next: { revalidate: 86400 } }).then((r) => (r.ok ? r.json() : {}));
      id = ((sched?.events as any[]) ?? []).find((e) => etDate(e.date) === game.game_date)?.id;
    }
    if (!id) return null;
    const r = await fetch(SUMMARY + id, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

function readEspn(sum: any) {
  if (!sum) return null;
  const comp = sum?.header?.competitions?.[0];
  const cs = (comp?.competitors as any[]) ?? [];
  const us = cs.find((c) => c?.team?.abbreviation === "TOR");
  const them = cs.find((c) => c?.team?.abbreviation !== "TOR");
  const lines = (c: any) => ((c?.linescores as any[]) ?? []).map((l) => Number(l?.displayValue ?? l?.value ?? 0));
  const quarters = us && them ? lines(us).map((v, i) => ({ q: i, tor: v, opp: lines(them)[i] ?? 0 })) : [];
  const side = ((sum?.boxscore?.players as any[]) ?? []).find((s) => s?.team?.abbreviation !== "TOR");
  const st = side?.statistics?.[0];
  const oppPlayers = st ? ((st.athletes as any[]) ?? []).filter((a) => !a?.didNotPlay && (a?.stats as any[])?.length).map((a) => ({
    name: String(a?.athlete?.displayName ?? ""), starter: Boolean(a?.starter), ...readLine(st.keys ?? [], a.stats),
  })) : [];
  const homeIsTor = us?.homeAway === "home";
  // Scoring sequence for flow: [period, seconds left, tor, opp]
  const plays: [number, number, number, number][] = [];
  for (const p of (sum?.plays as any[]) ?? []) {
    const h = Number(p?.homeScore), a = Number(p?.awayScore);
    if (!Number.isFinite(h) || !Number.isFinite(a)) continue;
    const [mm, ss] = String(p?.clock?.displayValue ?? "0:00").split(":");
    const secs = ss == null ? Math.floor(Number(mm) || 0) : (Number(mm) || 0) * 60 + Math.floor(Number(ss) || 0);
    plays.push([Number(p?.period?.number ?? 0), secs, homeIsTor ? h : a, homeIsTor ? a : h]);
  }
  const v = sum?.gameInfo?.venue;
  return {
    quarters, oppPlayers, plays,
    venue: v?.fullName ? String(v.fullName) : null,
    city: v?.address?.city ? String(v.address.city) : null,
    attendance: Number(sum?.gameInfo?.attendance) || null,
    tipISO: comp?.date ? String(comp.date) : null,
    oppName: them?.team?.displayName ? String(them.team.displayName) : null,
  };
}

// ---------- Game flow from the scoring sequence ----------
export function gameFlow(plays: [number, number, number, number][]) {
  if (plays.length < 10) return null;
  let maxLead = 0, maxDef = 0, changes = 0, ties = 0, lastSign = 0;
  let runTeam: "tor" | "opp" | null = null, run = 0, runStart: [number, number] = [1, 720];
  let best = { tor: { pts: 0, q: 1, secs: 720 }, opp: { pts: 0, q: 1, secs: 720 } };
  let pt = 0, po = 0;
  const margins: { t: number; m: number }[] = [];
  for (const [q, secs, t, o] of plays) {
    const dt = t - pt, dO = o - po;
    if (dt < 0 || dO < 0) { pt = t; po = o; continue; }
    if (dt > 0 || dO > 0) {
      const who = dt > 0 && dO === 0 ? "tor" : dO > 0 && dt === 0 ? "opp" : null;
      if (who && who === runTeam) run += who === "tor" ? dt : dO;
      else if (who) { runTeam = who; run = who === "tor" ? dt : dO; runStart = [q, secs]; }
      else { runTeam = null; run = 0; }
      if (runTeam && run > best[runTeam].pts) best = { ...best, [runTeam]: { pts: run, q: runStart[0], secs: runStart[1] } };
      const m = t - o;
      maxLead = Math.max(maxLead, m); maxDef = Math.max(maxDef, -m);
      const s = Math.sign(m);
      if (s === 0 && t + o > 0) ties++;
      if (s !== 0 && lastSign !== 0 && s !== lastSign) changes++;
      if (s !== 0) lastSign = s;
      const elapsed = q <= 4 ? (q - 1) * 720 + (720 - secs) : 2880 + (q - 5) * 300 + (300 - secs);
      margins.push({ t: elapsed, m });
    }
    pt = t; po = o;
  }
  return { maxLead, maxDef, changes, ties, runTor: best.tor, runOpp: best.opp, margins };
}

// ---------- Milestones: season highs and most-as-a-Raptor ----------
const MS: { k: "pts" | "reb" | "ast" | "fg3m" | "stl" | "blk"; label: string; min: number }[] = [
  { k: "pts", label: "points", min: 15 }, { k: "reb", label: "rebounds", min: 8 }, { k: "ast", label: "assists", min: 6 },
  { k: "fg3m", label: "threes", min: 4 }, { k: "stl", label: "steals", min: 3 }, { k: "blk", label: "blocks", min: 3 },
];
// Each Raptor's regular-season games before this one (feeds milestones and "vs his normal").
async function history(game: any, box: any[]) {
  const out = new Map<number, any[]>();
  await Promise.all(box.map(async (p) => {
    const { data } = await db.from("v_player_games").select("season_id, minutes, pts, reb, ast, fg3m, stl, blk, game_score")
      .eq("player_id", p.player_id).eq("season_type", "Regular Season").lt("game_date", game.game_date).gt("minutes", 0).limit(1000);
    out.set(Number(p.player_id), (data as any[]) ?? []);
  }));
  return out;
}

function milestones(game: any, box: any[], hists: Map<number, any[]>) {
  const out: { player: string; stat: string; val: number; kind: "career" | "season"; tie: boolean; prev: number }[] = [];
  box.forEach((p) => {
    const hist = hists.get(Number(p.player_id)) ?? [];
    for (const s of MS) {
      const v = Number(p[s.k] ?? 0);
      if (v < s.min) continue;
      const all = hist.map((h) => Number(h[s.k] ?? 0));
      const season = hist.filter((h) => h.season_id === game.season_id).map((h) => Number(h[s.k] ?? 0));
      const cMax = all.length ? Math.max(...all) : Infinity, sMax = season.length ? Math.max(...season) : Infinity;
      if (all.length >= 20 && v >= cMax) out.push({ player: p.full_name, stat: s.label, val: v, kind: "career", tie: v === cMax, prev: cMax });
      else if (season.length >= 4 && v >= sMax) out.push({ player: p.full_name, stat: s.label, val: v, kind: "season", tie: v === sMax, prev: sMax });
    }
  });
  return out.sort((a, b) => (a.kind === b.kind ? Number(a.tie) - Number(b.tie) || b.val - a.val : a.kind === "career" ? -1 : 1));
}

// ---------- Season record and streak after this game ----------
async function seasonContext(game: any) {
  const { data } = await db.from("games").select(GAME_COLS).eq("season_id", game.season_id).order("game_date", { ascending: true }).limit(200);
  const all = ((data as any[]) ?? []).filter((g) => g.season_type === game.season_type);
  const idx = all.findIndex((g) => g.game_id === game.game_id);
  const upto = all.slice(0, idx + 1);
  const w = upto.filter((g) => g.wl === "W").length, l = upto.length - w;
  let streak = 0;
  for (let i = upto.length - 1; i >= 0 && upto[i].wl === game.wl; i--) streak++;
  const vsOpp = upto.filter((g) => g.opponent_abbr === game.opponent_abbr);
  return {
    w, l, streak, gameNo: upto.length,
    prev: idx > 0 ? all[idx - 1] : null, next: idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null,
    series: vsOpp.length > 1 ? { w: vsOpp.filter((g) => g.wl === "W").length, l: vsOpp.filter((g) => g.wl === "L").length } : null,
    season: all,
  };
}

// ---------- Vs his normal: this game against the player's own season and career ----------
// Context beside the grade, never inside it: the letter means the same thing for everyone.
const RANKW = ["", "best", "2nd-best", "3rd-best"];
export type Normal = { rank: { n: number; scope: "career" | "season" } | null; line: string; seasonGames: number; ppg: number; apg: number; rpg: number; mpg: number };
function normals(game: any, box: any[], hists: Map<number, any[]>) {
  const out = new Map<number, Normal>();
  for (const p of box) {
    if (!p.minutes) continue;
    const hist = hists.get(Number(p.player_id)) ?? [];
    const season = hist.filter((h) => h.season_id === game.season_id);
    const avg = (rows: any[], k: string) => (rows.length ? rows.reduce((a, r) => a + Number(r[k] ?? 0), 0) / rows.length : 0);
    const gs = Number(p.game_score ?? NaN);
    let rank: Normal["rank"] = null;
    if (Number.isFinite(gs) && game.season_type === "Regular Season") {
      const better = (rows: any[]) => rows.filter((h) => Number(h.game_score ?? -99) > gs).length + 1;
      const c = better(hist), sr = better(season);
      if (hist.length >= 20 && c <= 3) rank = { n: c, scope: "career" };
      else if (season.length >= 5 && sr === 1) rank = { n: 1, scope: "season" };
    }
    const n = { seasonGames: season.length, ppg: avg(season, "pts"), apg: avg(season, "ast"), rpg: avg(season, "reb"), mpg: avg(season, "minutes") };
    const bits: string[] = [];
    if (rank) bits.push(`${RANKW[rank.n]} game of his ${rank.scope === "career" ? "Raptors career" : "season"}`);
    if (n.seasonGames >= 3) {
      bits.push(`${p.pts} pts (avg ${n.ppg.toFixed(1)})`);
      if (Number(p.ast) >= 5 && Number(p.ast) >= n.apg + 3) bits.push(`${p.ast} ast (avg ${n.apg.toFixed(1)})`);
      if (Number(p.reb) >= 8 && Number(p.reb) >= n.rpg + 4) bits.push(`${p.reb} reb (avg ${n.rpg.toFixed(1)})`);
      if (Math.abs(p.minutes - n.mpg) >= 8) bits.push(`${Math.round(p.minutes)} min (avg ${Math.round(n.mpg)})`);
    }
    out.set(Number(p.player_id), { rank, line: bits.join(" · "), ...n });
  }
  return out;
}

// ---------- Game context: who was missing, schedule spot ----------
async function gameContext(game: any, box: any[], prev: any) {
  const { data } = await db.from("v_player_games").select("game_id, player_id, full_name, minutes")
    .eq("season_id", game.season_id).eq("season_type", game.season_type).lt("game_date", game.game_date).gt("minutes", 0).limit(2000);
  const rows = (data as any[]) ?? [];
  const teamGames = new Set(rows.map((r) => r.game_id)).size;
  const played = new Set(box.filter((b) => b.minutes > 0).map((b) => Number(b.player_id)));
  const by = new Map<number, { name: string; gp: number; min: number }>();
  for (const r of rows) {
    const k = Number(r.player_id), e = by.get(k) ?? { name: r.full_name, gp: 0, min: 0 };
    e.gp++; e.min += Number(r.minutes ?? 0); by.set(k, e);
  }
  // Regulars: 20+ minutes a night and in at least a quarter of the games so far.
  const missing = teamGames >= 4 ? [...by.entries()]
    .filter(([id, e]) => !played.has(id) && e.min / e.gp >= 20 && e.gp >= teamGames / 4)
    .sort((a, b) => b[1].min / b[1].gp - a[1].min / a[1].gp).map(([, e]) => e.name) : [];
  const dayBefore = new Date(Date.parse(game.game_date + "T12:00:00Z") - 86400000).toISOString().slice(0, 10);
  return { missing, backToBack: prev?.game_date === dayBefore };
}
const listNames = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a[0] ?? "");

// ---------- What decided it: the team stat gaps that mattered most ----------
const pct = (m: number, a: number) => (a ? (100 * m) / a : 0);
export function deciders(tor: any, opp: any, won: boolean, oppName: string) {
  if (!tor || !opp) return [];
  const T = (k: string) => Number(tor[k] ?? 0), O = (k: string) => Number(opp[k] ?? 0);
  const c: { key: string; weight: number; line: string; good: boolean }[] = [];
  const add = (key: string, diff: number, perUnit: number, line: string) => c.push({ key, weight: Math.abs(diff) * perUnit, line, good: diff > 0 });
  add("oreb", T("OREB") - O("OREB"), 1.1, `Offensive rebounds: Toronto ${T("OREB")}, ${oppName} ${O("OREB")}.`);
  add("tov", O("TOV") - T("TOV"), 1.1, `Turnovers: Toronto ${T("TOV")}, ${oppName} ${O("TOV")}.`);
  add("fg3", T("FG3M") - O("FG3M"), 3, `Threes: Toronto ${T("FG3M")} of ${T("FG3A")}, ${oppName} ${O("FG3M")} of ${O("FG3A")}.`);
  add("ft", T("FTM") - O("FTM"), 1, `Free throws made: Toronto ${T("FTM")} of ${T("FTA")}, ${oppName} ${O("FTM")} of ${O("FTA")}.`);
  const fgDiff = pct(T("FGM"), T("FGA")) - pct(O("FGM"), O("FGA"));
  add("fg", fgDiff, 1.7, `Field goal shooting: Toronto ${pct(T("FGM"), T("FGA")).toFixed(1)}%, ${oppName} ${pct(O("FGM"), O("FGA")).toFixed(1)}%.`);
  add("reb", T("REB") - O("REB"), 0.6, `Total rebounds: Toronto ${T("REB")}, ${oppName} ${O("REB")}.`);
  add("ast", T("AST") - O("AST"), 0.4, `Assists: Toronto ${T("AST")}, ${oppName} ${O("AST")}.`);
  // Lead with the gaps that pushed the result the way it went.
  const picked = c.filter((x) => x.good === won && x.weight >= 3).sort((a, b) => b.weight - a.weight);
  // Offensive and total rebounds tell the same story; keep the sharper one.
  return (picked.some((x) => x.key === "oreb") ? picked.filter((x) => x.key !== "reb") : picked).slice(0, 3);
}

const ord = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const NUMW = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const nw = (n: number) => NUMW[n] ?? String(n);
export const statLine = (r: any) => {
  const bits = [`${r.pts} points`];
  if (Number(r.reb) >= 5) bits.push(`${r.reb} rebounds`);
  if (Number(r.ast) >= 5) bits.push(`${r.ast} assists`);
  if (Number(r.stl) >= 3) bits.push(`${r.stl} steals`);
  if (Number(r.blk) >= 3) bits.push(`${r.blk} blocks`);
  return bits.length > 1 ? `${bits.slice(0, -1).join(", ")} and ${bits[bits.length - 1]}` : bits[0];
};

// ---------- Everything the page needs ----------
export const getGamePage = cache(async (slug: string) => {
  const game = await findGame(slug);
  if (!game) return null;
  const [grades, { data: boxRaw }, { data: teamRaw }, ctx, sum, { data: preview }, { data: vibes }] = await Promise.all([
    getLatestGrades(game.game_id),
    db.from("player_game_box").select("player_id, minutes, pts, reb, ast, stl, blk, tov, pf, fgm, fga, fg3m, fg3a, ftm, fta, oreb, dreb, plus_minus").eq("game_id", game.game_id).eq("team_side", "TOR"),
    db.from("team_game_box").select("team_side, traditional").eq("game_id", game.game_id),
    seasonContext(game),
    espnSummary(game),
    db.from("v_previews").select("game_date, picks, graded").eq("game_date", game.game_date).maybeSingle(),
    db.from("v_vibes").select("check_date, reading, score, label, summary, prior_score").gte("check_date", game.game_date).order("check_date", { ascending: true }).limit(3),
  ]);
  const espn = readEspn(sum);
  const gradeById = new Map(((grades?.rows as any[]) ?? []).map((r) => [Number(r.player_id), r]));
  const box = ((boxRaw as any[]) ?? []).map((b) => ({ ...b, ...(gradeById.get(Number(b.player_id)) ?? {}), minutes: Number(b.minutes ?? 0) }))
    .filter((b) => b.full_name).sort((a, b) => b.minutes - a.minutes);
  const tor = ((teamRaw as any[]) ?? []).find((t) => t.team_side === "TOR")?.traditional ?? null;
  const opp = ((teamRaw as any[]) ?? []).find((t) => t.team_side === "OPP")?.traditional ?? null;
  const oppName = teamName(game.opponent_abbr);
  const won = game.wl === "W";
  const hists = await history(game, box).catch(() => new Map<number, any[]>());
  const ms = milestones(game, box, hists);
  const norms = normals(game, box, hists);
  const boxN = box.map((b) => ({ ...b, normal: norms.get(Number(b.player_id)) ?? null }));
  const gctx = await gameContext(game, box, ctx.prev).catch(() => ({ missing: [] as string[], backToBack: false }));
  const flow = espn?.plays?.length ? gameFlow(espn.plays) : null;
  // The first post-game mood read: same-day post-game reading, else the next morning.
  const vibe = ((vibes as any[]) ?? []).find((v) => (v.check_date === game.game_date && v.reading !== "morning") || v.check_date > game.game_date) ?? null;

  // ---------- The plain recap (answer first) ----------
  const ranked = box.filter((r) => r.lab && r.lab !== "INC").sort((a, b) => Number(b.lab_score) - Number(a.lab_score));
  const scorer = [...box].sort((a, b) => b.pts - a.pts || b.minutes - a.minutes)[0];
  const best = ranked[0] ?? scorer;
  const oppTop = espn?.oppPlayers?.length ? [...espn.oppPlayers].sort((a, b) => b.pts - a.pts)[0] : null;
  const where = game.is_home ? (espn?.venue ? `at ${espn.venue}` : "at home") : espn?.city ? `in ${espn.city}` : "on the road";
  const verb = won ? `beat the ${espn?.oppName ?? oppName}` : `lost to the ${espn?.oppName ?? oppName}`;
  const ptsHi = Math.max(game.team_pts, game.opp_pts), ptsLo = Math.min(game.team_pts, game.opp_pts);
  const ot = espn && espn.quarters.length > 4 ? (espn.quarters.length === 5 ? " in overtime" : ` in ${nw(espn.quarters.length - 4)} overtimes`) : "";
  const streakTxt = ctx.streak >= 2 ? ` It was their ${ord(ctx.streak)} straight ${won ? "win" : "loss"}.` : "";
  const lead = `The Toronto Raptors ${verb} ${ptsHi}-${ptsLo}${ot} ${where} on ${longDay(game.game_date)}. ${won ? "The win" : "The loss"} ${won ? "moved" : "dropped"} Toronto to ${ctx.w}-${ctx.l}.${streakTxt}`;
  const parts: string[] = [];
  if (scorer) parts.push(`${scorer.full_name} led the Raptors with ${statLine(scorer)}.`);
  if (best && scorer && best.full_name !== scorer.full_name) parts.push(`By the Lab's grade, ${best.full_name} was their best player (${best.lab}): ${statLine(best)}${best.fga ? ` on ${best.fgm}-of-${best.fga} shooting` : ""}.`);
  else if (best?.lab) parts.push(`The Lab graded him ${/^[AF]/.test(best.lab) ? "an" : "a"} ${best.lab}, the best mark on the team.`);
  if (oppTop) parts.push(`${oppTop.name} led the ${oppName} with ${oppTop.pts} points.`);
  // Big nights by a player's own standard (top-3 of his Raptors career, or best of his season).
  const bigNights = boxN.filter((r) => r.normal?.rank && r.normal.rank.scope === "career").slice(0, 2);
  const RANKP = ["", "best", "second-best", "third-best"];
  for (const r of bigNights) parts.push(`For ${r.full_name} it was the ${RANKP[r.normal!.rank!.n]} game of his Raptors career by Game Score: ${statLine(r)}${r.normal!.seasonGames >= 3 ? `, against a season average of ${r.normal!.ppg.toFixed(1)} points` : ""}.`);
  const setting: string[] = [];
  if (gctx.missing.length) setting.push(`Toronto played without ${listNames(gctx.missing.slice(0, 5))}.`);
  if (gctx.backToBack) setting.push(`It was the second night of a back-to-back.`);
  const dec = deciders(tor, opp, won, oppName);
  const summary = [lead, parts.join(" "), setting.join(" ")].filter(Boolean);

  return {
    game, slug: gameSlug(game), oppName, won, box: boxN, tor, gctx, opp, espn, flow, ctx, ms, dec, vibe, preview: preview as any,
    grades, summary, scorer, best, oppTop,
    voters: grades?.voters ?? 0,
  };
});
export type GamePage = NonNullable<Awaited<ReturnType<typeof getGamePage>>>;
