/* eslint-disable @typescript-eslint/no-explicit-any */
import { liveGame } from "@/lib/ingame";

export const dynamic = "force-dynamic";

// Live Raptors score for the homepage Jumbotron (polled every 30 s while a game is on).
export async function GET() {
  const g: any = await liveGame().catch(() => null);
  if (!g) return Response.json({ live: false }, { headers: { "Cache-Control": "public, s-maxage=20" } });
  const comp = g.comp;
  const side = (us: boolean) => comp.competitors.find((c: any) => (c.team?.abbreviation === "TOR") === us);
  const tor = side(true), opp = side(false);
  const st = comp.status ?? {};
  return Response.json({
    live: !g.done && g.state !== "STATUS_SCHEDULED",
    done: g.done, state: g.state, period: g.period, clock: st.displayClock ?? "",
    detail: st.type?.shortDetail ?? "",
    tor: Number(tor?.score ?? 0), opp: Number(opp?.score ?? 0), oppAbbr: opp?.team?.abbreviation ?? "", oppName: opp?.team?.shortDisplayName ?? opp?.team?.name ?? "",
  }, { headers: { "Cache-Control": "public, s-maxage=20" } });
}
