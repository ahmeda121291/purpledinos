/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import AskBox from "@/components/AskBox";
import { db } from "@/lib/supabase";
import { sharePreview } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Ask the Lab · Raptors stats answered · Purple Dinos",
  description: "Ask any Toronto Raptors stats question. The Lab answers from every Raptors box score since 1995-96, with every number checked.",
  alternates: { canonical: "/ask" }, ...sharePreview("Ask the Lab any Raptors stat question", "Plain English in, an answer from every Raptors box score since 1995 out, with a card to share.", "/opengraph-image"),
};

export default async function AskPage() {
  const { data } = await db.from("v_lab_answers").select("*").order("answered_at", { ascending: false }).limit(12);
  const recent = (data as any[]) ?? [];
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="ask" />
      <main className="wrap" style={{ paddingTop: 72, position: "relative" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -240, top: -220, width: 700, height: 700, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.36), transparent 65%)", pointerEvents: "none" }} />
        <div style={{ display: "grid", gap: 40, gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))", alignItems: "start", position: "relative" }}>
          <section>
            <div className="k gold" style={{ marginBottom: 14 }}>30 years of box scores</div>
            <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(52px,8vw,112px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>Ask the <span className="se" style={{ fontSize: "1.04em" }}>Lab</span></h1>
            <p className="soft" style={{ margin: "24px 0 0", maxWidth: "32em", fontSize: 19 }}>
              Any Raptors stats question: a player, a stat line, a matchup, a record. The Lab checks every Raptors game since 1995-96 and answers with a card you can post. If the box scores can&apos;t answer it, it tells you so instead of guessing.
            </p>
          </section>
          <section aria-label="Ask a question"><AskBox /></section>
        </div>
        {recent.length ? (
          <section className="sec" aria-labelledby="recent-h">
            <div className="k gold" style={{ marginBottom: 12 }}>Recently asked</div>
            <h2 id="recent-h" className="h2" style={{ marginBottom: 22 }}>Fresh <span className="se" style={{ fontSize: "1.1em" }}>answers</span></h2>
            <div style={{ display: "grid", gap: 18, gridTemplateColumns: "repeat(auto-fill,minmax(min(340px,100%),1fr))" }}>
              {recent.map((r) => (
                <article key={r.id} className="glass" style={{ padding: 14, borderRadius: 22 }}>
                  <img src={`/api/ask/card/${r.id}`} alt={r.answer?.headline} width={1200} height={675} loading="lazy" style={{ width: "100%", height: "auto", borderRadius: 14 }} />
                  <p className="soft" style={{ margin: "10px 4px 2px", fontSize: 14.5 }}>&ldquo;{r.question}&rdquo;</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
