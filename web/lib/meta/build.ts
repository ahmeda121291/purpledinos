/* eslint-disable @typescript-eslint/no-explicit-any */
// What goes in each Instagram and Facebook post, built from our own numbers.
// Every builder returns { caption, payload, slides, link? } or null when there's nothing worth posting.
// The payload is stored with the post, so the image always matches the caption.
import { db } from "../supabase";
import { getGamePage, gameHref, gameSlug, longDay } from "../game";
import { teamName } from "../teams";
import { getNextGame } from "../feeds";
import { getSchedule, fmtDay, fmtTime } from "../schedule";
import { dailyRecap, lastWeekBoard, etToday } from "../raptordle";
import { SITE } from "../slug";
import { SHOW_COUNTS_FROM, SHOW_BOARD_FROM } from "../counts";
import type { Take } from "./take";
import { oneBig } from "@/lib/oneNumber";

export type Platform = "ig" | "fb" | "igs"; // igs = Instagram Stories
export type Kind =
  | "ig_postgame" | "ig_raptordle" | "ig_statweek" | "ig_milestone" | "ig_take"
  | "fb_recap" | "fb_gameday" | "fb_raptordle" | "fb_schedule" | "fb_take"
  | "igs_raptordle" | "igs_gameday" | "igs_final" | "igs_grade"
  | "ig_reel" | "fb_reel" // video Reels (lib/video/jobs.ts renders them)
  | "ig_launch" | "fb_launch" | "igs_launch" // launch burst, Dec 5-7 2026 (lib/meta/launch.ts)
  | "ig_predict" | "ig_thisorthat" | "fb_question"; // engagement posts (lib/meta/engage.ts, engage_mode = live)
export type Built = { caption: string; payload: any; slides: number; link?: string | null };

export const KIND_META: Record<Kind, { platform: Platform; name: string; when: string }> = {
  ig_postgame: { platform: "ig", name: "Post-game carousel", when: "About an hour after the final" },
  ig_raptordle: { platform: "ig", name: "Raptordle: today + yesterday", when: "Daily, 9 AM" },
  ig_take: { platform: "ig", name: "Take of the day", when: "Retired Dec 6 (the chart Reel took its slot)" },
  ig_statweek: { platform: "ig", name: "Stat of the week", when: "Sundays, 3 PM" },
  ig_milestone: { platform: "ig", name: "Milestone", when: "Day after a career high, 3 PM" },
  fb_recap: { platform: "fb", name: "Game recap + link", when: "About an hour after the final" },
  fb_gameday: { platform: "fb", name: "Game day preview + link", when: "Game days, 5 hours before tip (not before noon)" },
  fb_raptordle: { platform: "fb", name: "Raptordle weekly + link", when: "Wednesdays, noon" },
  fb_schedule: { platform: "fb", name: "The week ahead + link", when: "Mondays, 10 AM" },
  fb_take: { platform: "fb", name: "Take of the day + link", when: "Off days only (no game today or yesterday), 5 PM" },
  igs_raptordle: { platform: "igs", name: "Story: Raptordle", when: "Daily, 9 AM" },
  igs_gameday: { platform: "igs", name: "Story: game-day matchup", when: "Game days, 2 hours before tip" },
  igs_final: { platform: "igs", name: "Story: final score", when: "About 20 minutes after the final" },
  igs_grade: { platform: "igs", name: "Story: top grade", when: "Morning after a game, 10 AM" },
  ig_reel: { platform: "ig", name: "Reel", when: "Raptordle 9 AM, chart Reel daily 3 PM (Sunday: stat race), Final Reel after games, Quote Reel 11 AM day after" },
  fb_reel: { platform: "fb", name: "Reel", when: "Chart Reel daily 1 PM (Sunday: stat race), Final Reel after games, Quote Reel 11 AM day after" },
  ig_launch: { platform: "ig", name: "Launch: Raptors history card", when: "Launch weekend only" },
  fb_launch: { platform: "fb", name: "Launch: history + link", when: "Launch weekend only" },
  igs_launch: { platform: "igs", name: "Story: launch card", when: "Launch weekend only" },
  ig_predict: { platform: "ig", name: "Poll: who leads in scoring tonight", when: "Game days, 3 hours before tip" },
  ig_thisorthat: { platform: "ig", name: "Poll: better Raptor, this or that", when: "Retired Dec 6 (Wednesday's Duel Reel replaces it)" },
  fb_question: { platform: "fb", name: "Fan question (no link)", when: "Fridays 7 PM (Saturday if Friday is a game day)" },
};

