// The Lab grade, same formula as the database (lab_score2 / lab_letter2), for live box scores
// that aren't in the database yet (halftime). Per-minute production, shooting above league
// average, a capped plus-minus nudge, pulled toward average for short stints.
export type Line = { minutes: number; pts: number; reb: number; ast: number; stl: number; blk: number; tov: number; pf: number; fgm: number; fga: number; fg3m: number; fg3a: number; ftm: number; fta: number; oreb: number; dreb: number; plus_minus: number | null };

export const gameScore = (l: Line) =>
  l.pts + 0.4 * l.fgm - 0.7 * l.fga - 0.4 * (l.fta - l.ftm) + 0.7 * l.oreb + 0.3 * l.dreb + l.stl + 0.7 * l.ast + 0.7 * l.blk - 0.4 * l.pf - l.tov;

export function labScore(l: Line) {
  if (!l.minutes) return null;
  const per = 36 / l.minutes;
  const raw = gameScore(l) * per + 0.5 * (l.pts - 1.14 * (l.fga + 0.44 * l.fta)) * per + 0.1 * Math.max(-30, Math.min(30, (l.plus_minus ?? 0) * per));
  return Math.round((11 + (raw - 11) * l.minutes / (l.minutes + 10)) * 10) / 10;
}

export function labLetter(sc: number | null, minutes: number, minMinutes = 8) {
  if (sc == null || minutes < minMinutes) return "INC";
  return sc >= 25.5 ? "A+" : sc >= 20.5 ? "A" : sc >= 16.5 ? "B+" : sc >= 12 ? "B" : sc >= 8 ? "C+" : sc >= 4.5 ? "C" : sc >= 0.5 ? "D" : "F";
}
