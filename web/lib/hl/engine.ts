// Raptors Higher or Lower: the game engine. Pure functions, no I/O, so the browser and the server
// build exactly the same rounds from the same seed.
//
// Each round shows two Raptors player-seasons and one stat with the numbers hidden. You tap the one
// that's higher (or lower, when the round says so). One miss ends the run. A run is fully set by its
// seed, so a result is just "seed + streak": the miss is always round number `streak`.
import RAW from "./pool.json";
import { SEASON_INFO } from "@/lib/champs/engine";

export type P = {
  i: number; id: number; name: string; season: string; gp: number; mpg: number;
  ppg: number; rpg: number; apg: number; spg: number; bpg: number; fg3: number;
  pm: number | null; per: number | null; ts: number; usg: number; g30: number; dd: number;
};
type Row = [number, string, string, number, number, number, number, number, number, number, number, number | null, number | null, number, number, number, number];
export const POOL: P[] = (RAW as Row[]).map((r, i) => ({
  i, id: r[0], name: r[1], season: r[2], gp: r[3], mpg: r[4], ppg: r[5], rpg: r[6], apg: r[7], spg: r[8], bpg: r[9], fg3: r[10],
  pm: r[11], per: r[12], ts: r[13], usg: r[14], g30: r[15], dd: r[16],
}));

export type StatKey = "ppg" | "rpg" | "apg" | "spg" | "bpg" | "fg3" | "g30" | "dd" | "pm" | "per" | "ts" | "usg";
export type Stat = { key: StatKey; label: string; shortLabel: string; dec: number; kind: "box" | "count" | "adv"; minGap: number; weight: number; explain?: string };

// The menu. Box-score stats people know, two season counts, and the advanced numbers that tell a
// different story (plus-minus is where role players beat stars).
export const STATS: Record<StatKey, Stat> = {
  ppg: { key: "ppg", label: "Points per game", shortLabel: "points a game", dec: 1, kind: "box", minGap: 1, weight: 1 },
  rpg: { key: "rpg", label: "Rebounds per game", shortLabel: "rebounds a game", dec: 1, kind: "box", minGap: 0.6, weight: 1 },
  apg: { key: "apg", label: "Assists per game", shortLabel: "assists a game", dec: 1, kind: "box", minGap: 0.5, weight: 1 },
  spg: { key: "spg", label: "Steals per game", shortLabel: "steals a game", dec: 1, kind: "box", minGap: 0.2, weight: 0.7 },
  bpg: { key: "bpg", label: "Blocks per game", shortLabel: "blocks a game", dec: 1, kind: "box", minGap: 0.2, weight: 0.7 },
  fg3: { key: "fg3", label: "Threes made per game", shortLabel: "threes a game", dec: 1, kind: "box", minGap: 0.3, weight: 0.8 },
  g30: { key: "g30", label: "30-point games", shortLabel: "30-point games", dec: 0, kind: "count", minGap: 1, weight: 0.6, explain: "Games that season with 30 or more points." },
  dd: { key: "dd", label: "Double-doubles", shortLabel: "double-doubles", dec: 0, kind: "count", minGap: 2, weight: 0.6, explain: "Games that season with 10+ in two of points, rebounds, assists, steals, blocks." },
  pm: { key: "pm", label: "Plus-minus per game", shortLabel: "plus-minus a game", dec: 1, kind: "adv", minGap: 0.8, weight: 1.1, explain: "How many points Toronto outscored the other team by with him on the floor, per game." },
  per: { key: "per", label: "PER", shortLabel: "PER", dec: 1, kind: "adv", minGap: 1, weight: 0.8, explain: "Player efficiency rating: everything in the box score, per minute, in one number. League average is 15." },
  ts: { key: "ts", label: "True shooting %", shortLabel: "true shooting", dec: 1, kind: "adv", minGap: 1.5, weight: 0.8, explain: "Scoring efficiency that counts threes and free throws. Higher means more points per shot." },
  usg: { key: "usg", label: "Usage rate", shortLabel: "usage", dec: 1, kind: "adv", minGap: 1.5, weight: 0.6, explain: "Share of Toronto's plays that ended with him (a shot, free throws or a turnover) while he was on the floor." },
};
const KEYS = Object.keys(STATS) as StatKey[];
const EASY: StatKey[] = ["ppg", "rpg", "apg", "fg3"];

