/* eslint-disable @typescript-eslint/no-explicit-any */
// Chart Reels (Dec 6, 2026): one animated chart a day, from our own numbers.
//
//   Mon  Leader race     franchise leaders season by season (a different stat from Sunday's)
//   Tue  Record Watch    a current Raptor's running total, game by game, against the man just above him
//   Wed  Duel            two Raptors' careers side by side, the better number lit up
//   Thu  Countdown       the top five for one stat, revealed #5 to #1 (one entry per player)
//   Fri  Trend           this season vs the last 10 games for the current rotation, one nerdy stat
//   Sat  Count-up        one franchise number ticking up, then the top five
//   Sun  Weekly race     the existing stat race (key race:<week>), unchanged
//
// Each day's video renders once (key chart:<date>, or race:<week> on Sundays) and goes to Instagram (3 PM),
// Facebook (1 PM) and, on Tuesday, Thursday and Sunday, X (evening). Rotations move weekly, so a format
// doesn't repeat the same stat for weeks. Data: SQL functions in supabase/migrations/20261206_chart_reels.sql.
import { currentSeason } from "../nba";
import { PAIRS } from "../meta/engage";

type Queue = (key: string, comp: string, props: any, caption: string) => Promise<string | null>;

const addDays = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const weekday = (date: string) => new Date(date + "T12:00:00Z").getUTCDay(); // 0 = Sunday
/** Monday of the Toronto week (same as raceWeek in jobs.ts). */
const weekOf = (date: string) => addDays(date, -((weekday(date) + 6) % 7));
/** Week number since 1970: what every rotation keys on. */
const wk = (date: string) => Math.floor(Date.parse(weekOf(date) + "T12:00:00Z") / (7 * 86400000));
const pick = <T,>(list: T[], date: string, offset = 0) => list[(((wk(date) + offset) % list.length) + list.length) % list.length];

const comma = (n: number) => Math.round(n).toLocaleString("en-US");
const last = (n: string) => String(n).split(" ").slice(-1)[0];
const yr = (s: string) => Number(String(s).slice(0, 4));
const span = (a: string, b: string) => `${yr(a)}-${String(yr(b) + 1).slice(2)}`;

/** The key of the day's chart video. Sunday's is the weekly race. */
export const chartKey = (date: string) => (weekday(date) === 0 ? `race:${weekOf(date)}` : `chart:${date}`);
export const CHART_NAMES = ["Weekly stat race", "Leader race", "Record Watch", "Duel", "Countdown", "Trend", "Count-up"];
export const chartName = (date: string) => CHART_NAMES[weekday(date)];

/** Queue today's chart (Mon-Sat). Sunday's race is queued by raceJob in jobs.ts. */
export async function chartJob(db: any, date: string, queue: Queue, race: (stat: RaceStat, key: string) => Promise<string | null>) {
  switch (weekday(date)) {
    case 1: return race(pick(RACE_STATS, date, 3), `chart:${date}`); // three stats away from this week's Sunday race
    case 2: return paceJob(db, date, queue);
    case 3: return duelJob(db, date, queue);
    case 4: return countdownJob(db, date, queue);
    case 5: return trendJob(db, date, queue);
    case 6: return countupJob(db, date, queue);
    default: return null;
  }
}

// ---------- Leader race (shared with Sunday) ----------
export type RaceStat = { stat: string; title: string; unit: string };
export const RACE_STATS: RaceStat[] = [
  { stat: "pts", title: "Most points as a Raptor", unit: "points" },
  { stat: "reb", title: "Most rebounds as a Raptor", unit: "rebounds" },
  { stat: "ast", title: "Most assists as a Raptor", unit: "assists" },
  { stat: "fg3m", title: "Most threes as a Raptor", unit: "threes" },
  { stat: "stl", title: "Most steals as a Raptor", unit: "steals" },
  { stat: "blk", title: "Most blocks as a Raptor", unit: "blocks" },
  { stat: "gp", title: "Most games as a Raptor", unit: "games" },
];

// ---------- Tue: Record Watch ----------
const PACE_STATS = RACE_STATS.filter((s) => s.stat !== "gp");
const thin = (xs: number[], max = 160) => (xs.length <= max ? xs : Array.from({ length: max }, (_, i) => xs[Math.round((i * (xs.length - 1)) / (max - 1))]));

