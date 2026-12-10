/* eslint-disable @typescript-eslint/no-explicit-any */
// What the menu's status chip says right now (and the live previews in the More sheet).
// Priority: live game > game day countdown > grades open after a game > today's Raptordle.
import { liveGame } from "./ingame";
import { getNextGame } from "./feeds";
import { db } from "./supabase";
import { admin } from "./ingest";
import { todayStats } from "./raptordle";
import { teamName } from "./teams";
import { gameHref } from "./gameHref";
import { SHOW_COUNTS_FROM } from "./counts";

const tz = "America/Toronto";
const etDay = (t: number | string) => new Date(t).toLocaleDateString("en-CA", { timeZone: tz });

export type Chip = { kind: "live" | "tip" | "grades" | "raptordle" | "none"; label: string; href: string; tipISO?: string };

export async function getNavStatus() {
  const [g, next, { data: last }, rd, { data: vibe }] = await Promise.all([
    liveGame().catch(() => null) as Promise<any>,
    getNextGame().catch(() => null),
    db.from("games").select("game_id, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts").order("game_date", { ascending: false }).limit(1).maybeSingle(),
    (async () => todayStats(admin()))().catch(() => null),
    db.from("v_vibes").select("score, label, emoji").order("check_date", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const now = Date.now();
  let chip: Chip = { kind: "none", label: "", href: "/" };

  if (g && !g.done && g.state !== "STATUS_SCHEDULED") {
    const comp = g.comp;
    const side = (us: boolean) => comp.competitors.find((c: any) => (c.team?.abbreviation === "TOR") === us);
    const tor = Number(side(true)?.score ?? 0), opp = Number(side(false)?.score ?? 0);
    const when = g.state === "STATUS_HALFTIME" ? "Half" : g.state === "STATUS_END_PERIOD" ? `End Q${g.period}` : g.period > 4 ? "OT" : `Q${g.period}`;
    chip = { kind: "live", label: `LIVE · ${when} ${tor}–${opp}`, href: "/" };
  } else if (next && etDay(next.tipISO) === etDay(now) && Date.parse(next.tipISO) > now) {
    chip = { kind: "tip", label: "Picks lock in", href: `/preview/${etDay(next.tipISO)}`, tipISO: next.tipISO };
  } else if (last && now - Date.parse(`${last.game_date}T22:00:00-05:00`) < 36 * 3600000) {
    chip = { kind: "grades", label: `${last.wl} ${last.team_pts}–${last.opp_pts} · grade the players`, href: `${gameHref(last as any)}#grade` };
  } else if (rd) {
    chip = { kind: "raptordle", label: rd.played >= SHOW_COUNTS_FROM ? `Raptordle #${rd.no} · ${Math.round((100 * rd.solved) / rd.played)}% solved` : `Play Raptordle #${rd.no}`, href: "/raptordle" };
  }

  return {
    chip,
    raptordle: rd ? { no: rd.no, played: rd.played, pct: rd.played >= SHOW_COUNTS_FROM ? Math.round((100 * rd.solved) / rd.played) : null } : null,
    vibe: vibe ? { score: Number((vibe as any).score), label: (vibe as any).label, emoji: (vibe as any).emoji } : null,
    next: next ? { opp: next.opponent, home: next.isHome, tipISO: next.tipISO } : null,
    last: last ? { id: (last as any).game_id, href: `${gameHref(last as any)}#grade`, line: `${(last as any).wl} ${(last as any).team_pts}–${(last as any).opp_pts} ${teamName((last as any).opponent_abbr).split(" ").pop()}` } : null,
  };
}