export const val = (p: P, k: StatKey) => p[k] as number | null;
export function fmt(v: number, k: StatKey) {
  const s = v.toFixed(STATS[k].dec);
  if (k === "pm") return v > 0 ? `+${s}` : v < 0 ? `−${s.slice(1)}` : s;
  if (k === "ts" || k === "usg") return `${s}%`;
  return s;
}

// Spread of each stat across the pool, so "close" means the same thing for blocks and for points.
const SD: Record<StatKey, number> = Object.fromEntries(KEYS.map((k) => {
  const xs = POOL.map((p) => val(p, k)).filter((x): x is number => x !== null);
  const m = xs.reduce((a, x) => a + x, 0) / xs.length;
  return [k, Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length)];
})) as Record<StatKey, number>;

// Who can appear for a stat. Counting stats skip deep-bench seasons, so it's never 0 vs 0 nobodies.
function eligible(p: P, k: StatKey) {
  if (val(p, k) === null) return false;
  if (k === "g30") return p.ppg >= 12;
  if (k === "dd") return p.rpg >= 5 || p.apg >= 4.5;
  return true;
}
// Bigger roles show up more often: a name you know makes the round. Fame = minutes that season times
// minutes across his whole Raptors career, so DeRozan '14 shows up far more than a one-year stopgap.
const CAREER: Record<number, number> = {};
for (const p of POOL) CAREER[p.id] = (CAREER[p.id] ?? 0) + p.gp * p.mpg;
const fame = (p: P) => Math.pow(p.gp * p.mpg, 1.2) * Math.pow(CAREER[p.id], 0.9);

