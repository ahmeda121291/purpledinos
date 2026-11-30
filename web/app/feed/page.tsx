import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import FeedView from "@/components/FeedView";
import type { FeedPost } from "@/components/PostCard";
import { db } from "@/lib/supabase";
import { ClipRail } from "@/components/Highlight";
import { latestGameClips } from "@/lib/clips";
import VibeCheck from "@/components/VibeCheck";
import { sharePreview } from "@/lib/seo";

export const revalidate = 120;
export const metadata: Metadata = {
  title: "Raptors Twitter, curated · The Feed · Purple Dinos",
  description: "The best Toronto Raptors writers, podcasters and film nerds on X, in one feed. Original posts only, refreshed every 10 minutes.",
  alternates: { canonical: "/feed" }, ...sharePreview("Raptors Twitter, minus the noise", "The best Raptors writers, podcasters and film nerds on X, in one feed.", "/opengraph-image"),
};

export default async function Feed() {
  const { data } = await db.from("v_feed").select("*").eq("raptors", true).order("created_at", { ascending: false }).limit(400);
  const posts = (data as FeedPost[]) ?? [];
  const { data: vibes } = await db.from("v_vibes").select("*").order("check_date", { ascending: false }).limit(2);
  const reel = await latestGameClips(8).catch(() => ({ clips: [], game: null }));
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="feed" />
      <main className="wrap" style={{ paddingTop: 64, position: "relative" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -220, top: -180, width: 620, height: 620, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.32), rgba(107,63,212,0) 65%)", pointerEvents: "none" }} />
        <div style={{ position: "relative" }}>
          <div className="k gold rise" style={{ marginBottom: 12 }}>The feed · Raptors only · updated every 10 min</div>
          <h1 className="rise" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(46px,7vw,100px)", lineHeight: 0.92, letterSpacing: "-.05em" }}>
            Raptors Twitter, <span className="se" style={{ fontSize: "1.04em" }}>minus the noise</span>
          </h1>
          <p className="soft rise" style={{ margin: "22px 0 0", maxWidth: "38em", fontSize: 18 }}>
            Beat writers, podcasters and film-room nerds worth following. Original posts only: no replies, no reposts, no rage bait.
          </p>
          <div className="rise" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 22 }}>
            <a className="btn btn-o" href="/wire">Post about the Raptors? Get on the Wire →</a>
            <a className="btn btn-o" href="/pods">Raptors podcasts →</a>
          </div>
        </div>
      </main>
      <aside aria-label="Vibe Check"><VibeCheck v={vibes?.[0]} prev={vibes?.[1]} compact /></aside>
      <div className="wrap" style={{ position: "relative" }}>
        {reel.clips.length ? (
          <section style={{ paddingTop: 48, position: "relative" }} aria-labelledby="reel-h">
            <div className="k gold" style={{ marginBottom: 14 }}>Official clips · latest game</div>
            <h2 id="reel-h" style={{ margin: "0 0 22px", fontWeight: 800, fontSize: "clamp(28px,3.4vw,42px)", letterSpacing: "-.03em" }}>The <span className="se" style={{ fontSize: "1.08em" }}>highlight reel</span></h2>
            <ClipRail clips={reel.clips} ranked width={340} />
          </section>
        ) : null}
        <section style={{ paddingTop: 48, position: "relative" }}>
          <FeedView posts={posts} />
        </section>
      </div>
      <Footer />
    </div>
  );
}
