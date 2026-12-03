// The Lab grade, same formula as the database (lab_score3 / lab_letter3, v3 from 2026-12-03), for
// live box scores that aren't in the database yet (halftime). Per-minute production and shooting
// above league average, pulled toward average for short stints. Plus-minus no longer counts.
export type Line = { minutes: number; pts: number; reb: number; ast: number; stl: number; blk: number; tov: number; pf: number; fgm: number; fga: number; fg3m: number; fg3a: number; ftm: number; fta: number; oreb: number; dreb: number; plus_minus: number | null };

export const gameScore = (l: Line) =>
  l.pts + 0.4 * l.fgm - 0.7 * l.fga - 0.4 * (l.fta - l.ftm) + 0.7 * l.oreb + 0.3 * l.dreb + l.stl + 0.7 * l.ast + 0.7 * l.blk - 0.4 * l.pf - l.tov;

export function labScore(l: Line) {
  if (!l.minutes) return null;
  const per = 36 / l.minutes;
  const raw = gameScore(l) * per + 0.5 * (l.pts - 1.14 * (l.fga + 0.44 * l.fta)) * per;
  return Math.round((11 + (raw - 11) * l.minutes / (l.minutes + 10)) * 10) / 10;
}

export function labLetter(sc: number | null, minutes: number, minMinutes = 8) {
  if (sc == null || minutes < minMinutes) return "INC";
  return sc >= 25 ? "A+" : sc >= 20.2 ? "A" : sc >= 16.2 ? "B+" : sc >= 12.1 ? "B" : sc >= 8.3 ? "C+" : sc >= 5.1 ? "C" : sc >= 1.3 ? "D" : "F";
}