// ---- seeded randomness (same generator as Champs) ------------------------------------------
function hash(s: string) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
function rng(seed: string) {
  let a = hash(seed)();
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function weighted<T>(r: () => number, xs: T[], w: (x: T) => number) {
  const ws = xs.map(w), tot = ws.reduce((a, x) => a + x, 0);
  let t = r() * tot;
  for (let i = 0; i < xs.length; i++) { t -= ws[i]; if (t <= 0) return xs[i]; }
  return xs[xs.length - 1];
}

// ---- rounds ---------------------------------------------------------------------------------
export type Round = { n: number; stat: StatKey; dir: "hi" | "lo"; a: P; b: P; answer: "a" | "b"; surprise: boolean };

function makeRound(seed: string, n: number, prev: Round[]): Round {
  const r = rng(`hl:${seed}:${n}`);
  const last = prev[prev.length - 1];
  const keys = n < 3 ? EASY : KEYS;
  const stat = weighted(r, keys.filter((k) => k !== last?.stat), (k) => STATS[k].weight);
  const dir: "hi" | "lo" = n >= 3 && r() < 0.25 ? "lo" : "hi";
  // Early rounds: a clear gap. Later: closer calls.
  const lo = Math.max(0.15, 1.0 - n * 0.055), hi = Math.max(0.9, 2.6 - n * 0.09);
  // Surprise rounds: the player with the smaller role has the bigger number. These are the
  // "wait, really?" ones, like Danny Green's plus-minus beating Kawhi's.
  const surprise = n >= 2 && r() < Math.min(0.5, 0.25 + n * 0.015);
  const recent = new Set(prev.slice(-3).flatMap((x) => [x.a.id, x.b.id]));
  const pool = POOL.filter((p) => eligible(p, stat) && !recent.has(p.id));
  const sd = SD[stat], gapMin = Math.max(STATS[stat].minGap, sd * lo), gapMax = Math.max(gapMin * 1.5, sd * hi);
  // Some rounds are teammates from the same season (who really carried that team?).
  const mates = r() < 0.35;
  let best: [P, P] | null = null;
  for (let t = 0; t < 400; t++) {
    const a = weighted(r, pool, fame);
    const same = mates && t < 200 ? pool.filter((p) => p.season === a.season && p.id !== a.id) : null;
    const b = same && same.length ? weighted(r, same, fame) : weighted(r, pool, fame);
    if (a.id === b.id) continue;
    const va = val(a, stat)!, vb = val(b, stat)!;
    const d = Math.abs(va - vb);
    if (d < gapMin) continue;
    if (!best) best = [a, b];
    if (d > gapMax) continue;
    if (surprise && t < 300) {
      // The bigger role (more points a game, or for points itself, more minutes) has the smaller number.
      const role = (p: P) => (stat === "ppg" ? p.mpg : p.ppg);
      const big = role(a) > role(b) ? a : b, small = big === a ? b : a;
      if (!(role(big) - role(small) >= (stat === "ppg" ? 2 : 2.5) && val(big, stat)! < val(small, stat)!)) continue;
    }
    best = [a, b];
    break;
  }
  const [a, b] = best ?? [pool[0], pool[1]];
  const va = val(a, stat)!, vb = val(b, stat)!;
  const answer = (dir === "hi") === (va > vb) ? "a" : "b";
  return { n, stat, dir, a, b, answer, surprise };
}

// Rounds 0..count-1 for a seed. Each round depends only on the seed and the three before it.
export function rounds(seed: string, count: number): Round[] {
  const out: Round[] = [];
  for (let n = 0; n < count; n++) out.push(makeRound(seed, n, out));
  return out;
}
// One more round on the end of a run (the browser builds rounds as you go).
export function extend(seed: string, prev: Round[]): Round[] { return [...prev, makeRound(seed, prev.length, prev)]; }
export const MAX_STREAK = 250;

// ---- the day ---------------------------------------------------------------------------------
export const LAUNCH = "2026-12-18";
export function torontoDay(d = new Date()) { return d.toLocaleDateString("en-CA", { timeZone: "America/Toronto" }); }
export const dailySeed = (day: string) => `d${day.replaceAll("-", "")}`;
export const dayOf = (seed: string) => `${seed.slice(1, 5)}-${seed.slice(5, 7)}-${seed.slice(7, 9)}`;
export function dayNo(day: string) { return Math.max(1, Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${LAUNCH}T12:00:00Z`)) / 864e5) + 1); }

// ---- codes: a finished run in one URL-safe string, "<seed>~<streak>" ------------------------------
export const encode = (seed: string, streak: number) => `${seed}~${streak}`;
export function decode(code: string): { seed: string; streak: number } | null {
  const m = /^([df][a-z0-9]{4,12})~(\d{1,3})$/.exec(code);
  if (!m) return null;
  const streak = Number(m[2]);
  if (streak > MAX_STREAK) return null;
  return { seed: m[1], streak };
}

// ---- labels ---------------------------------------------------------------------------------------
export const short = (season: string) => `'${season.slice(2, 4)}-${season.slice(5)}`;
export const yearTag = (season: string) => `'${season.slice(5)}`;
export const last = (name: string) => name.split(" ").filter((w) => !/^(Jr\.?|Sr\.?|II|III)$/.test(w)).slice(-1)[0];
export function record(season: string) { const s = SEASON_INFO[season]; return s ? `${s.w}-${s.l}` : ""; }
export const question = (r: Round) => `${r.dir === "hi" ? "Higher" : "Lower"}: ${STATS[r.stat].label}`;

// The one-line story of a round, e.g. "Danny Green '19: +8.0. Kawhi Leonard '19: +5.9."
export function reveal(r: Round) {
  return `${r.a.name} ${yearTag(r.a.season)}: ${fmt(val(r.a, r.stat)!, r.stat)}. ${r.b.name} ${yearTag(r.b.season)}: ${fmt(val(r.b, r.stat)!, r.stat)}.`;
}

// The text people paste: no link (the caller adds it).
export function shareText(seed: string, streak: number, miss: Round | null) {
  const head = seed.startsWith("d") ? `Raptors Higher or Lower #${dayNo(dayOf(seed))} 🦖` : "Raptors Higher or Lower 🦖";
  const boxes = streak <= 30
    ? (Array.from({ length: streak }, () => "🟪").join("") + "⬛").replace(/((?:🟪|⬛){10})/gu, "$1\n").trim()
    : `🟪 x ${streak} ⬛`;
  const out = miss ? `\nOut on: ${last(miss.a.name)} ${yearTag(miss.a.season)} vs ${last(miss.b.name)} ${yearTag(miss.b.season)}, ${STATS[miss.stat].shortLabel}` : "";
  return `${head}\nStreak: ${streak}\n${boxes}${out}`;
}
