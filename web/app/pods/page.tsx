/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import PodSubmit from "@/components/PodSubmit";
import { db } from "@/lib/supabase";
import { sharePreview } from "@/lib/seo";

export const revalidate = 600;
export const metadata: Metadata = {
  title: "Raptors podcasts: every new episode in one place · Purple Dinos",
  description: "The latest episodes from every Toronto Raptors podcast we track, newest first, with a player on the page. Checked hourly. Podcasters: add your show's RSS feed.",
  alternates: { canonical: "/pods" }, ...sharePreview("Every Raptors podcast, one page", "The latest Toronto Raptors podcast episodes, refreshed hourly.", "/opengraph-image"),
};

const ago = (d: string) => {
  const h = Math.round((Date.now() - new Date(d).getTime()) / 3600000);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};
const dur = (d?: string) => {
  if (!d) return null;
  const p = d.split(":").map(Number);
  const s = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : Number(d);
  return Number.isFinite(s) && s > 0 ? `${Math.round(s / 60)} min` : null;
};

export default async function PodsPage() {
  const [{ data: eps }, { data: shows }] = await Promise.all([
    db.from("v_pod_episodes").select("*").order("published_at", { ascending: false }).limit(40),
    db.from("v_pod_shows").select("*").order("title"),
  ]);
  const episodes = (eps as any[]) ?? [], list = (shows as any[]) ?? [];
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="pods" />
      <main className="wrap" style={{ paddingTop: 72 }}>
        <div style={{ display: "grid", gap: 36, gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))", alignItems: "end" }}>
          <section>
            <div className="k gold" style={{ marginBottom: 14 }}>Refreshed hourly</div>
            <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(52px,8vw,112px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>The <span className="se" style={{ fontSize: "1.04em" }}>Pods</span></h1>
            <p className="soft" style={{ margin: "24px 0 0", maxWidth: "32em", fontSize: 19 }}>Every Raptors podcast episode in one place. Only the Raptors episodes, newest first.</p>
          </section>
          <section aria-label="Submit a podcast"><PodSubmit /></section>
        </div>

        <section className="sec" aria-labelledby="eps-h">
          <h2 id="eps-h" className="h2" style={{ marginBottom: 22 }}>Latest <span className="se" style={{ fontSize: "1.1em" }}>episodes</span></h2>
          {episodes.length ? (
            <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill,minmax(min(360px,100%),1fr))" }}>
              {episodes.map((e) => (
                <article key={`${e.podcast_id}-${e.guid}`} className="glass" style={{ padding: 16, borderRadius: 22, display: "flex", gap: 14 }}>
                  {e.image ? <img src={e.image} alt="" width={84} height={84} loading="lazy" style={{ width: 84, height: 84, borderRadius: 14, objectFit: "cover", flex: "none" }} /> : null}
                  <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                    <span className="k gold" style={{ fontSize: 11 }}>{e.show}{e.published_at ? ` · ${ago(e.published_at)}` : ""}{dur(e.duration) ? ` · ${dur(e.duration)}` : ""}</span>
                    <h3 style={{ margin: 0, fontSize: 17, lineHeight: 1.25 }}>{e.link ? <a href={e.link} target="_blank" rel="noopener">{e.title}</a> : e.title}</h3>
                    {e.audio_url ? <audio controls preload="none" src={e.audio_url} style={{ width: "100%", height: 34, marginTop: 4 }} /> : null}
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="soft">No shows yet. Be the first: paste your RSS feed above.</p>}
        </section>

        {list.length ? (
          <section className="sec" aria-labelledby="shows-h">
            <h2 id="shows-h" className="h2" style={{ marginBottom: 18 }}>Raptors podcasts <span className="se" style={{ fontSize: "1.1em" }}>on the shelf</span></h2>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {list.map((s) => <a key={s.id} href={s.link ?? "#"} target="_blank" rel="noopener" className="chip">{s.title}</a>)}
            </div>
          </section>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
