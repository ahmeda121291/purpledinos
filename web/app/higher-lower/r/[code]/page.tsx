import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Header, Footer } from "@/components/Chrome";
import { GameSwitch } from "@/components/GameSwitch";
import { STATS, dayNo, dayOf, decode, extend, fmt, record, short, val, type Round } from "@/lib/hl/engine";

// One shared result. Rebuilt from the code in the URL (seed + streak), no database.
function load(code: string) {
  const r = decode(code);
  if (!r) return null;
  let rs: Round[] = [];
  for (let i = 0; i <= r.streak; i++) rs = extend(r.seed, rs);
  return { ...r, miss: rs[r.streak] };
}

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const r = load(code);
  if (!r) return { title: "Raptors Higher or Lower · Purple Dinos" };
  const title = `Streak of ${r.streak} · Raptors Higher or Lower`;
  const desc = `Out on ${STATS[r.miss.stat].label}: ${r.miss.a.name} vs ${r.miss.b.name}. Can you go longer?`;
  const img = `/api/hl/og/${code}`;
  return {
    title: `${title} · Purple Dinos`, description: desc, robots: { index: false },
    openGraph: { title, description: desc, images: [{ url: img, width: 1200, height: 675 }] },
    twitter: { card: "summary_large_image", title, description: desc, images: [img] },
  };
}

export default async function HigherLowerResult({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = load(code);
  if (!r) notFound();
  const { streak, seed, miss } = r;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="raptordle" />
      <main className="wrap" style={{ paddingTop: 40, paddingBottom: 72, maxWidth: 760 }}>
        <GameSwitch on="hl" />
        <div className="k gold" style={{ marginBottom: 10 }}>{seed.startsWith("d") ? `Daily #${dayNo(dayOf(seed))}` : "Free play"} · Raptors Higher or Lower</div>
        <h1 style={{ margin: "0 0 8px", fontSize: "clamp(40px,9vw,72px)", letterSpacing: -2.5, lineHeight: 0.95 }}>Streak: {streak}</h1>
        <p className="soft" style={{ margin: "0 0 22px", fontSize: 17 }}>Went out on round {streak + 1}: who&apos;s {miss.dir === "hi" ? "higher" : "lower"} in {STATS[miss.stat].label}?</p>
        <section className="glass" style={{ padding: "18px clamp(14px,3vw,24px)", display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 12 }}>
          {[miss.a, miss.b].map((p, k) => {
            const win = (k === 0 ? "a" : "b") === miss.answer;
            return (
              <div key={k} style={{ display: "grid", gap: 6, padding: "14px", borderRadius: 18, border: `1.5px solid ${win ? "#7FD69A" : "rgba(243,238,230,.12)"}` }}>
                <span className="k gold" style={{ fontSize: 11 }}>{short(p.season)} · {record(p.season)}</span>
                <strong style={{ fontSize: 22, lineHeight: 1.05 }}>{p.name}</strong>
                <span className="mono" style={{ fontSize: 34, fontWeight: 800, color: win ? "#7FD69A" : "var(--ink)" }}>{fmt(val(p, miss.stat)!, miss.stat)}</span>
              </div>
            );
          })}
        </section>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 22 }}>
          <Link className="btn btn-g" href="/higher-lower">Start your streak</Link>
          <Link className="btn btn-o" href={`/higher-lower?s=${seed}`}>Play these same questions</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
