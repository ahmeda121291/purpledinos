/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "@/components/Chrome";
import WireApply from "@/components/WireApply";
import { db } from "@/lib/supabase";
import { sharePreview } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Get on the Wire · Purple Dinos",
  description: "Post about the Raptors? Apply to the Purple Dinos Wire. The Lab reads your Raptors posts, and if you're in, your takes show on our Feed. The best get reposted.",
  alternates: { canonical: "/wire" }, ...sharePreview("Get on the Purple Dinos Wire", "Post about the Raptors? Apply to have your takes on our Feed.", "/opengraph-image"),
};

export default async function WirePage() {
  const { data } = await db.from("v_wire_members").select("*").order("added_at");
  const members = (data as any[]) ?? [];
  const featured = members.filter((m) => m.lane === "writers"), community = members.filter((m) => m.lane === "community");
  const Grid = ({ list }: { list: any[] }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
      {list.map((m) => (
        <a key={m.handle} href={`https://x.com/${m.handle}`} target="_blank" rel="noopener" className="chip" style={{ textDecoration: "none", color: "var(--ink)" }}>
          {m.avatar_url ? <img src={m.avatar_url} alt="" width={22} height={22} style={{ borderRadius: "50%" }} /> : null}@{m.handle}
        </a>
      ))}
    </div>
  );
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="wire" />
      <main className="wrap" style={{ paddingTop: 72, position: "relative" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -240, top: -220, width: 700, height: 700, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.36), transparent 65%)", pointerEvents: "none" }} />
        <div style={{ display: "grid", gap: 40, gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))", alignItems: "start", position: "relative" }}>
          <section>
            <div className="k gold" style={{ marginBottom: 14 }}>For Raptors voices</div>
            <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(52px,8vw,112px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>
              Get on the <span className="se" style={{ fontSize: "1.04em" }}>Wire</span>
            </h1>
            <p className="soft" style={{ margin: "24px 0 0", maxWidth: "32em", fontSize: 19 }}>
              The Wire is Raptors Twitter, curated. Post about the Raptors? Apply, and the Lab reads your recent posts. If you&apos;re in, your takes show on the Purple Dinos Feed. The best get reposted.
            </p>
            <ol style={{ listStyle: "none", padding: 0, margin: "30px 0 0", display: "grid", gap: 14 }}>
              {[
                ["Community", "Pass the Lab's review and your Raptors posts show on the Feed. Instant."],
                ["Featured", "The team hand-picks Community voices for reposts from @PurpleDinosTO."],
                ["What the Lab looks for", "About a Raptors post a week, your own takes (not just links), and no hate or harassment. Big or small accounts, same bar."],
              ].map(([t, d]) => (
                <li key={t} style={{ display: "flex", gap: 14 }}>
                  <span className="gold" aria-hidden="true">◆</span>
                  <span><strong>{t}.</strong> <span className="soft">{d}</span></span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-label="Apply" style={{ marginTop: 8 }}><WireApply /></section>
        </div>

        <section className="sec" aria-labelledby="who-h">
          <div className="k gold" style={{ marginBottom: 12 }}>{members.length} voices</div>
          <h2 id="who-h" className="h2" style={{ marginBottom: 22 }}>Who&apos;s on <span className="se" style={{ fontSize: "1.1em" }}>the Wire</span></h2>
          <div className="k muted" style={{ marginBottom: 10 }}>Featured</div>
          <Grid list={featured} />
          {community.length ? (<><div className="k muted" style={{ margin: "26px 0 10px" }}>Community</div><Grid list={community} /></>) : null}
          <p style={{ marginTop: 28 }}><Link href="/feed" className="gold">Read the Feed →</Link></p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
