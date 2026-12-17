/* eslint-disable @typescript-eslint/no-explicit-any */
// Raptors Higher or Lower: saving daily runs and the day's numbers (best, average, how far people got).
import { admin } from "@/lib/ingest";
import { dailySeed, decode, torontoDay } from "./engine";

export type DayStats = { day: string; runs: number; best: number | null; avg: number | null; hist: number[] };
const CAP = 60; // the histogram's last bucket holds every streak of 60 and up

// Seeds for today and yesterday are accepted, so a run started before midnight still counts.
function dailyDay(seed: string) {
  const today = torontoDay(), y = torontoDay(new Date(Date.now() - 864e5));
  if (seed === dailySeed(today)) return today;
  if (seed === dailySeed(y)) return y;
  return null;
}

// Only daily runs are saved; free play lives in the browser. One run per browser per day counts.
export async function recordRun(code: string, client: string) {
  const run = decode(code);
  if (!run) return { error: "That run doesn't add up." } as const;
  const day = dailyDay(run.seed);
  if (!day) return { day: null } as const;
  const { error } = await admin().from("hl_runs").insert({ day, client, streak: run.streak });
  if (error && !/duplicate key/i.test(error.message)) throw new Error(error.message);
  return { day } as const;
}

export async function dayStats(day: string): Promise<DayStats> {
  const { data } = await admin().from("hl_runs").select("streak").eq("day", day).limit(50000);
  const xs = ((data ?? []) as any[]).map((r) => Number(r.streak));
  const hist = Array.from({ length: CAP + 1 }, () => 0);
  for (const x of xs) hist[Math.min(CAP, x)]++;
  while (hist.length > 1 && hist[hist.length - 1] === 0) hist.pop();
  return {
    day, runs: xs.length, best: xs.length ? Math.max(...xs) : null,
    avg: xs.length ? Math.round((xs.reduce((a, x) => a + x, 0) / xs.length) * 10) / 10 : null, hist,
  };
}
