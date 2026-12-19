// Beat the '19 Champs: the game engine. Pure functions, no I/O, so the browser and the
// server compute exactly the same series from the same code.
import RAW from "./pool.json";

export type Slot = 0 | 1 | 2 | 3 | 4;
export const SLOTS = ["Guard", "Guard", "Wing", "Forward", "Big"] as const;
const SLOT_KIND = ["G", "G", "W", "F", "B"] as const;

export type P = {
  i: number; id: number; name: string; season: string; gp: number; mpg: number; ppg: number; rpg: number; apg: number;
  spg: number; bpg: number; ts: number; relTs: number; usg: number; astPct: number; trbPct: number; blkPct: number; fg3: number;
  gmsc: number; rating: number; fits: Slot[];
};

// League pace by season (possessions per 48). Older, slower seasons get their per-minute work scaled up to a 100-pace game.
const PACE: Record<string, number> = {
  "1995-96": 91.8, "1996-97": 91.6, "1997-98": 91.8, "1998-99": 90.5, "1999-00": 94.7, "2000-01": 92.6, "2001-02": 92.0, "2002-03": 92.3,
  "2003-04": 91.5, "2004-05": 92.3, "2005-06": 91.7, "2006-07": 92.9, "2007-08": 93.5, "2008-09": 92.8, "2009-10": 93.6, "2010-11": 92.9,
  "2011-12": 92.2, "2012-13": 92.9, "2013-14": 94.8, "2014-15": 94.7, "2015-16": 96.5, "2016-17": 97.0, "2017-18": 98.0, "2018-19": 100.7,
  "2019-20": 100.8, "2020-21": 99.7, "2021-22": 98.8, "2022-23": 99.8, "2023-24": 99.1, "2024-25": 99.6, "2025-26": 100.2,
};

// League true shooting by season. Scoring got easier league-wide, so points are scaled to the 2018-19 league (56.0 TS%).
const LG_TS: Record<string, number> = {
  "1995-96": 54.2, "1996-97": 53.6, "1997-98": 52.4, "1998-99": 51.2, "1999-00": 52.3, "2000-01": 51.8, "2001-02": 52.0, "2002-03": 51.9,
  "2003-04": 51.6, "2004-05": 52.9, "2005-06": 53.6, "2006-07": 54.1, "2007-08": 54.0, "2008-09": 54.4, "2009-10": 54.3, "2010-11": 54.2,
  "2011-12": 52.7, "2012-13": 53.5, "2013-14": 54.1, "2014-15": 53.4, "2015-16": 54.1, "2016-17": 55.2, "2017-18": 55.6, "2018-19": 56.0,
  "2019-20": 56.4, "2020-21": 57.2, "2021-22": 56.6, "2022-23": 58.2, "2023-24": 58.0, "2024-25": 57.6, "2025-26": 58.1,
};

// Toronto's record and how the season ended.
export const SEASON_INFO: Record<string, { w: number; l: number; end: string }> = {
  "1995-96": { w: 21, l: 61, end: "Missed playoffs" }, "1996-97": { w: 30, l: 52, end: "Missed playoffs" }, "1997-98": { w: 16, l: 66, end: "Missed playoffs" },
  "1998-99": { w: 23, l: 27, end: "Missed playoffs" }, "1999-00": { w: 45, l: 37, end: "Lost first round" }, "2000-01": { w: 47, l: 35, end: "Lost East semis in 7" },
  "2001-02": { w: 42, l: 40, end: "Lost first round" }, "2002-03": { w: 24, l: 58, end: "Missed playoffs" }, "2003-04": { w: 33, l: 49, end: "Missed playoffs" },
  "2004-05": { w: 33, l: 49, end: "Missed playoffs" }, "2005-06": { w: 27, l: 55, end: "Missed playoffs" }, "2006-07": { w: 47, l: 35, end: "Lost first round" },
  "2007-08": { w: 41, l: 41, end: "Lost first round" }, "2008-09": { w: 33, l: 49, end: "Missed playoffs" }, "2009-10": { w: 40, l: 42, end: "Missed playoffs" },
  "2010-11": { w: 22, l: 60, end: "Missed playoffs" }, "2011-12": { w: 23, l: 43, end: "Missed playoffs" }, "2012-13": { w: 34, l: 48, end: "Missed playoffs" },
  "2013-14": { w: 48, l: 34, end: "Lost first round in 7" }, "2014-15": { w: 49, l: 33, end: "Swept in first round" }, "2015-16": { w: 56, l: 26, end: "Lost East finals" },
  "2016-17": { w: 51, l: 31, end: "Lost East semis" }, "2017-18": { w: 59, l: 23, end: "Lost East semis" }, "2018-19": { w: 58, l: 24, end: "Won the title" },
  "2019-20": { w: 53, l: 19, end: "Lost East semis in 7" }, "2020-21": { w: 27, l: 45, end: "Missed playoffs" }, "2021-22": { w: 48, l: 34, end: "Lost first round" },
  "2022-23": { w: 41, l: 41, end: "Lost play-in" }, "2023-24": { w: 25, l: 57, end: "Missed playoffs" }, "2024-25": { w: 30, l: 52, end: "Missed playoffs" },
  "2025-26": { w: 46, l: 36, end: "Lost first round in 7" },
};

