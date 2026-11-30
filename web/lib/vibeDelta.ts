/* eslint-disable @typescript-eslint/no-explicit-any */
// How far the vibe moved, and since when.
// Post-game read → vs this morning's read. Morning read → vs yesterday morning, so the morning
// after a big win still shows the whole swing (yesterday's row may hold the post-game number).
export function vibeDelta(v: any, prev?: any): { delta: number; since: string } | null {
  if (!v) return null;
  if (v.reading === "postgame" && v.prior_score != null) return { delta: v.score - v.prior_score, since: "this morning" };
  if (!prev) return null;
  const base = prev.reading === "postgame" && prev.prior_score != null ? prev.prior_score : prev.score;
  const day = new Date(`${prev.check_date}T12:00:00`).toLocaleDateString("en-CA", { weekday: "short" });
  return { delta: v.score - base, since: prev.reading === "postgame" && prev.prior_score != null ? `${day} morning` : day };
}