async function paceJob(db: any, date: string, queue: Queue) {
  const season = currentSeason(new Date(date + "T12:00:00Z"));
  for (let k = 0; k < PACE_STATS.length; k++) {
    const s = pick(PACE_STATS, date, k);
    const { data, error } = await db.rpc("video_totals", { p_stat: s.stat, p_season: season });
    if (error) throw new Error(error.message);
    const rows = ((data as any[]) ?? []).map((r) => ({ name: r.full_name, total: Number(r.total), games: Number(r.games), cur: Boolean(r.is_current) }));
    // The closest chase: a current Raptor with 82+ games, against whoever sits right above him (top 25 only).
    let best: { i: number; ratio: number } | null = null;
    rows.slice(1, 25).forEach((r, j) => {
      const i = j + 1;
      if (!r.cur || r.games < 82) return;
      const ratio = (rows[i - 1].total - r.total) / Math.max(1, rows[i - 1].total);
      if (ratio > 0 && ratio < 0.2 && (!best || ratio < best.ratio)) best = { i, ratio };
    });
    if (!best) continue;
    const me = rows[(best as any).i], them = rows[(best as any).i - 1];
    const [{ data: a }, { data: b }] = await Promise.all([
      db.rpc("video_series", { p_name: me.name, p_stat: s.stat }),
      db.rpc("video_series", { p_name: them.name, p_stat: s.stat }),
    ]);
    const sa = ((a as any[]) ?? []).map((r) => Number(r.cum)), sb = ((b as any[]) ?? []).map((r) => Number(r.cum));
    if (sa.length < 82 || sb.length < 2) continue;
    const thenAt = sb[Math.min(sa.length, sb.length) - 1];
    const ahead = sa.length <= sb.length ? me.total - thenAt : null; // vs the other man through the same number of games
    const gap = them.total - me.total + 1; // to pass him, not tie him
    const rank = (best as any).i + 1;
    const end = [
      `${gap.toLocaleString("en-US")} ${s.unit} to pass ${them.name} for ${ordinal(rank - 1)}.`,
      ahead === null ? `${last(them.name)} got there in ${comma(them.games)} games. ${last(me.name)} is at ${comma(me.games)}.`
        : ahead >= 0 ? `Through ${comma(sa.length)} games, ${last(me.name)} is ${comma(ahead)} ahead of ${last(them.name)}'s pace.`
        : `Through ${comma(sa.length)} games, ${last(me.name)} is ${comma(-ahead)} behind ${last(them.name)}'s pace.`,
    ];
    const props = {
      title: `${me.name} vs ${them.name}`, sub: `Record Watch: ${s.unit} as a Raptor, game by game`, unit: s.unit,
      a: { name: me.name, total: me.total, games: me.games, series: thin(sa) },
      b: { name: them.name, total: them.total, games: them.games, series: thin(sb) },
      rank, end,
    };
    const caption = `Record Watch: ${me.name} is ${ordinal(rank)} in Raptors history in ${s.unit} (${comma(me.total)}). ${end.join(" ")}`;
    return queue(`chart:${date}`, "pace", props, caption);
  }
  return null;
}

// ---------- Wed: Duel ----------
async function duelJob(db: any, date: string, queue: Queue) {
  for (let k = 0; k < PAIRS.length; k++) {
    const [x, y] = pick(PAIRS, date, k);
    const { data, error } = await db.rpc("video_career", { p_names: [x, y] });
    if (error) throw new Error(error.message);
    const by = new Map(((data as any[]) ?? []).map((r) => [r.full_name, r]));
    const a = by.get(x), b = by.get(y);
    if (!a || !b || Number(a.gp) < 82 || Number(b.gp) < 82) continue;
    const row = (label: string, key: string, dp = 1, suffix = "") => {
      if (a[key] == null || b[key] == null) return null; // a missing stat is left out, never counted as 0
      const va = Number(a[key]), vb = Number(b[key]);
      const f = (v: number) => `${key === "pm" && v > 0 ? "+" : ""}${v.toFixed(dp)}${suffix}`;
      return { label, a: va, b: vb, fa: f(va), fb: f(vb), win: va === vb ? 0 : va > vb ? 1 : -1 };
    };
    const rows = [row("Points", "ppg"), row("Rebounds", "rpg"), row("Assists", "apg"), row("True shooting", "ts", 1, "%"),
      row("Game Score", "gmsc"), row("Plus-minus", "pm"), row("Win %", "wpct", 1, "%")].filter((r): r is NonNullable<typeof r> => r !== null);
    if (rows.length < 5) continue;
    const side = (r: any) => ({ name: r.full_name, span: span(r.first_season, r.last_season), gp: Number(r.gp) });
    const winsA = rows.filter((r) => r.win > 0).length, winsB = rows.filter((r) => r.win < 0).length;
    const props = { title: "Better Raptor?", sub: "Per game, regular season, as a Raptor", a: side(a), b: side(b), rows, winsA, winsB };
    const lead = winsA === winsB ? `They split it ${winsA}-${winsB}.` : `${winsA > winsB ? x : y} takes ${Math.max(winsA, winsB)} of ${rows.length}.`;
    const caption = `Better Raptor: ${x} or ${y}? ${rows.length} numbers, per game, as a Raptor. ${lead}`;
    return queue(`chart:${date}`, "duel", props, caption);
  }
  return null;
}

