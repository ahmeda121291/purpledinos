import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import Champs from "@/components/Champs";
import { GameSwitch } from "@/components/GameSwitch";

const desc = "Spin five Raptors seasons, draft one player from each, and play the 2019 champions in a best-of-seven. Same wheel for everyone each day. Free to play.";
export const metadata: Metadata = {
  title: "Beat the '19 Champs: build a Raptors five to take on the 2019 title team · Purple Dinos",
  description: desc,
  alternates: { canonical: "/champs" },
  openGraph: { title: "Beat the '19 Champs 🦖 Can your five take down Kawhi's Raptors?", description: desc, images: [{ url: "/api/champs/og", width: 1200, height: 675 }] },
  twitter: { card: "summary_large_image", title: "Beat the '19 Champs 🦖", description: desc, images: ["/api/champs/og"] },
};

const ld = {
  "@context": "https://schema.org", "@type": ["VideoGame", "WebApplication"], name: "Beat the '19 Champs", url: "https://www.purpledinos.ca/champs",
  description: desc, applicationCategory: "GameApplication", genre: "Sports", operatingSystem: "Any", gamePlatform: "Web browser",
  isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
  about: { "@type": "SportsTeam", name: "Toronto Raptors" }, publisher: { "@id": "https://www.purpledinos.ca/#org" },
};

export default async function ChampsPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  return (
    <div style={{ overflow: "hidden" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Header active="raptordle" />
      <main className="wrap" style={{ paddingTop: 40, paddingBottom: 72, maxWidth: 760 }}>
        <GameSwitch on="champs" />
        <h1 style={{ margin: "0 0 10px", fontSize: "clamp(40px,8.5vw,72px)", letterSpacing: -3, lineHeight: 0.95 }}>Beat the &rsquo;19 Champs</h1>
        <p className="soft" style={{ margin: "0 0 24px", fontSize: 17, maxWidth: "34em" }}>Spin five Raptors seasons. Take one player from each. Then your five plays Kawhi, Lowry and the 2019 title team in a best-of-seven.</p>
        <Champs initialSeed={s ?? null} />
        <section id="how" aria-labelledby="how-h" style={{ marginTop: 44, scrollMarginTop: 90 }}>
          <h2 id="how-h" style={{ margin: "0 0 12px", fontSize: 24 }}>How the sim works</h2>
          <ol className="soft" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8, fontSize: 15.5 }}>
            <li>Each spin lands on a Raptors season from 1995-96 to 2025-26. The 2018-19 season is left out, since that team is your opponent. You get one re-spin per run.</li>
            <li>You pick one player from that season&apos;s rotation (20+ games, 15+ minutes a night) for a guard, wing, forward or big spot. A player can only fill the spots that match how he played. You can play him out of position, but it costs 3 points.</li>
            <li>Every player-season gets one rating: Game Score per 36 minutes, adjusted for pace and scoring in his era, with a little credit for how much his team won. Short stints count for less.</li>
            <li>Your team rating is the five ratings added up, plus a bonus for a true star. Points come off for no playmaker, no size, or too many players who need the ball.</li>
            <li>The champs are rated with the same formula: Lowry, Green, Leonard, Siakam and Gasol. They get home court in a 2-2-1-1-1 series. Each game&apos;s margin is the gap in ratings plus home court plus a real dose of luck.</li>
            <li>The daily wheel is the same for everyone and counts once. Free play is unlimited and never counts.</li>
          </ol>
          <p className="muted" style={{ margin: "14px 0 0", fontSize: 13.5 }}>Regular-season numbers, as a Raptor only, from the NBA&apos;s official stats.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
