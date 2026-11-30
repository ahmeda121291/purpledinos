/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "@/components/Chrome";
import { Lookup } from "@/components/FanBits";
import { db } from "@/lib/supabase";
import { ARCHETYPES, COMPS, archetypeById, askIntent, roastIntent, METERS } from "@/lib/fanData";
import { moodIndex } from "@/lib/fan";

export const revalidate = 120;
export const metadata: Metadata = {
  title: "What kind of Raptors fan are you? · Fan Diagnosis · Purple Dinos",
  description: "Tag @PurpleDinosTO and say \"diagnose me\". The Lab reads your Raptors posts and tells you what kind of fan you are, which Raptor you'd be, and how doomed you sound.",
  alternates: { canonical: "/fan" },
  openGraph: { images: [{ url: "/api/fan/mood", width: 1200, height: 675 }] },
};

export default async function FanHub() {
  const [{ data: recent }, week, all] = await Promise.all([
    db.from("v_fan").select("handle, display_handle, name, avatar_url, result, finished_at").order("finished_at", { ascending: false }).limit(60),
    moodIndex(db, 7),
    moodIndex(db, 3650),
  ]);
  const wall = ((recent as any[]) ?? []).filter((r) => r.result && r.result.archetype !== "lurker").slice(0, 24);
  // Small numbers stay off the page until there is a real crowd to report on.
  const m = week.n >= 8 ? week : all;
  const showMood = m.n >= 8, showWall = wall.length >= 6, showCounts = all.n >= 20;
  const counts = new Map(all.mix.map((x: any) => [x.id, x.count]));

  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="fan" />
      <main className="wrap" style={{ paddingTop: 72, position: "relative" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -240, top: -220, width: 700, height: 700, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.38), transparent 65%)", pointerEvents: "none" }} />
        <div aria-hidden="true" className="drift2" style={{ position: "absolute", right: -280, top: 80, width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, rgba(217,184,120,.14), transparent 65%)", pointerEvents: "none" }} />

        <section style={{ position: "relative" }}>
          <div className="k gold rise" style={{ marginBottom: 14 }}>The Lab · Fan Diagnosis</div>
          <h1 className="rise" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(48px,8vw,118px)", lineHeight: 0.9, letterSpacing: "-.05em", maxWidth: "11em" }}>
            What kind of Raptors fan <span className="se" style={{ fontSize: "1.04em" }}>are you, really?</span>
          </h1>
          <p className="soft rise" style={{ margin: "26px 0 0", maxWidth: "36em", fontSize: 19 }}>
            Tag us on X and say &quot;diagnose me&quot;. The Lab reads your Raptors posts, then replies with your diagnosis, your Raptors comp, your guy, your fan superpower and exactly how doomed you sound. Want it spicier? Say &quot;roast me&quot; instead.
          </p>
          <div className="rise" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 32 }}>
            <a className="btn btn-g" href={askIntent()} style={{ fontSize: 17 }}>Get diagnosed on X →</a>
            <a className="btn btn-o" href={roastIntent()}>Get roasted instead</a>
            <a className="btn btn-o" href="#archetypes">See all the diagnoses</a>
          </div>
          <ol style={{ listStyle: "none", padding: 0, margin: "48px 0 0", display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit,minmax(min(240px,100%),1fr))" }}>
            {[
              ["01", "Tag us", "Post \"@PurpleDinosTO diagnose me\" from your own account. Self-diagnosis only."],
              ["02", "The Lab reads", "Your recent public Raptors posts: when you post, who you post about, how you take a loss."],
              ["03", "Get your cards", "A reply within minutes, plus a page with your full read and cards for X, feeds and stories."],
            ].map(([n, t, d]) => (
              <li key={n} className="glass" style={{ padding: 24 }}>
                <div className="se" style={{ fontSize: 34, lineHeight: 1 }}>{n}</div>
                <div style={{ fontWeight: 800, fontSize: 20, marginTop: 10 }}>{t}</div>
                <p className="soft" style={{ margin: "6px 0 0", fontSize: 15 }}>{d}</p>
              </li>
            ))}
          </ol>
          <div style={{ marginTop: 32 }}><Lookup /></div>
        </section>

        {showMood ? (
          <section className="sec" aria-labelledby="mood-h">
            <div className="sechead">
              <div>
                <div className="k gold" style={{ marginBottom: 12 }}>{m === week ? "This week" : "All-time"} · {m.n} fan{m.n === 1 ? "" : "s"} diagnosed</div>
                <h2 id="mood-h" className="h2">Raptors Twitter <span className="se" style={{ fontSize: "1.1em" }}>Mood Index</span></h2>
              </div>
            </div>
            <div style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fit,minmax(min(380px,100%),1fr))" }}>
              <article className="glass" style={{ padding: 30, display: "flex", flexDirection: "column", gap: 20 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                  <span className="mono gold" style={{ fontSize: 96, lineHeight: 1 }}>{m.meters.doom}</span>
                  <span className="mono muted" style={{ fontSize: 24 }}>/100</span>
                </div>
                <div className="k soft" style={{ marginTop: -10 }}>Average doom level</div>
                {METERS.filter((x) => x.id !== "doom").map((x) => (
                  <div key={x.id}>
                    <div className="k muted" style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span>{x.lo}</span><span>{x.hi}</span></div>
                    <div className="track" style={{ height: 8 }}><span className="bar" style={{ height: 8, width: `${Math.max(4, (m.meters as any)[x.id])}%` }} /></div>
                  </div>
                ))}
              </article>
              <article className="glass" style={{ padding: 30, display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="k gold">The mix</div>
                {m.mix.slice(0, 7).map((x: any) => (
                  <div key={x.id}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 17, marginBottom: 6 }}>
                      <span>{x.emoji} {x.name}</span><span className="mono" style={{ color: x.color }}>{x.pct}%</span>
                    </div>
                    <div className="track" style={{ height: 8 }}><span className="bar" style={{ height: 8, width: `${Math.max(3, x.pct)}%`, background: `linear-gradient(90deg, var(--purple), ${x.color})` }} /></div>
                  </div>
                ))}
              </article>
            </div>
          </section>
        ) : null}

        {showWall ? (
          <section className="sec" aria-labelledby="wall-h">
            <div className="sechead">
              <div>
                <div className="k gold" style={{ marginBottom: 12 }}>Fresh out of the Lab</div>
                <h2 id="wall-h" className="h2">Recently <span className="se" style={{ fontSize: "1.1em" }}>diagnosed</span></h2>
              </div>
            </div>
            <div className="grid-auto" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(300px,100%),1fr))", gap: 18 }}>
              {wall.map((r: any) => {
                const a = archetypeById(r.result.archetype);
                return (
                  <Link key={r.handle} href={`/fan/${r.handle}`} className="glass lift" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 22, textDecoration: "none", color: "var(--ink)", borderTop: `3px solid ${a.color}` }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {r.avatar_url ? <img src={r.avatar_url} alt="" width={36} height={36} style={{ borderRadius: "50%" }} /> : null}
                      <span className="mono gold" style={{ fontSize: 14 }}>@{r.display_handle ?? r.handle}</span>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 24, letterSpacing: "-.02em", color: a.color }}>{a.name} {a.emoji}</div>
                    <p className="soft" style={{ margin: 0, fontSize: 15, lineHeight: 1.4 }}>{r.result.headline}</p>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        <section id="archetypes" className="sec" aria-labelledby="arch-h">
          <div className="sechead">
            <div>
              <div className="k gold" style={{ marginBottom: 12 }}>{ARCHETYPES.length} ways to love a basketball team</div>
              <h2 id="arch-h" className="h2">The <span className="se" style={{ fontSize: "1.1em" }}>diagnoses</span></h2>
            </div>
          </div>
          <div className="grid-auto" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(280px,100%),1fr))", gap: 18 }}>
            {ARCHETYPES.map((a) => (
              <article key={a.id} className="glass" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 32 }} aria-hidden="true">{a.emoji}</span>
                  {showCounts && counts.get(a.id) ? <span className="k muted">{counts.get(a.id)} diagnosed</span> : null}
                </div>
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: 22, letterSpacing: "-.02em", color: a.color }}>{a.name}</h3>
                <p className="soft" style={{ margin: 0, fontSize: 15 }}>{a.tagline}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="sec" aria-labelledby="comps-h" style={{ paddingTop: 80 }}>
          <div className="k gold" style={{ marginBottom: 12 }}>Your Raptors comp could be</div>
          <h2 id="comps-h" className="h2" style={{ marginBottom: 26 }}>Thirty years of <span className="se" style={{ fontSize: "1.1em" }}>personalities</span></h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {COMPS.map((c) => <span key={c.id} className="chip" title={c.line}>{c.name} <span className="muted mono" style={{ fontSize: 12 }}>{c.era}</span></span>)}
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 40 }}>
            <a className="btn btn-g" href={askIntent()}>Find out which one you are →</a>
          </div>
          <p className="muted" style={{ marginTop: 28, fontSize: 14, maxWidth: "46em" }}>
            Only public posts, only Raptors posts, only for people who ask. Changed your mind? Tweet &quot;@PurpleDinosTO delete my diagnosis&quot; and it&apos;s gone.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