const IG_TAGS = "#Raptors #WeTheNorth #NBA";
export const fbLink = (path: string, campaign: string) => `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=facebook&utm_medium=social&utm_campaign=${campaign}`;
const last = (n: string) => String(n).split(" ").slice(-1)[0];
const an = (g: string) => (/^[AF]/.test(g) ? "an" : "a");
const lc = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
// "Free throws made: Toronto 21 of 31, Spurs 30 of 34." -> "free throws made (Toronto 21 of 31, Spurs 30 of 34)."
const decider = (line: string) => { const [k, v] = line.split(/:\s(.+)/); return v ? `${lc(k)} (${v.replace(/\.$/, "")}).` : line; };
const shortDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });

// ---------- After a game (shared by the IG carousel and the FB recap) ----------
export async function postgameData(game?: any) {
  if (!game) {
    const { data } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home").order("game_date", { ascending: false }).limit(1).maybeSingle();
    game = data;
  }
  if (!game) return null;
  const p = await getGamePage(gameSlug(game));
  if (!p) return null;
  const graded = p.box.filter((r: any) => r.lab && r.lab !== "INC").sort((a: any, b: any) => Number(b.lab_score) - Number(a.lab_score));
  if (!graded.length) return null;
  const top = graded.slice(0, 3).map((r: any) => ({
    name: r.full_name, lab: r.lab, pts: r.pts, reb: r.reb, ast: r.ast, fgm: r.fgm, fga: r.fga, min: Math.round(r.minutes),
    normal: r.normal?.line ?? "",
  }));
  const quarters = (p.espn?.quarters ?? []).map((q: any) => ({ tor: q.tor, opp: q.opp }));
  // The rough night: the lowest grade among players who played real minutes (not one of the top three).
  const lowRow = graded.filter((r: any) => Number(r.minutes) >= 15).slice(-1)[0];
  const low = lowRow && graded.indexOf(lowRow) >= 3 ? { name: lowRow.full_name, lab: lowRow.lab, pts: lowRow.pts, fgm: lowRow.fgm, fga: lowRow.fga, min: Math.round(lowRow.minutes) } : null;
  return {
    gameId: p.game.game_id, date: p.game.game_date, dateLong: longDay(p.game.game_date), opp: p.oppName, oppAbbr: p.game.opponent_abbr,
    home: p.game.is_home, won: p.won, us: p.game.team_pts, them: p.game.opp_pts, record: `${p.ctx.w}-${p.ctx.l}`,
    streak: p.ctx.streak, venue: p.espn?.venue ?? null, quarters, top,
    deciders: p.dec.map((d: any) => d.line), oppTop: p.oppTop ? { name: p.oppTop.name, pts: p.oppTop.pts } : null,
    missing: p.gctx.missing.slice(0, 3), href: gameHref(p.game), team: teamTable(p.tor, p.opp),
    low, verdict: verdictOf(p.won, p.dec.map((d: any) => d.line)[0]),
  };
}

// The one-line verdict on the post-game cards, from the stat that decided the game. Plain, no hype.
export function verdictOf(won: boolean, decider?: string) {
  const k = String(decider ?? "").split(":")[0].toLowerCase();
  if (/free throw/.test(k)) return won ? "Won it at the line" : "Lost it at the line";
  if (/three/.test(k)) return won ? "Won it from three" : "Lost it from three";
  if (/field goal|shooting/.test(k)) return won ? "Outshot and outscored them" : "Outshot and outscored";
  if (/rebound/.test(k)) return won ? "Owned the glass" : "Beaten on the glass";
  if (/turnover/.test(k)) return won ? "Won the turnover battle" : "Gave it away";
  return won ? "Got it done" : "Came up short";
}

// [label, Toronto, opponent, 1 if Toronto was better / -1 if the opponent was / 0]
function teamTable(t: any, o: any) {
  if (!t || !o) return [];
  const n = (x: any, k: string) => Number(x?.[k] ?? 0);
  const pct = (x: any, m: string, a: string) => (n(x, a) ? (100 * n(x, m)) / n(x, a) : 0);
  const cmp = (a: number, b: number, lowGood = false) => (a === b ? 0 : (a > b) !== lowGood ? 1 : -1);
  return [
    ["Field goals", `${pct(t, "FGM", "FGA").toFixed(1)}%`, `${pct(o, "FGM", "FGA").toFixed(1)}%`, cmp(pct(t, "FGM", "FGA"), pct(o, "FGM", "FGA"))],
    ["Threes", `${n(t, "FG3M")}/${n(t, "FG3A")}`, `${n(o, "FG3M")}/${n(o, "FG3A")}`, cmp(n(t, "FG3M"), n(o, "FG3M"))],
    ["Free throws", `${n(t, "FTM")}/${n(t, "FTA")}`, `${n(o, "FTM")}/${n(o, "FTA")}`, cmp(n(t, "FTM"), n(o, "FTM"))],
    ["Rebounds", String(n(t, "REB")), String(n(o, "REB")), cmp(n(t, "REB"), n(o, "REB"))],
    ["Turnovers", String(n(t, "TOV")), String(n(o, "TOV")), cmp(n(t, "TOV"), n(o, "TOV"), true)],
  ];
}

