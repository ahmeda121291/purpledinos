// Streak badges for the three games. One ladder of seven names; each game sets its own bar.
// Badges are earned for good: a broken streak never takes one away. Kept in this browser.
export type Game = "hl" | "raptordle" | "champs";
export type Tier = { i: number; name: string; color: string };

export const TIERS: Tier[] = [
  { i: 0, name: "Hatchling", color: "#A8A29A" },
  { i: 1, name: "905 Call-Up", color: "#7FD69A" },
  { i: 2, name: "Jurassic Park", color: "#6FB4F0" },
  { i: 3, name: "Purple Era", color: "#B9A4F0" },
  { i: 4, name: "We The North", color: "#9A72F5" },
  { i: 5, name: "Four Bounces", color: "#D9B878" },
  { i: 6, name: "Larry O'B", color: "#F3D9A0" },
];

export const GAMES: Record<Game, { title: string; at: number[]; unit: (n: number) => string; what: string }> = {
  hl: { title: "Higher or Lower", at: [5, 10, 15, 25, 40, 60, 100], unit: (n) => `${n} in a row`, what: "best streak" },
  raptordle: { title: "Raptordle", at: [3, 7, 14, 30, 60, 100, 200], unit: (n) => `${n}-day streak`, what: "best daily streak" },
  champs: { title: "Beat the '19 Champs", at: [1, 2, 3, 5, 10, 20, 40], unit: (n) => `${n} daily title${n === 1 ? "" : "s"}`, what: "daily wheels won" },
};

export function tierFor(game: Game, n: number): Tier | null {
  const at = GAMES[game].at;
  let t = -1;
  at.forEach((x, i) => { if (n >= x) t = i; });
  return t >= 0 ? TIERS[t] : null;
}
export function nextFor(game: Game, n: number): { tier: Tier; at: number; left: number } | null {
  const at = GAMES[game].at, i = at.findIndex((x) => n < x);
  return i < 0 ? null : { tier: TIERS[i], at: at[i], left: at[i] - n };
}
export const badgeLine = (game: Game, n: number) => {
  const t = tierFor(game, n);
  return t ? `🏅 ${t.name} (${GAMES[game].unit(GAMES[game].at[t.i])})` : "";
};

const LS = "pd_badges";
export function bests(): Record<Game, number> {
  try { return { hl: 0, raptordle: 0, champs: 0, ...JSON.parse(localStorage.getItem(LS) || "{}") }; } catch { return { hl: 0, raptordle: 0, champs: 0 }; }
}
// Saves a new value if it beats the best. Returns the badge earned by this result, if it's new.
export function record(game: Game, n: number): { best: number; fresh: Tier | null } {
  const b = bests(), before = b[game] ?? 0;
  if (n <= before) return { best: before, fresh: null };
  b[game] = n;
  try { localStorage.setItem(LS, JSON.stringify(b)); } catch { /* private mode */ }
  const t0 = tierFor(game, before), t1 = tierFor(game, n);
  return { best: n, fresh: t1 && (!t0 || t1.i > t0.i) ? t1 : null };
}
