/* eslint-disable @typescript-eslint/no-explicit-any */
// Beat the '19 Champs: saving finished runs and the daily numbers ("31% beat the champs today").
import { admin } from "@/lib/ingest";
import { dailySeed, decode, play, torontoDay, validRun } from "./engine";

export type DayStats = { day: string; runs: number; beat: number | null; picks: Record<string, number> };

// Seeds for today and yesterday are accepted as daily, so a run started before midnight still counts.
function dailyDay(seed: string) {
  const today = torontoDay(), y = torontoDay(new Date(Date.now() - 864e5));
  if (seed === dailySeed(today)) return today;
  if (seed === dailySeed(y)) return y;
  return null;
}

export async function recordRun(code: string, client: string) {
  const run = decode(code);
  if (!run) return { error: "That run doesn't add up." } as const;
  if (!validRun(run.seed, run.five)) return { error: "Those aren't today's spins." } as const;
  const s = play(run.seed, run.five);
  const day = run.seed.startsWith("d") ? dailyDay(run.seed) : null;
  const db = admin();
  const row = {
    code, seed: run.seed, day, daily: Boolean(day), client, won: s.won, wins: s.wins, losses: s.losses,
    player_ids: run.five.map((x) => x.p.id), seasons: run.five.map((x) => x.p.season),
  };
  const { error } = await db.from("champs_runs").insert(row);
  // A second daily run from the same browser is fine to play, it just doesn't count twice.
  if (error && !/duplicate key/i.test(error.message)) throw new Error(error.message);
  return { day, series: s } as const;
}

export async function dayStats(day: string): Promise<DayStats> {
  const db = admin();
  const { data } = await db.from("champs_runs").select("won,player_ids,seasons").eq("daily", true).eq("day", day).limit(20000);
  const rows = (data ?? []) as any[];
  const picks: Record<string, number> = {}, bySeason: Record<string, number> = {};
  for (const r of rows) r.seasons.forEach((s: string, k: number) => {
    bySeason[s] = (bySeason[s] ?? 0) + 1;
    const key = `${s}:${r.player_ids[k]}`;
    picks[key] = (picks[key] ?? 0) + 1;
  });
  for (const k of Object.keys(picks)) picks[k] = Math.round((picks[k] / bySeason[k.split(":")[0]]) * 100);
  return { day, runs: rows.length, beat: rows.length ? Math.round((rows.filter((r) => r.won).length / rows.length) * 100) : null, picks };
}