export function igPostgame(d: any): Built {
  const head = `${d.won ? "Raptors win" : "Raptors lose"} ${d.us}-${d.them} ${d.home ? "vs" : "at"} the ${d.opp}. ${d.record} on the season.`;
  const t = d.top[0];
  const lines = [
    head,
    `Best grade from the Lab: ${t.name}, ${an(t.lab)} ${t.lab} (${t.pts} pts, ${t.reb} reb, ${t.ast} ast).`,
    "Swipe for the top three grades and what decided it.",
    "Full box score and grades for every player: link in bio.",
    "",
    IG_TAGS,
  ];
  return { caption: lines.join("\n"), payload: d, slides: 3 };
}

export function fbRecap(d: any): Built {
  const link = fbLink(d.href, "recap");
  const t = d.top[0];
  const caption = [
    `Final: Raptors ${d.us}, ${d.opp} ${d.them}. Toronto is ${d.record}.`,
    `${t.name} had the best night by the Lab's grade (${t.lab}): ${t.pts} points, ${t.reb} rebounds, ${t.ast} assists.`,
    d.deciders[0] ? `What decided it: ${decider(d.deciders[0])}` : "",
    "",
    `Box score, grades for every player and the full recap: ${link}`,
  ].filter((x, i, a) => x || (i > 0 && a[i - 1])).join("\n");
  return { caption, payload: d, slides: 1, link };
}

// ---------- Raptordle ----------
export async function raptordleData(adminDb: any, today = etToday()) {
  const r = await dailyRecap(adminDb, today);
  if (!r) return null;
  const y = r.y && r.y.answer ? {
    no: r.y.no, answer: r.y.answer, played: r.y.played, solved: r.y.solved,
    pct: r.y.played ? Math.round((100 * r.y.solved) / r.y.played) : null, dist: r.y.dist, showRate: r.y.played >= SHOW_COUNTS_FROM,
  } : null;
  return { no: r.no, date: today, y };
}

export function igRaptordle(d: any): Built {
  const lines = [`Raptordle #${d.no} is up. One Raptor, eight guesses, stats as the only clues.`];
  if (d.y) lines.push(d.y.showRate ? `Yesterday's answer was ${d.y.answer}. ${d.y.pct}% of players got it.` : `Yesterday's answer was ${d.y.answer}.`);
  lines.push("Play free at the link in bio. New puzzle every day at midnight.", "", "#Raptors #WeTheNorth #Raptordle");
  return { caption: lines.join("\n"), payload: d, slides: d.y ? 2 : 1 };
}

export async function fbRaptordleData(adminDb: any, today = etToday()) {
  const [board, recap] = await Promise.all([lastWeekBoard(adminDb, today).catch(() => null), dailyRecap(adminDb, today).catch(() => null)]);
  if (!recap) return null;
  const rows = board && board.rows.length >= SHOW_BOARD_FROM ? board.rows.map((r: any) => ({ rank: r.rank, name: r.name, points: r.points, solved: r.solved, played: r.played })) : null;
  return { no: recap.no, board: rows, from: board?.from ?? null, to: board?.to ?? null };
}

export function fbRaptordle(d: any): Built {
  const link = fbLink("/raptordle", "raptordle");
  const caption = d.board
    ? `Last week's Raptordle leaders: ${d.board.slice(0, 3).map((r: any) => `${r.name} (${r.points} pts)`).join(", ")}. A new week means a fresh board.\n\nOne Raptor a day, eight guesses, stats as the only clues. Free, no account needed: ${link}`
    : `Raptordle #${d.no} is live. Guess the mystery Raptor in eight tries using only his stats as a Raptor. A new puzzle every day at midnight.\n\nFree, no account needed: ${link}`;
  return { caption, payload: d, slides: 1, link };
}

