/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "@/components/Chrome";
import PlayerIndex from "@/components/PlayerIndex";
import FillGrid from "@/components/FillGrid";
import Jersey from "@/components/Jersey";
import { getAllPlayers } from "@/lib/players";
import { sharePreview } from "@/lib/seo";
import { db } from "@/lib/supabase";
import { getCurrentSeason } from "@/lib/data";
import { getLatestGrades } from "@/lib/cards";
import { getInjuries } from "@/lib/feeds";
import { GradeBadge } from "@/components/GradeBoard";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "Every Toronto Raptor since 1995 · Players · Purple Dinos",
  description: "Stats, franchise ranks, best games and season-by-season numbers for every Toronto Raptor since 1995.",
  alternates: { canonical: "/players" }, ...sharePreview("Every Toronto Raptor since 1995", "Stats, franchise ranks and best games for all 312 Raptors since 1995. Find anyone.", "/opengraph-image"),
};

const years = (p: any) => {
  const a = String(p.first_season ?? "").slice(0, 4), b = p.last_season ? String(Number(String(p.last_season).slice(0, 4)) + 1) : "";
  return p.is_active ? `${a}–now` : a && b && a !== b ? `${a}–${b}` : a;
};

export default async function Players() {
  const all = (await getAllPlayers()).filter((p) => p.gp > 0).map((p) => ({ ...p, years: years(p) }));
  const [season, grades, injuries] = await Promise.all([getCurrentSeason(), getLatestGrades().catch(() => null), getInjuries().catch(() => [])]);
  const { data: rows } = season ? await db.from("v_player_seasons").select("player_id, gp, ppg, rpg, apg").eq("season_id", season.season_id) : { data: [] };
  const now = new Map(((rows as any[]) ?? []).map((r) => [Number(r.player_id), r]));
  const lastG = new Map(((grades?.rows as any[]) ?? []).map((r) => [Number(r.player_id), r]));
  const status = new Map(injuries.filter((x) => /out|doubt|question/i.test(x.status)).map((x) => [x.name, x.status]));
  const vs = grades ? `${grades.game.is_home ? "vs" : "@"} ${grades.game.opponent_abbr}` : "";
  // Current squad: this season's line and last game's Lab grade, so the page changes after every game.
  const roster = all.filter((p) => p.is_active && p.jersey)
    .map((p) => ({ ...p, now: now.get(Number(p.player_id)) ?? null, last: lastG.get(Number(p.player_id)) ?? null, status: status.get(p.full_name) ?? null }))
    .sort((a, b) => Number(b.now?.ppg ?? -1) - Number(a.now?.ppg ?? -1) || b.ppg - a.ppg);
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="players" />
      <main className="wrap" style={{ paddingTop: 64 }}>
        <div className="k gold rise" style={{ marginBottom: 12 }}>{all.length} Raptors since 1995</div>
        <h1 className="rise" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(46px,7vw,100px)", lineHeight: 0.92, letterSpacing: "-.05em" }}>Every guy who <span className="se" style={{ fontSize: "1.04em" }}>wore it</span></h1>
        <section className="sec" style={{ paddingTop: 56 }}>
          <div className="sechead"><h2 className="h2">The <span className="se" style={{ fontSize: "1.1em" }}>current</span> squad</h2><span className="k muted">{season ? `${season.season_id} per game` : ""}{grades ? ` · Lab grade, last game ${vs}` : ""}</span></div>
          <FillGrid max={4}>
            {roster.map((p) => (
              <Link key={p.player_id} href={`/players/${p.slug}`} className="glass lift jersey-card" style={{ padding: "16px 18px", borderRadius: 20, textDecoration: "none", color: "var(--ink)" }}>
                <Jersey name={p.full_name} number={p.jersey} size={58} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 18 }}>{p.full_name}{p.status ? <span className="k" style={{ fontSize: 10, marginLeft: 8, color: "#E5484D" }}>{p.status}</span> : null}</div>
                  <div className="mono muted" style={{ fontSize: 13, marginTop: 4 }}>
                    {p.now && Number(p.now.gp) > 0
                      ? <><b className="gold">{Number(p.now.ppg).toFixed(1)}</b> / {Number(p.now.rpg).toFixed(1)} / {Number(p.now.apg).toFixed(1)} · {p.now.gp} GP</>
                      : <>Yet to play this season</>}{p.pos ? ` · ${p.pos}` : ""}
                  </div>
                </div>
                {p.last && p.last.lab ? <GradeBadge g={p.last.lab} kind="lab" size={36} /> : null}
              </Link>
            ))}
          </FillGrid>
        </section>
        <section className="sec">
          <div className="sechead"><h2 className="h2">All-time <span className="se" style={{ fontSize: "1.1em" }}>roll call</span></h2><span className="k muted">Regular season as a Raptor</span></div>
          <PlayerIndex players={all} />
        </section>
      </main>
      <Footer />
    </div>
  );
}
