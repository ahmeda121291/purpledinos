/* eslint-disable @typescript-eslint/no-explicit-any */
// Lab vs You: fans make the same three calls the Lab makes in each game preview.
const etDate = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });

export async function nextSlate(db: any) {
  const { data } = await db.from("game_previews").select("game_date, opponent, opponent_abbr, is_home, tip, picks").gte("game_date", etDate(Date.now() - 86400000)).not("content", "is", null).order("game_date").limit(3);
  return ((data as any[]) ?? []).find((p) => p.tip && new Date(p.tip).getTime() > Date.now() && (p.picks as any[])?.length) ?? null;
}

export const optionsFor = (p: any) => (p.line == null ? ["yes", "no"] : ["over", "under"]);
export const promptFor = (p: any) => (p.line == null ? `${p.label}?` : `${p.label}: ${p.line}`);

export async function savePick(db: any, x_user_id: string, game_date: string, pick_id: string, call: string) {
  const { data: pv } = await db.from("game_previews").select("tip, picks").eq("game_date", game_date).maybeSingle();
  if (!pv) return { ok: false, error: "No game that day." };
  if (!pv.tip || new Date(pv.tip).getTime() <= Date.now()) return { ok: false, error: "Picks are locked. The game has started." };
  const p = ((pv.picks as any[]) ?? []).find((x) => x.id === pick_id);
  if (!p || !optionsFor(p).includes(call)) return { ok: false, error: "That isn't one of tonight's calls." };
  const { error } = await db.from("fan_picks").upsert({ x_user_id, game_date, pick_id, call, updated_at: new Date().toISOString() });
  if (error) return { ok: false, error: "Couldn't save that pick." };
  return { ok: true, lab: p.call };
}