// ---------- Stat of the week: the best single game by Game Score in the last 7 days ----------
export async function statWeekData(today = etToday()) {
  const from = new Date(Date.parse(today + "T12:00:00Z") - 7 * 86400000).toISOString().slice(0, 10);
  const { data } = await db.from("v_player_games").select("game_id, game_date, full_name, player_id, pts, reb, ast, stl, blk, fgm, fga, fg3m, ts_pct, game_score, minutes")
    .gte("game_date", from).lt("game_date", today).order("game_score", { ascending: false }).limit(1);
  const r = (data as any[])?.[0];
  if (!r) return null;
  const { data: g } = await db.from("games").select("opponent_abbr, is_home, wl, team_pts, opp_pts").eq("game_id", r.game_id).maybeSingle();
  // How it ranks among his own games this season.
  const { data: season } = await db.from("v_player_games").select("game_score").eq("player_id", r.player_id).gte("game_date", "2026-10-01").lt("game_date", today);
  const better = ((season as any[]) ?? []).filter((x) => Number(x.game_score) > Number(r.game_score)).length;
  const bigKey = Number(r.pts) >= 20 || (Number(r.reb) < 12 && Number(r.ast) < 10) ? "pts" : Number(r.reb) >= Number(r.ast) ? "reb" : "ast";
  return {
    name: r.full_name, date: r.game_date, opp: teamName((g as any)?.opponent_abbr), home: (g as any)?.is_home, wl: (g as any)?.wl,
    pts: r.pts, reb: r.reb, ast: r.ast, stl: r.stl, blk: r.blk, fgm: r.fgm, fga: r.fga, fg3m: r.fg3m, ts: r.ts_pct != null ? Math.round(Number(r.ts_pct) * 1000) / 10 : null,
    big: String(r[bigKey]), bigLabel: bigKey === "pts" ? "points" : bigKey === "reb" ? "rebounds" : "assists",
    seasonRank: better + 1, seasonGames: ((season as any[]) ?? []).length,
  };
}

export function igStatWeek(d: any): Built {
  const rank = d.seasonRank === 1 && d.seasonGames >= 5 ? ` His best game of the season by Game Score.` : "";
  const caption = [
    `Stat of the week: ${d.big} ${d.bigLabel} from ${d.name} ${d.home ? "vs" : "at"} the ${d.opp} on ${shortDate(d.date)}.`,
    `The full line: ${d.pts} pts, ${d.reb} reb, ${d.ast} ast on ${d.fgm}-of-${d.fga} shooting.${rank}`,
    "Every Raptors game since 1995 is in the Stats Lab: link in bio.",
    "",
    IG_TAGS,
  ].join("\n");
  return { caption, payload: d, slides: 1 };
}

// ---------- Milestones: Raptors career highs set in the latest game ----------
export async function milestoneData(gameId?: string) {
  if (!gameId) {
    const { data } = await db.from("games").select("game_id").order("game_date", { ascending: false }).limit(1).maybeSingle();
    gameId = (data as any)?.game_id;
  }
  if (!gameId) return null;
  const { data: box } = await db.from("v_player_games").select("player_id, full_name, pts, reb, ast, game_date").eq("game_id", gameId);
  const { data: g } = await db.from("games").select("game_date, opponent_abbr, is_home").eq("game_id", gameId).maybeSingle();
  const found: any[] = [];
  for (const b of (box as any[]) ?? []) {
    for (const [k, label, min] of [["pts", "points", 15], ["reb", "rebounds", 10], ["ast", "assists", 8]] as const) {
      if (Number(b[k]) < min) continue;
      const [{ data: prev }, { count }] = await Promise.all([
        db.from("v_player_games").select(k).eq("player_id", b.player_id).lt("game_date", b.game_date).order(k, { ascending: false }).limit(1).maybeSingle(),
        db.from("v_player_games").select("game_id", { count: "exact", head: true }).eq("player_id", b.player_id).lt("game_date", b.game_date),
      ]);
      if ((count ?? 0) >= 20 && prev && Number(b[k]) > Number((prev as any)[k]))
        found.push({ name: b.full_name, stat: label, value: Number(b[k]), prev: Number((prev as any)[k]), games: count, margin: Number(b[k]) - Number((prev as any)[k]) });
    }
  }
  if (!found.length || !g) return null;
  found.sort((a, b) => b.value - a.value);
  return { gameId, date: (g as any).game_date, opp: teamName((g as any).opponent_abbr), home: (g as any).is_home, ...found[0], others: found.slice(1, 3) };
}

export function igMilestone(d: any): Built {
  const caption = [
    `Career high: ${d.name} ${d.stat === "points" ? "scored" : "had"} ${d.value} ${d.stat} ${d.home ? "vs" : "at"} the ${d.opp}, the most in his ${d.games + 1} games as a Raptor. His previous high was ${d.prev}.`,
    ...d.others.map((o: any) => `Also a career high: ${o.name}, ${o.value} ${o.stat}.`),
    "Every Raptor's career, game by game: link in bio.",
    "",
    IG_TAGS,
  ].join("\n");
  return { caption, payload: d, slides: 1 };
}

