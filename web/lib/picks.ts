/* eslint-disable @typescript-eslint/no-explicit-any */
// Fan picks without sign-in: the same three calls the Lab makes in each game preview.
// Picks live on the fan's device (like Raptordle); signed-in fans also save to the board.
import { optionsFor, promptFor } from "./play";

export type PickItem = { id: string; label: string; prompt: string; options: string[]; lab: string; line: number | null; text?: string; why?: string };
export type PickResult = { id: string; hit: boolean | null; actual: string | number | null };
export type PickSlate = {
  game_date: string; opponent: string; is_home: boolean; tip: string;
  picks: PickItem[];
  graded: { hits: number; total: number; results: PickResult[] } | null;
};

const etDate = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });

export function toSlate(pv: any): PickSlate | null {
  const picks = ((pv?.picks as any[]) ?? []).slice(0, 3);
  if (!pv?.tip || !picks.length) return null;
  return {
    game_date: pv.game_date, opponent: pv.opponent, is_home: Boolean(pv.is_home), tip: pv.tip,
    picks: picks.map((p) => ({ id: String(p.id), label: String(p.label ?? ""), prompt: promptFor(p), options: optionsFor(p), lab: String(p.call), line: p.line ?? null, text: p.text, why: p.why ? String(p.why) : undefined })),
    graded: pv.graded ? { hits: Number(pv.graded.hits), total: Number(pv.graded.total), results: (pv.graded.results as any[]) ?? [] } : null,
  };
}

/** The next game still open for picks, and the last graded game from the past ~40 hours. */
export async function getPickSlates(db: any, now = Date.now()): Promise<{ next: PickSlate | null; last: PickSlate | null }> {
  const cols = "game_date, opponent, is_home, tip, picks, graded";
  const [{ data: up }, { data: done }] = await Promise.all([
    db.from("v_previews").select(cols).gte("game_date", etDate(now - 86400000)).order("game_date").limit(3),
    db.from("v_previews").select(cols).not("graded", "is", null).order("game_date", { ascending: false }).limit(1),
  ]);
  const next = ((up as any[]) ?? []).map(toSlate).find((s) => s && Date.parse(s.tip) > now) ?? null;
  const l = toSlate(((done as any[]) ?? [])[0]);
  const last = l && now - Date.parse(l.tip) < 40 * 3600000 ? l : null;
  return { next, last };
}
