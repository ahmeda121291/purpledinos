/* eslint-disable @typescript-eslint/no-explicit-any */
// The Stats Lab desk: the numbers turned into answers. Talking points a podcaster can read on air,
// who's hot and who's cold, which lineups work, and a cheat sheet for the next game.
// Every sentence is built from our own tables and ESPN's standings and schedule. Nothing is written
// by a model, so there is no number here that the data didn't produce.
import { cache } from "react";
import { db } from "./supabase";
import { getCurrentSeason, getLineups, getRecordWatch } from "./data";
import { getTeamPulse, ordinal, type Team } from "./teamPulse";
import { getSchedule, type Game } from "./schedule";
import { getInjuries, type Injury } from "./feeds";

const TZ = "America/Toronto";
const r1 = (n: number) => Math.round(n * 10) / 10;
const f1 = (n: number) => r1(n).toFixed(1);
const signed = (n: number, d = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(d)}`;
const wl = (w: number, l: number) => `${w}–${l}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const etDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const dayGap = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

export type FormRow = {
  id: number; name: string; last: string; gp: number; recent: number; missed: number;
  min: number; minL5: number; pts: number; ptsL5: number; ts: number; tsL5: number; gmsc: number; gmscL5: number; delta: number;
};
export type Point = { id: string; kicker: string; text: string; big: string; sub: string };
export type Unit = { group_id: string; name: string; minutes: number; net_rtg: number; off_rtg: number; def_rtg: number };

const ts = (pts: number, fga: number, fta: number) => (fga + 0.44 * fta > 0 ? (pts / (2 * (fga + 0.44 * fta))) * 100 : 0);

// Last 5 appearances against the season, for every player who plays real minutes.
async function getForm(season: string, teamDates: string[]): Promise<FormRow[]> {
  const { data } = await db.from("v_player_games")
    .select("player_id, full_name, game_date, minutes, pts, fga, fta, game_score")
    .eq("season_id", season).eq("season_type", "Regular Season").order("game_date");
  const by = new Map<number, any[]>();
  for (const g of (data as any[]) ?? []) {
    if (Number(g.minutes ?? 0) <= 0) continue;
    const list = by.get(g.player_id) ?? [];
    list.push(g);
    by.set(g.player_id, list);
  }
  const last5Team = teamDates.slice(-5);
  const rows: FormRow[] = [];
  for (const [id, gs] of by) {
    if (gs.length < 6) continue;
    const l5 = gs.slice(-5);
    const sum = (xs: any[], k: string) => xs.reduce((a, g) => a + Number(g[k] ?? 0), 0);
    const avg = (xs: any[], k: string) => sum(xs, k) / xs.length;
    const min = avg(gs, "minutes");
    if (min < 14) continue;
    const recent = l5.filter((g) => last5Team.includes(g.game_date)).length;
    const name = String(gs[0].full_name);
    const row: FormRow = {
      id, name, last: name.split(" ").slice(1).join(" ") || name, gp: gs.length, recent, missed: last5Team.length - recent,
      min: r1(min), minL5: r1(avg(l5, "minutes")), pts: r1(avg(gs, "pts")), ptsL5: r1(avg(l5, "pts")),
      ts: r1(ts(sum(gs, "pts"), sum(gs, "fga"), sum(gs, "fta"))), tsL5: r1(ts(sum(l5, "pts"), sum(l5, "fga"), sum(l5, "fta"))),
      gmsc: r1(avg(gs, "game_score")), gmscL5: r1(avg(l5, "game_score")), delta: 0,
    };
    row.delta = r1(row.gmscL5 - row.gmsc);
    rows.push(row);
  }
  return rows.sort((a, b) => b.delta - a.delta);
}

const CAT: Record<string, [string, string]> = {
  points: ["point", "points"], rebounds: ["rebound", "rebounds"], assists: ["assist", "assists"], steals: ["steal", "steals"],
  blocks: ["block", "blocks"], threes: ["three", "threes"], games: ["game", "games"],
};

