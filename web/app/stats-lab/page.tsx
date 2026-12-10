/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import { Suspense } from "react";
import { Header, Footer } from "@/components/Chrome";
import StatsExplorer from "@/components/StatsExplorer";
import LabDesk from "@/components/LabDesk";
import { getLabDesk } from "@/lib/labDesk";
import { db } from "@/lib/supabase";
import { getCurrentSeason } from "@/lib/data";
import { sharePreview } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = { title: "Raptors stats: talking points, who's hot, lineups, power rank · Stats Lab", description: "Five Raptors talking points rewritten after every game, who's hot and cold over the last 5, the lineups that work, a next-game cheat sheet and every Raptors season since 1995.", alternates: { canonical: "/stats-lab" }, ...sharePreview("Raptors Stats Lab: five things to know right now", "Talking points rewritten after every game, who's hot and cold, the lineups that work and a next-game cheat sheet.", "/api/pulse-card/overview") };

export default async function StatsLab() {
  const [season, desk, seasonRows] = await Promise.all([
    getCurrentSeason(),
    getLabDesk(),
    db.from("v_seasons").select("season_id, has_lineups").order("season_id", { ascending: false }),
  ]);
  const seasons = ((seasonRows.data as any[]) ?? []).map((r) => ({ season_id: r.season_id, has_lineups: Boolean(r.has_lineups) }));

  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="lab" />

      <section style={{ position: "relative", overflow: "hidden", borderBottom: "1px solid rgba(243,238,230,.1)" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: "-10%", top: -300, width: 760, height: 760, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.5), rgba(107,63,212,0) 65%)" }} />
        <div className="wrap rise" style={{ position: "relative", paddingTop: 72, paddingBottom: 48 }}>
          <div className="k gold" style={{ marginBottom: 14 }}>Stats Lab · {season?.season_id} · updated after every game</div>
          <h1 style={{ margin: 0, fontWeight: 800, lineHeight: 0.92, letterSpacing: "-.05em", fontSize: "clamp(52px, 8vw, 112px)" }}>The Raptors, <span className="se">in numbers</span></h1>
          <p className="soft" style={{ margin: "18px 0 0", fontSize: 19, maxWidth: "36em" }}>What to say about this team right now, who&apos;s playing well, which lineups work and what to watch next game. Every number has a copy button and a share image.</p>
        </div>
      </section>

      <LabDesk d={desk} />

      <section id="explorer" className="wrap lab-sec" style={{ paddingBottom: 40 }}>
        <div className="sechead">
          <div><div className="k gold" style={{ marginBottom: 10 }}>Dig in</div><h2 className="lab-h2">Look anything <span className="se">up</span></h2></div>
          <span className="lab-note">Every player, lineup and game since 1995. Every view has its own link, and any table can become a chart.</span>
        </div>
        <Suspense fallback={<p className="soft">Loading the explorer…</p>}>
          <StatsExplorer seasons={seasons} />
        </Suspense>
      </section>

      <Footer />
    </div>
  );
}
