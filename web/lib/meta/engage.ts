/* eslint-disable @typescript-eslint/no-explicit-any */
// Engagement posts (proposed Dec 6 2026): polls on Instagram, real questions on Facebook, fewer hashtags.
//
// Switch: app_settings.engage_mode = off (default) | live
//   off   everything posts exactly as before; /cards/social shows what "live" would look like
//   live  the changes below apply to every new post
//
// Instagram (polls through the Graph API's caption add-on, feed posts only, 2-4 options, 3 days):
//   take of the day      + Agree / Disagree poll
//   post-game carousel   + "Your player of the game?" poll with the top three Lab grades
//   ig_predict  (new)    game days, 3 hours before tip: who leads Toronto in scoring tonight (4 players)
//   ig_thisorthat (new)  off days Mon-Sat, 6 PM: two Raptors' careers side by side, "Better Raptor?"
//   hashtags             #Raptors #WeTheNorth (+ the player's tag on single-player posts); #NBA dropped
// Facebook (Pages can't post polls through the API, so the question goes in the caption):
//   game-day preview     ends with "Your call: what's the final score tonight?"
//   recap                ends with "Who was your player of the game?"
//   take of the day      ends with one specific question (written with the take)
//   fb_question (new)    weekly, Friday 7 PM (Saturday if Friday is a game day): one fan question, no link
// Questions are real questions. Facebook demotes "comment YES if..." style bait, so never write that.
import { db as anon } from "../supabase";
import { getNextGame } from "../feeds";
import { fmtTime, fmtDay } from "../schedule";
import type { Built, Kind } from "./build";
import { takeBallot } from "./ballots";

export const ENGAGE_KINDS = ["ig_predict", "ig_thisorthat", "fb_question"] as const;

const last = (n: string) => String(n).split(" ").slice(-1)[0];
const tagOf = (name: string) => `#${String(name).normalize("NFD").replace(/[^A-Za-z]/g, "")}`;
const OLD_TAGS = "#Raptors #WeTheNorth #NBA";

/** Poll options must be 1-25 characters and unique; we use last names, full names when two match. */
export function pollOptions(names: string[]) {
  const lasts = names.map(last);
  return names.map((n, i) => (lasts.filter((l) => l === lasts[i]).length > 1 ? n : lasts[i]).slice(0, 25)).slice(0, 4);
}

