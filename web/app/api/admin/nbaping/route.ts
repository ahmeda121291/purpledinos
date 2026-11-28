/* eslint-disable @typescript-eslint/no-explicit-any */
// Diagnostic: is the proxy up, and which NBA data sources answer right now?
import { fetch as ufetch, ProxyAgent } from "undici";
import { admin, tokenOk } from "@/lib/ingest";
import { proxyUrl } from "@/lib/nba";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function probe(label: string, url: string, viaProxy: boolean, headers: Record<string, string> = {}) {
  const t = Date.now();
  try {
    const opts: any = { headers, signal: AbortSignal.timeout(12000) };
    if (viaProxy) opts.dispatcher = new ProxyAgent(proxyUrl());
    const res = await ufetch(url, opts);
    const body = await res.text();
    return { label, status: res.status, ms: Date.now() - t, bytes: body.length, sample: body.slice(0, 80) };
  } catch (e: any) {
    return { label, error: String(e?.cause?.message ?? e?.message ?? e).slice(0, 160), ms: Date.now() - t };
  }
}

export async function GET(req: Request) {
  if (!(await tokenOk(admin(), req))) return new Response("Unauthorized", { status: 401 });
  const nbaHeaders = { "User-Agent": "Mozilla/5.0", Referer: "https://www.nba.com/", Origin: "https://www.nba.com", Accept: "application/json" };
  const box = "https://cdn.nba.com/static/json/liveData/boxscore/boxscore_0022600067.json";
  const results = await Promise.all([
    probe("proxy alive (ipify)", "https://api.ipify.org?format=json", true),
    probe("stats.nba.com via proxy", "https://stats.nba.com/stats/teamyearbyyearstats?LeagueID=00&PerMode=Totals&SeasonType=Regular%20Season&TeamID=1610612761", true, nbaHeaders),
    probe("cdn.nba.com box direct", box, false, nbaHeaders),
    probe("cdn.nba.com box via proxy", box, true, nbaHeaders),
    probe("espn summary direct", "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=20261127", false),
  ]);
  return Response.json(results);
}