// ---------- Thu: Countdown ----------
const COUNTDOWNS: { kind: string; title: string; sub: string; fmt: (v: number) => string; unit: string }[] = [
  { kind: "gmsc", title: "The best seasons in Raptors history", sub: "Game Score per game, 50+ games, one season per player", fmt: (v) => v.toFixed(1), unit: "Game Score" },
  { kind: "game", title: "The best single games in Raptors history", sub: "By Game Score, regular season, one game per player", fmt: (v) => v.toFixed(1), unit: "Game Score" },
  { kind: "ts", title: "The most efficient scoring seasons", sub: "True shooting, 18+ points a game, one season per player", fmt: (v) => `${v.toFixed(1)}%`, unit: "true shooting" },
  { kind: "per", title: "The best PER seasons as a Raptor", sub: "Player efficiency rating, 24+ minutes, one season per player", fmt: (v) => v.toFixed(1), unit: "PER" },
  { kind: "stocks", title: "The most disruptive defensive seasons", sub: "Steals + blocks per 36 minutes, one season per player", fmt: (v) => v.toFixed(1), unit: "stocks per 36" },
  { kind: "astpct", title: "The best playmaking seasons", sub: "Assist percentage, 24+ minutes, one season per player", fmt: (v) => `${v.toFixed(1)}%`, unit: "assist rate" },
  { kind: "g30", title: "The most 30-point games in one season", sub: "Regular season, one season per player", fmt: (v) => String(Math.round(v)), unit: "30-point games" },
  { kind: "fg3pg", title: "The most threes per game in a season", sub: "50+ games, one season per player", fmt: (v) => v.toFixed(1), unit: "threes a game" },
  { kind: "relts", title: "The most efficient seasons vs the league", sub: "True shooting above league average, 18+ points a game", fmt: (v) => `+${v.toFixed(1)}`, unit: "points of TS above league" },
];

async function countdownJob(db: any, date: string, queue: Queue) {
  for (let k = 0; k < COUNTDOWNS.length; k++) {
    const c = pick(COUNTDOWNS, date, k);
    const { data, error } = await db.rpc("video_countdown", { p_kind: c.kind });
    if (error) throw new Error(error.message);
    const rows = ((data as any[]) ?? []).filter((r) => r.v != null);
    if (rows.length < 5) continue;
    const items = rows.map((r, i) => ({ rank: i + 1, name: r.full_name, sub: r.sub, v: Number(r.v), label: c.fmt(Number(r.v)), detail: r.detail }));
    const props = { title: c.title, sub: c.sub, unit: c.unit, items };
    const caption = `${c.title}. ${c.sub}. #1: ${items[0].name}, ${items[0].sub} (${items[0].label}).`;
    return queue(`chart:${date}`, "countdown", props, caption);
  }
  return null;
}

// ---------- Fri: Trend ----------
const TRENDS: { key: string; title: string; sub: string; unit: string; dp: number; pct: boolean; sign?: boolean }[] = [
  { key: "ts", title: "Who's shooting better lately?", sub: "True shooting: season vs last 10 games", unit: "TS%", dp: 1, pct: true },
  { key: "gmsc", title: "Who's playing better lately?", sub: "Game Score per game: season vs last 10", unit: "Game Score", dp: 1, pct: false },
  { key: "usg", title: "Whose role is growing?", sub: "Usage rate: season vs last 10 games", unit: "usage", dp: 1, pct: true },
  { key: "pm", title: "Who's winning their minutes?", sub: "Plus-minus per game: season vs last 10", unit: "+/-", dp: 1, pct: false, sign: true },
  { key: "r3", title: "Who's living behind the arc?", sub: "Share of shots from three: season vs last 10", unit: "3PA rate", dp: 1, pct: true },
];

