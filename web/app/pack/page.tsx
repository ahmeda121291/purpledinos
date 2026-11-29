import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import PackTile from "@/components/PackTile";
import { db } from "@/lib/supabase";
import { getPack } from "@/lib/pack";

export const revalidate = 600;
export const metadata: Metadata = {
  title: "The 6ix Pack · Free Raptors cards for creators · Purple Dinos",
  description: "Six fresh Toronto Raptors cards every day: the next game's key stat, the talking point, best lineups, who's heating up, franchise history and the fan vibe check. Free to post in three sizes.",
  alternates: { canonical: "/pack" },
  openGraph: { images: [{ url: "/pack/vibes.png", width: 1080, height: 1350 }] },
};

export default async function PackPage() {
  const pack = await getPack(db);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const pretty = new Date(`${today}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="pack" />
      <main className="wrap" style={{ paddingTop: 72, position: "relative" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -240, top: -220, width: 700, height: 700, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.36), transparent 65%)", pointerEvents: "none" }} />
        <section style={{ position: "relative" }}>
          <div className="k gold rise" style={{ marginBottom: 14 }}>For creators · {pretty}</div>
          <h1 className="rise" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(56px,9vw,128px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>
            The 6ix <span className="se" style={{ fontSize: "1.04em" }}>Pack</span>
          </h1>
          <p className="soft rise" style={{ margin: "24px 0 0", maxWidth: "36em", fontSize: 19 }}>
            Six fresh Raptors cards, every day. Free for your posts, threads, pods and videos, in three sizes. Keep our logo on it, tag @PurpleDinosTO, and we&apos;ll repost the best ones.
          </p>
        </section>

        <section aria-label="Today's cards" style={{ marginTop: 44, display: "grid", gap: 22, gridTemplateColumns: "repeat(auto-fill,minmax(min(330px,100%),1fr))", position: "relative" }}>
          {pack.map((c) => (
            <PackTile key={c.slot} slot={c.slot} label={c.label} title={`${c.title}${c.serif ? ` ${c.serif}` : ""}`} blurb={c.blurb} caption={c.caption} version={today} />
          ))}
        </section>

        <section className="sec" aria-labelledby="links-h" style={{ paddingTop: 72 }}>
          <div style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fit,minmax(min(380px,100%),1fr))" }}>
            <article className="glass" style={{ padding: 28 }}>
              <div className="k gold" style={{ marginBottom: 10 }}>For podcasters and editors</div>
              <h2 id="links-h" style={{ margin: 0, fontWeight: 800, fontSize: 26, letterSpacing: "-.02em" }}>Links that never go stale</h2>
              <p className="soft" style={{ margin: "8px 0 16px", fontSize: 15.5 }}>Bookmark these or drop them into a template. Each one always shows today&apos;s card. Add <span className="mono">-story</span> or <span className="mono">-wide</span> for the other sizes.</p>
              <div style={{ display: "grid", gap: 8 }}>
                {pack.map((c) => <code key={c.slot} className="mono" style={{ fontSize: 13.5, color: "var(--soft)" }}>purpledinos.ca/pack/<span className="gold">{c.slot}</span>.png</code>)}
              </div>
            </article>
            <article className="glass" style={{ padding: 28 }}>
              <div className="k gold" style={{ marginBottom: 10 }}>The deal</div>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 10, fontSize: 15.5 }} className="soft">
                <li>Free to use anywhere: X, Instagram, TikTok, YouTube, podcasts, newsletters.</li>
                <li>Keep the Purple Dinos logo on the card. That&apos;s the only rule.</li>
                <li>Every number comes from the box scores and gets checked before it ships.</li>
                <li>Tag <a href="https://x.com/PurpleDinosTO" className="gold">@PurpleDinosTO</a> when you use one. We repost the best.</li>
                <li>New pack every morning by 11 a.m. ET, after the Vibe Check lands.</li>
              </ul>
            </article>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
