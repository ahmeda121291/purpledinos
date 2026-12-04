/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import FeedView from "@/components/FeedView";
import type { FeedPost } from "@/components/PostCard";
import { db } from "@/lib/supabase";
import { admin } from "@/lib/ingest";
import { ClipRail } from "@/components/Highlight";
import { latestGameClips } from "@/lib/clips";
import VibeCheck from "@/components/VibeCheck";
import { sharePreview } from "@/lib/seo";

export const revalidate = 120;
// The account list is the part of this page that doesn't change hourly, so it carries the search intent
// ("who's worth following on Raptors Twitter") and gets its own section and ItemList markup.
// feed_accounts has no public read policy, so this needs the server key (production only; previews
// fall back to the writers seen in recent posts).
async function writers() {
  const { data } = await admin().from("feed_accounts").select("handle, name").eq("active", true).eq("status", "ok").eq("lane", "writers").order("name");
  return ((data as { handle: string; name: string | null }[]) ?? []).map((a) => ({ handle: a.handle, name: (a.name ?? a.handle).trim() }));
}

export async function generateMetadata(): Promise<Metadata> {
  const n = (await writers().catch(() => [])).length;
  const who = n ? `${n} Raptors beat writers, podcasters and film-room accounts` : "Raptors beat writers, podcasters and film-room accounts";
  return {
    title: "Raptors Twitter, curated: the best Raptors accounts on X · Purple Dinos",
    description: `Raptors Twitter in one feed: posts from ${who} on X. Original posts only, no replies or reposts. Checked for new posts every 5 minutes.`,
    alternates: { canonical: "/feed" }, ...sharePreview("Raptors Twitter, minus the noise", "The best Raptors writers, podcasters and film nerds on X, in one feed.", "/opengraph-image"),
  };
}

export default async function Feed() {
  const { data } = await db.from("v_feed").select("*").eq("raptors", true).order("created_at", { ascending: false }).limit(400);
  const posts = (data as FeedPost[]) ?? [];
  const { data: vibes } = await db.from("v_vibes").select("*").order("check_date", { ascending: false }).limit(2);
  const reel = await latestGameClips(8).catch(() => ({ clips: [], game: null }));
  let accounts = await writers().catch(() => [] as { handle: string; name: string }[]);
  if (!accounts.length) {
    const seen = new Map<string, string>();
    for (const p of posts as any[]) if (p.lane === "writers" && p.handle && !seen.has(p.handle)) seen.set(p.handle, String(p.name ?? p.handle).trim());
    accounts = [...seen].map(([handle, name]) => ({ handle, name })).sort((a, b) => a.name.localeCompare(b.name));
  }
  const ld = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: "Raptors Twitter, curated", url: "https://www.purpledinos.ca/feed",
    description: "Original posts from Toronto Raptors beat writers, podcasters and film-room accounts on X.",
    isPartOf: { "@id": "https://www.purpledinos.ca/#site" },
    mainEntity: { "@type": "ItemList", name: "Raptors accounts in the feed", numberOfItems: accounts.length,
      itemListElement: accounts.map((a, i) => ({ "@type": "ListItem", position: i + 1, name: a.name, url: `https://x.com/${a.handle}` })) },
  };
  return (
    <div style={{ overflow: "hidden" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Header active="feed" />
      <main className="wrap" style={{ paddingTop: 64, position: "relative" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -220, top: -180, width: 620, height: 620, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.32), rgba(107,63,212,0) 65%)", pointerEvents: "none" }} />
        <div style={{ position: "relative" }}>
          <div className="k gold rise" style={{ marginBottom: 12 }}>The feed · Raptors only · checked every 5 min</div>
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
        {accounts.length ? (
          <section style={{ paddingTop: 56, paddingBottom: 24, position: "relative" }} aria-labelledby="who-h">
            <div className="k gold" style={{ marginBottom: 12 }}>Raptors Twitter · who to follow</div>
            <h2 id="who-h" style={{ margin: "0 0 10px", fontWeight: 800, fontSize: "clamp(28px,3.4vw,42px)", letterSpacing: "-.03em" }}>Who&apos;s <span className="se" style={{ fontSize: "1.08em" }}>in the feed</span></h2>
            <p className="soft" style={{ margin: "0 0 18px", maxWidth: "40em" }}>The {accounts.length} Raptors accounts on X this page reads: beat writers, podcasters and film-room regulars. We show their original Raptors posts and link back to each one.</p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", gap: 10, flexWrap: "wrap" }}>
              {accounts.map((a) => (
                <li key={a.handle}><a className="chip" href={`https://x.com/${a.handle}`} target="_blank" rel="noopener">{a.name} <span className="muted">@{a.handle}</span></a></li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <Footer />
    </div>
  );
}