async function trendJob(db: any, date: string, queue: Queue) {
  const season = currentSeason(new Date(date + "T12:00:00Z"));
  const { data, error } = await db.rpc("video_trend", { p_season: season });
  if (error) throw new Error(error.message);
  const all = ((data as any[]) ?? []).slice(0, 7); // the rotation, by minutes
  for (let k = 0; k < TRENDS.length; k++) {
    const m = pick(TRENDS, date, k);
    const rows = all
      .filter((r) => r[`${m.key}_season`] != null && r[`${m.key}_last`] != null) // missing is missing, not 0
      .map((r) => ({ name: r.full_name, season: Number(r[`${m.key}_season`]), last: Number(r[`${m.key}_last`]) }))
      .filter((r) => Number.isFinite(r.season) && Number.isFinite(r.last) && !(m.key === "r3" && r.season === 0))
      .map((r) => ({ ...r, delta: Math.round((r.last - r.season) * 10) / 10 }))
      .sort((a, b) => b.delta - a.delta);
    // Worth a video only if someone actually moved.
    if (rows.length < 5 || Math.max(...rows.map((r) => Math.abs(r.delta))) < (m.key === "gmsc" || m.key === "pm" ? 1.5 : 2)) continue;
    const f = (v: number) => `${m.sign && v > 0 ? "+" : ""}${v.toFixed(m.dp)}${m.pct ? "%" : ""}`;
    const up = rows[0], down = rows[rows.length - 1];
    const end: string[] = [];
    if (up.delta > 0) end.push(`Biggest jump: ${up.name}, ${f(up.season)} to ${f(up.last)}.`);
    if (down.delta < 0) end.push(`Biggest drop: ${down.name}, ${f(down.season)} to ${f(down.last)}.`);
    const props = { title: m.title, sub: m.sub, unit: m.unit, pct: m.pct, sign: Boolean(m.sign), dp: m.dp,
      rows: rows.map((r) => ({ ...r, fs: f(r.season), fl: f(r.last), fd: `${r.delta > 0 ? "+" : ""}${r.delta.toFixed(m.dp)}` })), end };
    const caption = `${m.title} ${m.sub}, for the rotation. ${end.join(" ")}`;
    return queue(`chart:${date}`, "trend", props, caption);
  }
  return null;
}

// ---------- Sat: Count-up ----------
const COUNTUPS: { kind: string; title: string; unit: string }[] = [
  { kind: "g30", title: "Most 30-point games as a Raptor", unit: "30-point games" },
  { kind: "dd", title: "Most double-doubles as a Raptor", unit: "double-doubles" },
  { kind: "wins", title: "Most wins as a Raptor", unit: "wins" },
  { kind: "g2010", title: "Most 20-and-10 games as a Raptor", unit: "20-and-10 games" },
  { kind: "ftm", title: "Most free throws made as a Raptor", unit: "free throws" },
  { kind: "g10a", title: "Most 10-assist games as a Raptor", unit: "10-assist games" },
  { kind: "oreb", title: "Most offensive rebounds as a Raptor", unit: "offensive rebounds" },
  { kind: "pm", title: "Best plus-minus as a Raptor", unit: "plus-minus" },
  { kind: "g40", title: "Most 40-point games as a Raptor", unit: "40-point games" },
];

async function countupJob(db: any, date: string, queue: Queue) {
  for (let k = 0; k < COUNTUPS.length; k++) {
    const c = pick(COUNTUPS, date, k);
    const { data, error } = await db.rpc("video_countup", { p_kind: c.kind });
    if (error) throw new Error(error.message);
    const items = ((data as any[]) ?? []).map((r) => ({ name: r.full_name, v: Number(r.v) })).filter((r) => r.v > 0);
    if (items.length < 5) continue;
    const sign = c.kind === "pm" ? "+" : "";
    const props = { title: c.title, sub: "Regular season, 1995 to today", unit: c.unit, sign, items };
    const gap = items[0].v - items[1].v;
    const caption = `${c.title}: ${items[0].name}, ${sign}${comma(items[0].v)}. ${items[1].name} is next, ${comma(gap)} back.`;
    return queue(`chart:${date}`, "countup", props, caption);
  }
  return null;
}

export const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4] ?? "th"}`;