// ---------- Game day (Facebook) ----------
export async function gamedayData() {
  const next = await getNextGame();
  if (!next) return null;
  const date = new Date(next.tipISO).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const { data: pv } = await db.from("v_previews").select("content, picks").eq("game_date", date).maybeSingle();
  const c = (pv as any)?.content;
  return {
    date, opp: next.opponent, oppAbbr: next.opponentAbbr || null, home: next.isHome, tip: fmtTime(next.tipISO), day: fmtDay(next.tipISO), venue: next.venue ?? null,
    headline: c?.headline ?? null, one: c?.one_number ? { big: oneBig(c.one_number), label: c.one_number.label } : null,
    hasPreview: Boolean(c),
  };
}

export function fbGameday(d: any): Built {
  const link = fbLink(d.hasPreview ? `/preview/${d.date}` : "/schedule", "gameday");
  const caption = [
    `Game day: Raptors ${d.home ? "vs" : "at"} the ${d.opp}, ${d.tip} ET.`,
    d.headline ? d.headline : "",
    d.one ? `The one number: ${d.one.big} (${lc(d.one.label.replace(/\.$/, ""))}).` : "",
    "",
    `The preview and the Lab's three calls for tonight: ${link}`,
    "After the final, grade every Raptor on the game page.",
  ].filter((x, i, a) => x || (i > 0 && a[i - 1])).join("\n");
  return { caption, payload: d, slides: 1, link };
}

// ---------- The week ahead (Facebook, Mondays) ----------
export async function scheduleData(today = etToday()) {
  const end = new Date(Date.parse(today + "T12:00:00Z") + 7 * 86400000).toISOString().slice(0, 10);
  const games = (await getSchedule()).filter((g) => g.dateET >= today && g.dateET < end && !g.done);
  if (!games.length) return null;
  return { from: today, games: games.map((g) => ({ day: fmtDay(g.tipISO), time: g.tbd ? "TBD" : fmtTime(g.tipISO), opp: g.oppShort, home: g.home, tv: g.tv })) };
}

export function fbSchedule(d: any): Built {
  const link = fbLink("/schedule", "schedule");
  const n = d.games.length;
  const caption = [
    `The Raptors play ${n === 1 ? "once" : `${n} times`} this week:`,
    ...d.games.map((g: any) => `${g.day}: ${g.home ? "vs" : "at"} ${g.opp}, ${g.time} ET${g.tv ? ` (${g.tv})` : ""}`),
    "",
    `Full schedule and results: ${link}`,
  ].join("\n");
  return { caption, payload: d, slides: 1, link };
}

// ---------- Take of the day (IG noon, FB 5 PM, different wording on each) ----------
export function igTake(t: Take): Built {
  const vibe = t.kind === "vibe" && (t.facts as any)?.themes?.length;
  const lines = [vibe ? `Vibe check: Raptors fans are at ${t.facts.score} out of 100 today. ${t.ig.take}` : `Take of the day: ${t.ig.take}`];
  if (t.credit) lines.push(`${t.credit}.`);
  if (vibe) lines.push("Swipe for the three storylines and who's getting the love and the heat.");
  lines.push("More numbers like this every day: link in bio.", "", IG_TAGS);
  return { caption: lines.join("\n"), payload: { ...t, side: "ig" }, slides: vibe ? 3 : 1 };
}

export function fbTake(t: Take): Built {
  const link = fbLink(t.path, `take_${t.kind}`);
  const where = t.kind === "vibe" ? "Today's full read" : t.kind === "stat" ? "Dig into any Raptor's numbers" : "Everything Raptors writers are saying today";
  const caption = [`${t.fb.headline}.`.replace(/\.\.$/, "."), "", t.fb.take, t.credit ? `${t.credit}.` : "", "", `${where}: ${link}`]
    .filter((x, i, a) => x || (i > 0 && a[i - 1])).join("\n");
  return { caption, payload: { ...t, side: "fb" }, slides: 1, link };
}

// ---------- Instagram Stories (no captions; links can't be added through the API) ----------
export const storyOf = (payload: any): Built => ({ caption: "", payload, slides: 1 });

// Launch burst: the fact already carries both captions; the card is the same shape everywhere.
export const igLaunch = (f: any): Built => ({ caption: f.ig, payload: f, slides: 1 });
export const fbLaunch = (f: any): Built => ({ caption: f.fb, payload: f, slides: 1, link: f.fb.match(/https?:\/\/\S+/)?.[0] ?? null });