// Facebook: the question goes right above the link line, so it's read before the link.
const ask = (caption: string, q: string) => {
  const lines = caption.split("\n");
  const i = lines.findIndex((l) => /https?:\/\//.test(l));
  if (i < 0) return `${caption}\n\n${q}`;
  lines.splice(i, 0, q, "");
  return lines.join("\n");
};
const withTags = (caption: string, player?: string | null) =>
  caption.replace(OLD_TAGS, player ? `#Raptors #WeTheNorth ${tagOf(player)}` : "#Raptors #WeTheNorth");

/** Apply the engagement changes to a post that was already built. Pure: used by the poster and the preview gallery. */
export function decorate(kind: Kind, b: Built | null): Built | null {
  if (!b) return b;
  const p = b.payload ?? {};
  switch (kind) {
    case "ig_take": // the poll matches the question printed on the card (render.tsx takeBallot)
      return { ...b, caption: withTags(b.caption), payload: { ...p, poll: takeBallot(p).options } };
    case "ig_postgame": {
      const names = (p.top ?? []).map((t: any) => t.name);
      if (names.length < 2) return { ...b, caption: withTags(b.caption) };
      const lines = b.caption.split("\n");
      lines.splice(1, 0, "Your player of the game? Vote in the poll.");
      return { ...b, caption: withTags(lines.join("\n")), payload: { ...p, poll: pollOptions(names.slice(0, 3)) } };
    }
    case "ig_milestone":
      { const lines = withTags(b.caption, p.name).split("\n"); lines.splice(1, 0, "New normal or one-off? Vote in the poll."); return { ...b, caption: lines.join("\n"), payload: { ...p, poll: ["New normal", "One-off"] } }; }
    case "ig_statweek":
      return { ...b, caption: withTags(b.caption, p.name) };
    case "ig_reel": case "ig_raptordle": case "ig_launch":
      return { ...b, caption: withTags(b.caption) };
    case "fb_gameday":
      return { ...b, caption: ask(b.caption, "Your call: what's the final score tonight?") };
    case "fb_recap":
      return { ...b, caption: ask(b.caption, "Who was your player of the game?") };
    case "fb_take":
      return p.fb?.question ? { ...b, caption: ask(b.caption, p.fb.question) } : b;
    default:
      return b;
  }
}

// ---------- Game-day scoring poll (Instagram) ----------
export async function predictData(db: any = anon) {
  const next = await getNextGame();
  if (!next) return null;
  // Toronto's last five games, and who scored in them.
  const { data: games } = await db.from("games").select("game_id").order("game_date", { ascending: false }).limit(5);
  const ids = ((games as any[]) ?? []).map((g) => g.game_id);
  if (ids.length < 3) return null;
  const { data: rows } = await db.from("v_player_games").select("player_id, full_name, pts, minutes").in("game_id", ids);
  const by = new Map<string, { name: string; pts: number[] }>();
  for (const r of (rows as any[]) ?? []) {
    if (!r.minutes || Number(r.minutes) <= 0) continue;
    const k = String(r.player_id);
    if (!by.has(k)) by.set(k, { name: r.full_name, pts: [] });
    by.get(k)!.pts.push(Number(r.pts) || 0);
  }
  const top = [...by.values()].filter((x) => x.pts.length >= 3)
    .map((x) => ({ name: x.name, ppg: Math.round((10 * x.pts.reduce((a, b) => a + b, 0)) / x.pts.length) / 10, high: Math.max(...x.pts), games: x.pts.length }))
    .sort((a, b) => b.ppg - a.ppg).slice(0, 4);
  if (top.length < 2) return null;
  return { opp: next.opponent, home: next.isHome, tip: fmtTime(next.tipISO), day: fmtDay(next.tipISO), span: ids.length, top };
}

export function igPredict(d: any): Built {
  const caption = [
    `Who leads the Raptors in scoring tonight? Vote in the poll.`,
    `Game day: Raptors ${d.home ? "vs" : "at"} the ${d.opp}, ${d.tip} ET.`,
    `Over the last ${d.span} games: ${d.top.map((t: any) => `${t.name} ${Number(t.ppg).toFixed(1)}`).join(", ")} points a game.`,
    "Grades for every Raptor after the final: link in bio.",
    "",
    "#Raptors #WeTheNorth",
  ].join("\n");
  return { caption, payload: { ...d, poll: pollOptions(d.top.map((t: any) => t.name)) }, slides: 1 };
}

// ---------- This or that: two Raptors' careers (Instagram, off days) ----------
// Pairs are fixed (names only); every number is read from our database when the post is built.
export const PAIRS: [string, string][] = [
  ["DeMar DeRozan", "Kyle Lowry"], ["Vince Carter", "Chris Bosh"], ["Pascal Siakam", "DeMar DeRozan"], ["Kyle Lowry", "Damon Stoudamire"],
  ["Fred VanVleet", "Jose Calderon"], ["Scottie Barnes", "Pascal Siakam"], ["Jonas Valanciunas", "Jakob Poeltl"], ["Chris Bosh", "Pascal Siakam"],
  ["Vince Carter", "DeMar DeRozan"], ["OG Anunoby", "Morris Peterson"], ["Serge Ibaka", "Antonio Davis"], ["Immanuel Quickley", "Fred VanVleet"],
  ["Scottie Barnes", "Chris Bosh"], ["Jose Calderon", "Kyle Lowry"],
];
const yr = (s: string) => Number(String(s).slice(0, 4));

async function career(db: any, name: string) {
  const { data } = await db.from("v_player_games").select("pts, reb, ast, season_id").eq("full_name", name).eq("season_type", "Regular Season").limit(2000);
  const rows = (data as any[]) ?? [];
  if (rows.length < 50) return null;
  const avg = (k: string) => (Math.round((10 * rows.reduce((a, r) => a + (Number(r[k]) || 0), 0)) / rows.length) / 10).toFixed(1);
  const seasons = rows.map((r) => r.season_id).sort();
  return { name, gp: rows.length, ppg: avg("pts"), rpg: avg("reb"), apg: avg("ast"), from: yr(seasons[0]), to: yr(seasons[seasons.length - 1]) + 1 };
}

export async function thisOrThatData(date: string, db: any = anon) {
  const start = Math.floor(Date.parse(date + "T12:00:00Z") / 86400000);
  for (let i = 0; i < PAIRS.length; i++) {
    const [a, b] = PAIRS[(start + i) % PAIRS.length];
    const [x, y] = await Promise.all([career(db, a), career(db, b)]);
    if (x && y) return { a: x, b: y };
  }
  return null;
}

const span = (c: any) => `${c.from}-${String(c.to).slice(2)}`;
export function igThisOrThat(d: any): Built {
  const line = (c: any) => `${c.name} (${span(c)}): ${c.ppg} pts, ${c.rpg} reb, ${c.apg} ast in ${c.gp} games.`;
  const caption = [
    `Better Raptor: ${d.a.name} or ${d.b.name}? Vote in the poll.`,
    line(d.a),
    line(d.b),
    "Regular season, as a Raptor. Every career, game by game: link in bio.",
    "",
    "#Raptors #WeTheNorth",
  ].join("\n");
  return { caption, payload: { ...d, poll: pollOptions([d.a.name, d.b.name]) }, slides: 1 };
}

// ---------- Weekly fan question (Facebook) ----------
// Real questions people want to answer. No numbers, so nothing to check; rotates by week.
export const QUESTIONS: { q: string; sub: string; slots?: string[] }[] = [
  { q: "Your all-time Raptors starting five?", sub: "Five names, any era. Bench is optional.", slots: ["PG", "SG", "SF", "PF", "C"] },
  { q: "Best Raptors game you ever watched?", sub: "In the building, at a bar or on the couch. Which one and why." },
  { q: "Which current Raptor is the most underrated?", sub: "The guy who doesn't get enough credit for what he does." },
  { q: "One move you'd make before the trade deadline?", sub: "Keep it realistic: who goes, who comes back.", slots: ["Out", "In"] },
  { q: "Best Raptors dunk of all time?", sub: "There's an obvious answer. Is there a better one?" },
  { q: "Best draft pick in Raptors history?", sub: "Value for where they were taken counts." },
  { q: "Which Raptors team was the most fun to watch?", sub: "Not allowed: 2019. Everything else is fair game." },
  { q: "Who's the most important Raptor for the rest of this season?", sub: "Not the best player. The one this season depends on." },
  { q: "Which Raptors record will never be broken?", sub: "Points, assists, a single game, a streak. Your pick." },
  { q: "First Raptor you were a fan of?", sub: "The jersey, the poster, the guy who got you watching." },
  { q: "What's the one thing this team has to fix first?", sub: "Shooting, defence, the bench, something else?" },
  { q: "Most underrated moment in Raptors history?", sub: "Not the shot. Something smaller that still matters to you." },
];

export function questionData(date: string) {
  const week = Math.floor(Date.parse(date + "T12:00:00Z") / (7 * 86400000));
  return { ...QUESTIONS[week % QUESTIONS.length], label: "Fan question" };
}

export function fbQuestion(d: any): Built {
  return { caption: `${d.q}\n\n${d.sub}`, payload: d, slides: 1 };
}