export const getLabDesk = cache(async () => {
  const [season, pulse, sched, watch, injuries] = await Promise.all([
    getCurrentSeason(), getTeamPulse(), getSchedule().catch(() => [] as Game[]), getRecordWatch(6).catch(() => []), getInjuries().catch(() => [] as Injury[]),
  ]);
  const sid = season?.season_id ?? "";
  const done = sched.filter((g) => g.done && !g.playoffs);
  const teamDates = pulse.series.map((g: any) => String(g.date));
  const [form, trios, worstTrios, duos, worstDuos, fives] = await Promise.all([
    getForm(sid, teamDates),
    getLineups(3, 60, 3), getLineups(3, 60, 2, true), getLineups(2, 100, 3), getLineups(2, 100, 2, true),
    db.from("v_lineups").select("group_id, minutes, possessions, off_rtg, def_rtg, net_rtg, raw").eq("season_id", sid).eq("group_size", 5).eq("garbage_filtered", false).order("minutes", { ascending: false }).limit(3),
  ]);
  const unit = (u: any): Unit => ({ group_id: String(u.group_id), name: u.name ?? String(u.raw?.GROUP_NAME ?? "").split(" - ").join(" · "), minutes: Number(u.minutes), net_rtg: Number(u.net_rtg), off_rtg: Number(u.off_rtg), def_rtg: Number(u.def_rtg) });
  const lineups = {
    trios: (trios as any[]).map(unit), worstTrios: (worstTrios as any[]).map(unit),
    duos: (duos as any[]).map(unit), worstDuos: (worstDuos as any[]).map(unit),
    fives: ((fives.data as any[]) ?? []).map(unit),
  };

  const { tor, teams, splits, ups, downs, ahead } = pulse as any;
  // Players listed as out don't belong in form talk or milestone watch for the next game.
  const outNames = new Set(injuries.filter((x) => /^out$/i.test(String(x.status))).map((x) => x.name));
  const out = form.filter((f) => f.recent === 0 || outNames.has(f.name));
  const playing = form.filter((f) => !out.includes(f));
  const watchable = (watch as any[]).filter((w) => !outNames.has(w.full_name));
  const hot = playing.filter((f) => f.recent >= 3 && f.delta >= 1.5).slice(0, 3);
  const cold = [...playing].reverse().filter((f) => f.recent >= 3 && f.delta <= -1.5).slice(0, 3);

  // ---- Talking points: a fixed order of the most useful angles, first five that the data supports.
  const points: Point[] = [];
  if (tor && tor.wins + tor.losses >= 8) {
    // Pythagorean record: what the point differential says the record should be.
    const exp = tor.ppg ** 14 / (tor.ppg ** 14 + tor.oppg ** 14);
    const gp = tor.wins + tor.losses, ew = Math.round(exp * gp);
    if (Math.abs(ew - tor.wins) >= 2) {
      const better = ew > tor.wins;
      points.push({ id: "luck", kicker: better ? "Better than the record" : "Living on the edge",
        text: `The Raptors are ${wl(tor.wins, tor.losses)}, but their point differential (${signed(tor.diff)} a game) is what a ${wl(ew, gp - ew)} team usually has. ${better ? "They've played better than their record, which tends to catch up." : "They've won more than their margins say they should, which is hard to keep up."}`,
        big: wl(ew, gp - ew), sub: `record their point differential points to (actual ${wl(tor.wins, tor.losses)})` });
    }
  }
  if (hot[0]) {
    const h = hot[0];
    points.push({ id: "hot", kicker: "Who's hot", text: `${h.name} is averaging ${f1(h.ptsL5)} points on ${f1(h.tsL5)}% true shooting over his last 5 games, up from ${f1(h.pts)} and ${f1(h.ts)}% on the season.`, big: f1(h.ptsL5), sub: `${h.name}, points a game over his last 5 (season ${f1(h.pts)})` });
  }
  const bestPair = lineups.duos[0] ?? lineups.trios[0];
  if (bestPair && bestPair.net_rtg > 0) {
    const names = bestPair.name.split(" · ");
    const who = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
    points.push({ id: "unit", kicker: "The combo that works", text: `With ${who} on the floor together, the Raptors outscore opponents by ${f1(bestPair.net_rtg)} points per 100 possessions in ${Math.round(bestPair.minutes)} minutes this season.`, big: signed(bestPair.net_rtg), sub: `per 100 possessions with ${who} together` });
  }
  const close = splits.find((s: any) => s.label === "Within 5 points");
  const vsWin = splits.find((s: any) => s.label === "vs winning teams"), vsLose = splits.find((s: any) => s.label === "vs losing teams");
  const lopsided = (s: any) => (s ? Math.abs(s.w - s.l) / Math.max(1, s.w + s.l) : 0);
  if (vsWin && vsLose && vsWin.w + vsWin.l >= 4 && lopsided(vsWin) >= lopsided(close)) {
    points.push({ id: "split", kicker: "Who they beat", text: `The Raptors are ${wl(vsWin.w, vsWin.l)} against teams with winning records and ${wl(vsLose.w, vsLose.l)} against teams below .500.`, big: wl(vsWin.w, vsWin.l), sub: `against teams with winning records (${wl(vsLose.w, vsLose.l)} against the rest)` });
  } else if (close && close.w + close.l >= 4) {
    points.push({ id: "split", kicker: "Close games", text: `The Raptors are ${wl(close.w, close.l)} in games decided by 5 points or fewer.`, big: wl(close.w, close.l), sub: "in games decided by 5 points or fewer" });
  }
  const m = watchable.filter((w) => CAT[w.category] && Number(w.gap) > 0).sort((a, b) => a.gap - b.gap)[0];
  if (m) {
    const [one, many] = CAT[m.category];
    points.push({ id: "milestone", kicker: "Milestone watch", text: `${m.full_name} is ${m.gap} ${m.gap === 1 ? one : many} from passing ${m.next_name} for ${ordinal(m.rank_now - 1)} on the Raptors' all-time ${many} list.`, big: String(m.gap), sub: `${m.gap === 1 ? one : many} for ${m.full_name} to pass ${m.next_name}` });
  }
  const trend = ups[0] ?? downs[0];
  if (trend) {
    const up = trend === ups[0];
    const desc: Record<string, string> = {
      ortg: `scoring ${f1(Math.abs(trend.delta))} ${trend.delta > 0 ? "more" : "fewer"} points per 100 possessions than their season average`,
      drtg: `allowing ${f1(Math.abs(trend.delta))} ${trend.delta < 0 ? "fewer" : "more"} points per 100 possessions than their season average`,
      ts_pct: `shooting ${f1(Math.abs(trend.delta))} points ${trend.delta > 0 ? "better" : "worse"} by true shooting than their season average`,
      tov_pct: `turning it over on ${f1(Math.abs(trend.delta))}% ${trend.delta < 0 ? "fewer" : "more"} possessions than their season average`,
      fg3_pct: `hitting ${f1(Math.abs(trend.delta))}% ${trend.delta > 0 ? "more" : "fewer"} of their threes than their season average`,
      fta: `getting to the line ${f1(Math.abs(trend.delta))} ${trend.delta > 0 ? "more" : "fewer"} times a game than their season average`,
      oreb: `grabbing ${f1(Math.abs(trend.delta))} ${trend.delta > 0 ? "more" : "fewer"} offensive rebounds a game than their season average`,
    };
    if (desc[trend.key]) points.push({ id: "trend", kicker: up ? "What's getting better" : "What's slipping", text: `Over the last 10 games, the Raptors are ${desc[trend.key]} (${f1(trend.season)} → ${f1(trend.last10)}).`, big: `${f1(trend.season)} → ${f1(trend.last10)}`, sub: `${trend.label}, season → last 10` });
  }
  if (cold[0]) {
    const c = cold[0];
    points.push({ id: "cold", kicker: "Who's cold", text: `${c.name} is averaging ${f1(c.ptsL5)} points on ${f1(c.tsL5)}% true shooting over his last 5 games, down from ${f1(c.pts)} and ${f1(c.ts)}% on the season.`, big: f1(c.ptsL5), sub: `${c.name}, points a game over his last 5 (season ${f1(c.pts)})` });
  }
  if (ahead && ahead.games >= 5) {
    const tag = ahead.oppPct > 0.53 ? "a tough stretch" : ahead.oppPct < 0.47 ? "a soft stretch" : "about an average stretch";
    points.push({ id: "ahead", kicker: "The road ahead", text: `The Raptors' next ${ahead.games} opponents win ${`.${String(Math.round(ahead.oppPct * 1000)).padStart(3, "0")}`} of their games combined, ${tag}, with ${plural(ahead.home, "home game")}.`, big: `.${String(Math.round(ahead.oppPct * 1000)).padStart(3, "0")}`, sub: `next ${ahead.games} opponents' combined win rate` });
  }

  // ---- Next game cheat sheet.
  const next = sched.find((g) => !g.done && !g.live) ?? null;
  let nextGame: any = null;
  if (next) {
    const opp: Team | undefined = (teams as Team[]).find((t) => t.abbr === next.oppAbbr);
    const lastDone = done.at(-1);
    const rest = lastDone ? dayGap(lastDone.dateET, etDay(next.tipISO)) - 1 : null;
    const meetings = done.filter((g) => g.oppAbbr === next.oppAbbr);
    nextGame = {
      tipISO: next.tipISO, home: next.home, opp: next.opp, oppShort: next.oppShort, oppAbbr: next.oppAbbr, logo: next.logo, tv: next.tv,
      rest: rest == null ? null : rest <= 0 ? "Second night of a back-to-back" : `${plural(rest, "day")} of rest`,
      them: opp ? { record: wl(opp.wins, opp.losses), seed: opp.seed, conf: opp.conf, diff: opp.diff, l10: wl(opp.l10.w, opp.l10.l), streak: opp.streak, power: opp.powerRank, ppg: opp.ppg, oppg: opp.oppg } : null,
      us: tor ? { record: wl(tor.wins, tor.losses), seed: tor.seed, conf: "East", diff: tor.diff, l10: wl(tor.l10.w, tor.l10.l), streak: tor.streak, power: tor.powerRank, ppg: tor.ppg, oppg: tor.oppg } : null,
      meetings: meetings.map((g) => ({ date: g.dateET, home: g.home, wl: g.wl, us: g.us, them: g.them })),
      injuries: injuries.slice(0, 8),
      watch: watchable.filter((w) => CAT[w.category] && Number(w.gap) > 0 && Number(w.gap) <= 25).slice(0, 4).map((w) => {
        const [one, many] = CAT[w.category];
        return { text: `${w.full_name} needs ${w.gap} ${w.gap === 1 ? one : many} to pass ${w.next_name} for ${ordinal(w.rank_now - 1)} all-time` };
      }),
    };
  }

  return { season: sid, points: points.slice(0, 5), form: playing, out: out.map((f) => f.name), hot, cold, lineups, nextGame, pulse };
});
