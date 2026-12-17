import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Header, Footer } from "@/components/Chrome";
import { GameSwitch } from "@/components/GameSwitch";
import { CHAMPS_STRENGTH, SLOTS, dayNo, decode, play, short, validRun } from "@/lib/champs/engine";

// One shared result. Everything is rebuilt from the code in the URL, so the page needs no database.
function load(code: string) {
  const r = decode(code);
  if (!r || !validRun(r.seed, r.five)) return null;
  return { ...r, s: play(r.seed, r.five) };
}
const dayOf = (seed: string) => `${seed.slice(1, 5)}-${seed.slice(5, 7)}-${seed.slice(7, 9)}`;

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const r = load(code);
  if (!r) return { title: "Beat the '19 Champs · Purple Dinos" };
  const title = `${r.s.line} (${r.s.wins}-${r.s.losses}) · Beat the '19 Champs`;
  const desc = `${r.five.map((x) => `${x.p.name} ${short(x.p.season)}`).join(", ")}. Can your five do better?`;
  const img = `/api/champs/og/${code}`;
  return {
    title: `${title} · Purple Dinos`, description: desc, robots: { index: false },
    openGraph: { title, description: desc, images: [{ url: img, width: 1200, height: 675 }] },
    twitter: { card: "summary_large_image", title, description: desc, images: [img] },
  };
}

export default async function ChampsResult({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = load(code);
  if (!r) notFound();
  const { s, five, seed } = r;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="raptordle" />
      <main className="wrap" style={{ paddingTop: 40, paddingBottom: 72, maxWidth: 760 }}>
        <GameSwitch on="champs" />
        <div className="k gold" style={{ marginBottom: 10 }}>{seed.startsWith("d") ? `Daily #${dayNo(dayOf(seed))}` : "Free play"} · Beat the &rsquo;19 Champs</div>
        <h1 style={{ margin: "0 0 8px", fontSize: "clamp(38px,8vw,64px)", letterSpacing: -2.5, lineHeight: 0.95 }}>{s.line}</h1>
        <p className="soft" style={{ margin: "0 0 22px", fontSize: 17 }}>Series {s.wins}-{s.losses}. MVP {s.mvp.name} ({short(s.mvp.season)}), {s.mvp.ppg} points a game.</p>
        <section className="glass" style={{ padding: "18px clamp(14px,3vw,24px)", display: "grid", gap: 10 }}>
          <span className="k muted">The five · rated {s.you} vs the champs&apos; {CHAMPS_STRENGTH.total}</span>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
            {five.map((x) => (
              <li key={x.slot} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(243,238,230,.08)" }}>
                <span><span className="k muted" style={{ fontSize: 11, marginRight: 8 }}>{SLOTS[x.slot]}</span><strong>{x.p.name}</strong> <span className="muted" style={{ whiteSpace: "nowrap" }}>{short(x.p.season)}</span></span>
                <span className="mono soft" style={{ fontSize: 13 }}>{x.p.ppg}/{x.p.rpg}/{x.p.apg}</span>
              </li>
            ))}
          </ul>
          <p className="mono" style={{ margin: "4px 0 0", fontSize: 14 }}>{s.games.map((g) => `G${g.n} ${g.you}-${g.them}${g.won ? " W" : " L"}`).join(" · ")}</p>
        </section>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 22 }}>
          <Link className="btn btn-g" href="/champs">Build your five</Link>
          <Link className="btn btn-o" href={`/champs?s=${seed}`}>Try these same spins</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
