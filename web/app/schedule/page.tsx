/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "@/components/Chrome";
import { getSchedule, fmtDay, fmtTime, type Game } from "@/lib/schedule";
import { db } from "@/lib/supabase";
import { sharePreview } from "@/lib/seo";
import { gameHref } from "@/lib/gameHref";
import CalendarSubscribe from "@/components/CalendarSubscribe";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Raptors schedule 2026-27 · scores, tip times & TV · Purple Dinos",
  description: "The full Toronto Raptors 2026-27 schedule with tip times in Eastern, TV, and every result so far, each linked to a box score with Lab and fan grades for every Raptor.",
  alternates: { canonical: "/schedule" }, ...sharePreview("Raptors schedule 2026-27", "Every Raptors game with tip times in Eastern, TV, and results linked to box scores, player grades and the Lab’s preview.", "/opengraph-image"),
};

const month = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto", month: "long", year: "numeric" });

export default async function SchedulePage() {
  const [games, { data: played }, { data: previews }] = await Promise.all([
    getSchedule(),
    db.from("games").select("game_id, game_date, opponent_abbr, is_home").gte("game_date", "2026-09-01").limit(200),
    db.from("game_previews").select("game_date").not("content", "is", null).gte("game_date", "2026-09-01").limit(200),
  ]);
  const gid = new Map(((played as any[]) ?? []).map((g) => [g.game_date, gameHref(g)]));
  const pv = new Set(((previews as any[]) ?? []).map((p) => p.game_date));
  const done = games.filter((g) => g.done && !g.playoffs);
  const w = done.filter((g) => g.wl === "W").length, l = done.length - w;
  const home = done.filter((g) => g.home), away = done.filter((g) => !g.home);
  const rec = (xs: Game[]) => `${xs.filter((g) => g.wl === "W").length}–${xs.filter((g) => g.wl === "L").length}`;
  const nextIdx = games.findIndex((g) => !g.done);
  const byMonth = new Map<string, Game[]>();
  for (const g of games) { const m = month(g.tipISO); byMonth.set(m, [...(byMonth.get(m) ?? []), g]); }
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="schedule" />
      <main className="wrap" style={{ paddingTop: 72, maxWidth: 980 }}>
        <div className="k gold" style={{ marginBottom: 14 }}>Times in Eastern</div>
        <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(52px,8vw,112px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>The <span className="se" style={{ fontSize: "1.04em" }}>Schedule</span></h1>
        {done.length ? (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
            <span className="chip">Record {w}–{l}</span><span className="chip">Home {rec(home)}</span><span className="chip">Road {rec(away)}</span><span className="chip">Last 10 {rec(done.slice(-10))}</span>
          </div>
        ) : null}
        <div style={{ marginTop: 24 }}><CalendarSubscribe /></div>
        {[...byMonth.entries()].map(([m, list]) => (
          <section key={m} className="sec" style={{ paddingTop: 40 }} aria-label={m}>
            <h2 className="k gold" style={{ margin: "0 0 12px", fontSize: 13 }}>{m}</h2>
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
              {list.map((g) => {
                const isNext = games[nextIdx]?.id === g.id;
                const id = gid.get(g.dateET);
                return (
                  <li key={g.id} className="glass" style={{ display: "grid", gridTemplateColumns: "minmax(92px,auto) 1fr auto", alignItems: "center", gap: 14, padding: "12px 16px", borderRadius: 16, borderColor: isNext ? "rgba(217,184,120,.55)" : g.live ? "#E5484D" : undefined }}>
                    <span className="k" style={{ fontSize: 11.5, color: isNext ? "var(--gold)" : "var(--muted)" }}>{g.live ? "Live now" : isNext ? `Next · ${fmtDay(g.tipISO)}` : fmtDay(g.tipISO)}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, fontWeight: 700 }}>
                      {g.logo ? <img src={g.logo} alt="" width={24} height={24} loading="lazy" /> : null}
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.home ? "vs" : "@"} {g.opp}</span>
                      {g.label ? <span className="k muted" style={{ fontSize: 10.5 }}>{g.label}</span> : null}
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 12, justifySelf: "end", whiteSpace: "nowrap" }}>
                      {g.done ? (
                        <>
                          {id ? (
                            <Link href={id} className="mono ul" style={{ color: g.wl === "W" ? "var(--gold)" : "var(--soft)" }} aria-label={`${g.wl === "W" ? "Win" : "Loss"} ${g.us}–${g.them} ${g.home ? "vs" : "at"} ${g.opp}: box score and grades`}>{g.wl} {g.us}–{g.them}</Link>
                          ) : <span className="mono" style={{ color: g.wl === "W" ? "var(--gold)" : "var(--soft)" }}>{g.wl} {g.us}–{g.them}</span>}
                          {id ? <Link href={id} className="k gold" style={{ fontSize: 11 }}>Box score</Link> : null}
                        </>
                      ) : g.live ? <span className="mono">{g.us}–{g.them}</span> : (
                        <>
                          <span className="mono soft">{g.tbd ? "TBD" : fmtTime(g.tipISO)}{g.tv ? ` · ${g.tv}` : ""}</span>
                          {pv.has(g.dateET) ? <Link href={`/preview/${g.dateET}`} className="k gold" style={{ fontSize: 11 }}>Preview</Link> : null}
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
        {!games.length ? <p className="soft" style={{ marginTop: 32 }}>The schedule feed is catching its breath. Try again in a minute.</p> : null}
      </main>
      <Footer />
    </div>
  );
}