// Which slots a player-season can fill, from how he actually played (assist and rebound shares, blocks).
function fitsFor(astPct: number, trbPct: number, blkPct: number): Slot[] {
  const out: Slot[] = [];
  if ((astPct >= 18 || trbPct < 8) && trbPct < 11) out.push(0, 1);
  if (trbPct >= 5.5 && trbPct < 12.5 && astPct < 30 && blkPct < 4) out.push(2);
  if (trbPct >= 9 && trbPct < 18 && astPct < 28) out.push(3);
  if (trbPct >= 12.5 || blkPct >= 3.5) out.push(4);
  return out;
}

// One number per player-season: Game Score per 36 minutes, scaled to a 100-pace game and to 2018-19
// scoring efficiency, then pulled toward a bench-level 8 when the sample is thin (few games or few minutes).
function rate(gmsc: number, mpg: number, gp: number, ppg: number, season: string) {
  const m = Math.max(mpg, 1);
  const lg = LG_TS[season] ?? 56;
  const per36 = (gmsc * 36) / m - ((ppg * 36) / m) * ((lg - 56) / lg);
  const pace = 100 / (PACE[season] ?? 100);
  const w = Math.sqrt(Math.min(1, gp / 35)) * Math.sqrt(Math.min(1, mpg / 24));
  // A little credit for winning: the box score misses defence and fit, and winning teams had more of both.
  const info = SEASON_INFO[season], win = info ? info.w / (info.w + info.l) : 0.5;
  return Math.round(((per36 * pace + (win - 0.5) * 4) * w + 8 * (1 - w)) * 10) / 10;
}

type Row = [number, string, string, number, number, number, number, number, number, number, number, number, number, number | null, number, number, number, number, number, number];
export const POOL: P[] = (RAW as Row[]).map((r, i) => ({
  i, id: r[0], name: r[1], season: r[2], gp: r[3], mpg: r[4], ppg: r[5], rpg: r[6], apg: r[7], spg: r[8], bpg: r[9], ts: r[10], relTs: r[11],
  usg: r[12], astPct: r[14], trbPct: r[15], blkPct: r[16], fg3: r[18], gmsc: r[19], rating: rate(r[19], r[4], r[3], r[5], r[2]), fits: fitsFor(r[14], r[15], r[16]),
}));

export const CHAMPS_SEASON = "2018-19";
// The 2019 title team's starting five in the Finals, each in his own slot.
const CHAMPS_IDS: [number, Slot][] = [[200768, 0], [201980, 1], [202695, 2], [1627783, 3], [201188, 4]];
export const CHAMPS: { p: P; slot: Slot }[] = CHAMPS_IDS.map(([id, slot]) => ({ p: POOL.find((x) => x.id === id && x.season === CHAMPS_SEASON)!, slot }));

export const SEASONS = Object.keys(SEASON_INFO).filter((s) => s !== CHAMPS_SEASON);
export const roster = (season: string) => POOL.filter((p) => p.season === season).sort((a, b) => b.mpg - a.mpg);
export const short = (season: string) => `'${season.slice(2, 4)}-${season.slice(5)}`;
export const yearTag = (season: string) => `'${season.slice(5)}`;

