/* eslint-disable @typescript-eslint/no-explicit-any */
// The Raptors' season schedule and results, from ESPN's public team schedule (refreshed every 5 min).
const URLS = [
  "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule?seasontype=2",
  "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule?seasontype=3",
];
const TZ = "America/Toronto";
const NATIONAL = /^(ESPN|ABC|TNT|NBC|Peacock|Prime Video|NBA TV|TSN|Sportsnet|SN)\b/i;
const ABBR: Record<string, string> = { GS: "GSW", NY: "NYK", SA: "SAS", NO: "NOP", UTAH: "UTA", WSH: "WAS", PHO: "PHX" };

export type Game = {
  id: string; tipISO: string; dateET: string; opp: string; oppShort: string; oppAbbr: string; logo: string | null;
  home: boolean; done: boolean; live: boolean; tbd: boolean; wl: "W" | "L" | null; us: number | null; them: number | null;
  tv: string | null; label: string | null; playoffs: boolean;
};

export async function getSchedule(): Promise<Game[]> {
  const all: Game[] = [];
  for (const [i, url] of URLS.entries()) {
    const j: any = await fetch(url, { next: { revalidate: 300 } }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    for (const e of (j?.events as any[]) ?? []) {
      const c = e?.competitions?.[0];
      const us = c?.competitors?.find((x: any) => x.team?.abbreviation === "TOR");
      const them = c?.competitors?.find((x: any) => x.team?.abbreviation !== "TOR");
      if (!us || !them) continue;
      const st = c?.status?.type ?? {};
      const sc = (x: any) => (x?.score == null ? null : Number(x.score?.value ?? x.score?.displayValue ?? x.score));
      const u = sc(us), t = sc(them);
      // ESPN lists every local feed (mostly the other team's); keep the national ones Canadians can actually find.
      const tv = ((c?.broadcasts as any[]) ?? []).map((b) => String(b?.media?.shortName ?? "")).filter((n) => NATIONAL.test(n));
      all.push({
        id: String(e.id), tipISO: e.date, dateET: new Date(e.date).toLocaleDateString("en-CA", { timeZone: TZ }),
        opp: them.team.displayName, oppShort: them.team.shortDisplayName ?? them.team.name ?? them.team.displayName,
        oppAbbr: ABBR[them.team.abbreviation] ?? them.team.abbreviation, logo: them.team.logos?.[0]?.href ?? null,
        home: us.homeAway === "home", done: Boolean(st.completed), live: st.state === "in", tbd: Boolean(c?.timeValid === false),
        wl: st.completed && u != null && t != null ? (u > t ? "W" : "L") : null, us: st.completed || st.state === "in" ? u : null, them: st.completed || st.state === "in" ? t : null,
        tv: tv.length ? [...new Set(tv)].join(" / ") : null, label: (e.seasonType?.abbreviation === "post" || i === 1) ? "Playoffs" : (c?.notes?.[0]?.headline ?? null), playoffs: i === 1,
      });
    }
  }
  const seen = new Set<string>();
  return all.filter((g) => !seen.has(g.id) && seen.add(g.id)).sort((a, b) => a.tipISO.localeCompare(b.tipISO));
}

export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).replace(/\s?([ap])\.?m\.?/i, (_, x) => ` ${x.toUpperCase()}M`);
