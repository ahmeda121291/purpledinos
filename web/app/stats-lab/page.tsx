/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import { Suspense } from "react";
import { Header, Footer } from "@/components/Chrome";
import StatsExplorer from "@/components/StatsExplorer";
import TeamPulse from "@/components/TeamPulse";
import { getTeamPulse } from "@/lib/teamPulse";
import { db } from "@/lib/supabase";
import { getCurrentSeason } from "@/lib/data";
import { sharePreview } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = { title: "Raptors power rank, trends & lineups · Team Pulse · Stats Lab · Purple Dinos", description: "Where the Raptors really stand: power rank, point differential, last 10, the East race and splits, plus lineups and every Raptors season since 1995.", alternates: { canonical: "/stats-lab" }, ...sharePreview("Raptors Stats Lab: power rank, trends, lineups", "Where the Raptors really are: power rank, point differential, the East race, best lineups and every season since 1995.", "/api/pulse-card/overview") };

export default async function StatsLab() {
  const [season, pulseData, seasonRows] = await Promise.all([
    getCurrentSeason(),
    getTeamPulse(),
    db.from("v_seasons").select("season_id, has_lineups").order("season_id", { ascending: false }),
  ]);
  const seasons = ((seasonRows.data as any[]) ?? []).map((r) => ({ season_id: r.season_id, has_lineups: Boolean(r.has_lineups) }));

  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="lab" />

      <section style={{ position: "relative", overflow: "hidden", borderBottom: "1px solid rgba(243,238,230,.1)" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: "-10%", top: -300, width: 760, height: 760, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.5), rgba(107,63,212,0) 65%)" }} />
        <div className="wrap rise" style={{ position: "relative", paddingTop: 88, paddingBottom: 72 }}>
          <div className="k gold" style={{ marginBottom: 14 }}>The nerd section · {season?.season_id}</div>
          <h1 style={{ margin: 0, fontWeight: 800, lineHeight: 0.9, letterSpacing: "-.05em", fontSize: "clamp(64px, 10vw, 150px)" }}>Stats <span className="se">Lab</span></h1>
          <p className="soft" style={{ margin: "20px 0 0", fontSize: 19, maxWidth: "38em" }}>Raptors numbers the box score won&apos;t tell you: who wins their minutes, who&apos;s trending, and how today&apos;s guys stack up against everyone who&apos;s worn the jersey since 1995.</p>
        </div>
      </section>

      <TeamPulse p={pulseData} />

      <section id="explorer" className="wrap sec">
        <div className="sechead">
          <div><div className="k gold" style={{ marginBottom: 12 }}>Explorer</div><h2 className="h2">Go get <span className="se" style={{ fontSize: "1.1em" }}>what you want</span></h2></div>
          <span className="k muted">Every season since 1995 · every view has its own link</span>
        </div>
        <Suspense fallback={<p className="soft">Loading the explorer…</p>}>
          <StatsExplorer seasons={seasons} />
        </Suspense>
      </section>

      <Footer />
    </div>
  );
}