// ---- seeded randomness -------------------------------------------------------------
export function hash(s: string) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
export function rng(seed: string) {
  let a = hash(seed)();
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function normal(r: () => number) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// The wheel: six distinct seasons for a seed (five spins plus the one re-spin). Daily seeds are "d" + date.
// A wheel needs at least two seasons with a real star in the first five, or the day is unwinnable.
const STAR_SEASONS = new Set(POOL.filter((p) => p.rating >= 17 && p.season !== "2018-19").map((p) => p.season));
export function wheel(seed: string): string[] {
  for (let k = 0; ; k++) {
    const r = rng(`wheel:${seed}:${k}`);
    const s = [...SEASONS];
    for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
    const six = s.slice(0, 6);
    if (six.slice(0, 5).filter((x) => STAR_SEASONS.has(x)).length >= 2 || k > 20) return six;
  }
}

// ---- team strength -----------------------------------------------------------------
export type Pick = { p: P; slot: Slot };
export type Note = { text: string; pts: number };
export const OFF_SLOT = 3;

export function strength(five: Pick[]) {
  const notes: Note[] = [];
  let t = five.reduce((a, x) => a + x.p.rating, 0);
  const best = Math.max(...five.map((x) => x.p.rating));
  const star = Math.round(Math.max(0, (best - 16) * 0.35) * 10) / 10;
  if (star >= 0.5) notes.push({ text: `Star power (${five.find((x) => x.p.rating === best)!.p.name})`, pts: star });
  t += star;
  const off = five.filter((x) => !x.p.fits.includes(x.slot));
  for (const x of off) notes.push({ text: `${x.p.name} playing ${SLOTS[x.slot].toLowerCase()}, out of position`, pts: -OFF_SLOT });
  t -= OFF_SLOT * off.length;
  const maxAst = Math.max(...five.map((x) => x.p.astPct));
  if (maxAst < 20) notes.push({ text: "Nobody to run the offence", pts: -4 });
  else if (maxAst < 25) notes.push({ text: "Thin on playmaking", pts: -1.5 });
  t += maxAst < 20 ? -4 : maxAst < 25 ? -1.5 : 0;
  const maxReb = Math.max(...five.map((x) => x.p.trbPct)), maxBlk = Math.max(...five.map((x) => x.p.blkPct));
  if (maxReb < 12 && maxBlk < 3) { notes.push({ text: "No size: no rebounder, no rim protection", pts: -4 }); t -= 4; }
  else if (maxReb < 13.5) { notes.push({ text: "Light on the glass", pts: -1.5 }); t -= 1.5; }
  const usg = five.reduce((a, x) => a + x.p.usg, 0);
  if (usg > 118) { const pen = Math.round((usg - 118) * 0.3 * 10) / 10; notes.push({ text: "Too many guys who need the ball", pts: -pen }); t -= pen; }
  return { total: Math.round(t * 10) / 10, notes };
}

// Same formula for the champs as for you. No thumb on the scale beyond home court.
export const CHAMPS_STRENGTH = strength(CHAMPS);

// ---- the series ----------------------------------------------------------------------
export type Game = { n: number; home: "you" | "champs"; you: number; them: number; won: boolean };
export type Series = {
  games: Game[]; wins: number; losses: number; won: boolean; you: number; them: number; notes: Note[];
  mvp: { name: string; season: string; ppg: number }; line: string; edge: number;
};

const SD = 12;          // game-to-game swing, in points
const SCALE = 0.62;     // points of margin per point of team strength
const HOME = 3;         // home court, in points of margin
const CHAMPS_HOME = [true, true, false, false, true, false, true]; // 2-2-1-1-1, champs hold home court

export function play(seed: string, five: Pick[]): Series {
  const me = strength(five), them = CHAMPS_STRENGTH;
  const r = rng(`series:${seed}:${five.map((x) => `${x.p.i}.${x.slot}`).join(",")}`);
  const edge = (me.total - them.total) * SCALE;
  const games: Game[] = [];
  let w = 0, l = 0;
  const pts = five.map(() => 0);
  const usg = five.reduce((a, x) => a + x.p.usg * (x.p.ppg / Math.max(x.p.mpg, 1)), 0);
  while (w < 4 && l < 4) {
    const n = games.length + 1, champsHome = CHAMPS_HOME[n - 1];
    let m = edge + (champsHome ? -HOME : HOME) + normal(r) * SD;
    if (Math.abs(m) < 1) m = m < 0 ? -1 - Math.floor(r() * 3) : 1 + Math.floor(r() * 3);
    m = Math.round(m);
    const total = Math.round(214 + normal(r) * 12);
    const you = Math.round((total + m) / 2), them_ = you - m;
    const won = you > them_;
    if (won) w++; else l++;
    games.push({ n, home: champsHome ? "champs" : "you", you, them: them_, won });
    five.forEach((x, k) => { pts[k] += you * ((x.p.usg * (x.p.ppg / Math.max(x.p.mpg, 1))) / usg) * (0.8 + r() * 0.4) * 0.92; });
  }
  const top = pts.indexOf(Math.max(...pts));
  const won = w === 4, g = games.length;
  const line = won ? (l === 0 ? "Swept the champs" : `Beat the champs in ${g}`) : (w === 0 ? "Swept by the champs" : `Lost to the champs in ${g}`);
  return {
    games, wins: w, losses: l, won, you: me.total, them: them.total, notes: me.notes, line, edge,
    mvp: { name: five[top].p.name, season: five[top].p.season, ppg: Math.round((pts[top] / g) * 10) / 10 },
  };
}

// ---- codes: a run in one URL-safe string ----------------------------------------------
// "<seed>~<poolIndex base36><slot>-..." e.g. "d20261218~2f0-4k2-..."
export function encode(seed: string, five: Pick[]) { return `${seed}~${five.map((x) => `${x.p.i.toString(36)}${x.slot}`).join("-")}`; }
export function decode(code: string): { seed: string; five: Pick[] } | null {
  const m = /^([df][a-z0-9]{4,12})~([a-z0-9]{2,4}(?:-[a-z0-9]{2,4}){4})$/.exec(code);
  if (!m) return null;
  const five: Pick[] = [];
  for (const part of m[2].split("-")) {
    const slot = Number(part.slice(-1)), i = parseInt(part.slice(0, -1), 36);
    const p = POOL[i];
    if (!p || p.season === CHAMPS_SEASON || !(slot >= 0 && slot <= 4)) return null;
    five.push({ p, slot: slot as Slot });
  }
  if (new Set(five.map((x) => x.slot)).size !== 5 || new Set(five.map((x) => x.p.id)).size !== 5) return null;
  if (new Set(five.map((x) => x.p.season)).size !== 5) return null;
  return { seed: m[1], five: five.sort((a, b) => a.slot - b.slot) };
}
// A run may only use the six seasons its seed's wheel gives, so nobody can hand-build a dream five.
export function validRun(seed: string, five: Pick[]) {
  const w = new Set(wheel(seed));
  return five.every((x) => w.has(x.p.season));
}

// ---- the day --------------------------------------------------------------------------
export const LAUNCH = "2026-12-17";
export function torontoDay(d = new Date()) { return d.toLocaleDateString("en-CA", { timeZone: "America/Toronto" }); }
export const dailySeed = (day: string) => `d${day.replaceAll("-", "")}`;
export function dayNo(day: string) { return Math.max(1, Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${LAUNCH}T12:00:00Z`)) / 864e5) + 1); }

// The post people send (X, group chats). The series result leads as a plain sentence, then the five
// (what fans argue about), the series MVP, how today's field did, and one question worth replying to.
export function sharePost(seed: string, five: Pick[], s: Series, o: { beat?: number | null; runs?: number; badge?: string } = {}) {
  const head = s.won
    ? (s.losses === 0 ? "My Raptors five swept the 2019 champs." : `My Raptors five beat the 2019 champs in ${s.games.length}.`)
    : (s.wins === 0 ? "The 2019 champs swept my Raptors five." : `The 2019 champs beat my Raptors five in ${s.games.length}.`);
  const boxes = s.games.map((g) => (g.won ? "🟪" : "⬛")).join("");
  const names = [...five].sort((a, b) => a.slot - b.slot).map((x) => `${x.p.name.split(" ").slice(-1)[0]} ${yearTag(x.p.season)}`).join(" · ");
  const lines = [`${head} 🦖`, names, `${boxes} ${s.wins}-${s.losses}`, `Series MVP: ${s.mvp.name} ${yearTag(s.mvp.season)}, ${s.mvp.ppg} a game.`];
  if (o.beat != null && o.runs && o.runs >= 5) lines.push(`${o.beat}% of today's teams beat them.`);
  if (o.badge) lines.push(o.badge);
  const game = seed.startsWith("d") ? `Beat the '19 Champs #${dayNo(`${seed.slice(1, 5)}-${seed.slice(5, 7)}-${seed.slice(7, 9)}`)}` : "Beat the '19 Champs";
  lines.push("", s.won ? `Same spins, your picks. ${game}:` : `Who would you have taken? Same spins on ${game}:`);
  return lines.join("\n");
}
