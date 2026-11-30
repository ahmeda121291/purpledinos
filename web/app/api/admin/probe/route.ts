import { admin, tokenOk } from "@/lib/ingest";
import { nba, cdnJSON } from "@/lib/nba";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Ops: which NBA data routes answer right now, and how fast.
export async function GET(req: Request) {
  if (!(await tokenOk(admin(), req))) return new Response("Unauthorized", { status: 401 });
  const date = new URL(req.url).searchParams.get("date") ?? new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const time = async (name: string, f: () => Promise<any>) => { const t = Date.now(); try { const r = await f(); return { name, ok: true, ms: Date.now() - t, sample: JSON.stringify(r).slice(0, 200) }; } catch (e: any) { return { name, ok: false, ms: Date.now() - t, error: String(e?.message ?? e).slice(0, 160) }; } };
  const out = await Promise.all([
    time("stats scoreboard (proxy)", () => nba.scoreboard(date).then((r) => r.filter((g: any) => String(g.GAMECODE).includes("TOR")).map((g: any) => g.GAME_ID))),
    time("cdn scoreboard (proxy)", () => cdnJSON("liveData/scoreboard/todaysScoreboard_00.json").then((j) => j?.scoreboard?.games?.filter((g: any) => JSON.stringify(g).includes("TOR")).map((g: any) => `${g.gameId} ${g.gameStatusText}`))),
    time("cdn scoreboard (direct)", () => cdnJSON("liveData/scoreboard/todaysScoreboard_00.json", false).then((j) => j?.scoreboard?.games?.length)),
  ]);
  return Response.json(out);
}
