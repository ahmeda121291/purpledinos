import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import HigherLower from "@/components/HigherLower";
import { GameSwitch } from "@/components/GameSwitch";

const desc = "Two Raptors seasons, one hidden stat: tap who's higher. Points, plus-minus, PER and more, every Raptor since 1995. One miss ends your streak. New run every day.";
export const metadata: Metadata = {
  title: "Raptors Higher or Lower: how long can your streak go? · Purple Dinos",
  description: desc,
  alternates: { canonical: "/higher-lower" },
  openGraph: { title: "Raptors Higher or Lower 🦖 How long can your streak go?", description: desc, images: [{ url: "/api/hl/og", width: 1200, height: 675 }] },
  twitter: { card: "summary_large_image", title: "Raptors Higher or Lower 🦖", description: desc, images: ["/api/hl/og"] },
};

const ld = {
  "@context": "https://schema.org", "@type": ["VideoGame", "WebApplication"], name: "Raptors Higher or Lower", url: "https://www.purpledinos.ca/higher-lower",
  description: desc, applicationCategory: "GameApplication", genre: "Sports trivia", operatingSystem: "Any", gamePlatform: "Web browser",
  isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
  about: { "@type": "SportsTeam", name: "Toronto Raptors" }, publisher: { "@id": "https://www.purpledinos.ca/#org" },
};

export default async function HigherLowerPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  return (
    <div style={{ overflow: "hidden" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Header active="raptordle" />
      <main className="wrap" style={{ paddingTop: 40, paddingBottom: 72, maxWidth: 760 }}>
        <GameSwitch on="hl" />
        <h1 style={{ margin: "0 0 10px", fontSize: "clamp(40px,8.5vw,72px)", letterSpacing: -3, lineHeight: 0.95 }}>Higher or Lower</h1>
        <p className="soft" style={{ margin: "0 0 24px", fontSize: 17, maxWidth: "34em" }}>Two Raptors, one hidden stat. Pick who&apos;s higher. Keep going until you miss.</p>
        <HigherLower initialSeed={s ?? null} />
        <section id="stats" aria-labelledby="stats-h" style={{ marginTop: 44, scrollMarginTop: 90 }}>
          <h2 id="stats-h" style={{ margin: "0 0 12px", fontSize: 24 }}>The stats</h2>
          <ul className="soft" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8, fontSize: 15.5 }}>
            <li><strong className="ink">Per game:</strong> points, rebounds, assists, steals, blocks, threes made.</li>
            <li><strong className="ink">Season counts:</strong> 30-point games and double-doubles.</li>
            <li><strong className="ink">Advanced:</strong> plus-minus per game (how much Toronto won his minutes by), PER, true shooting % and usage rate.</li>
            <li>The first three rounds stick to points, rebounds, assists and threes. After that, any stat can come up and some rounds ask who&apos;s <strong className="ink">lower</strong>.</li>
            <li><strong className="ink">Every round is about 2% harder than the last</strong>, with no ceiling: the numbers get closer, the advanced stats and the &ldquo;wait, really?&rdquo; matchups come up more, and lesser-known Raptors start to show up. Long streaks are for the experts.</li>
            <li><strong className="ink">Badges</strong> at 5, 10, 15, 25, 40, 60 and 100 in a row: Hatchling, 905 Call-Up, Jurassic Park, Purple Era, We The North, Four Bounces, Larry O&apos;B. They stay even when a streak ends.</li>
            <li>About a third of rounds are teammates from the same season.</li>
          </ul>
          <p className="muted" style={{ margin: "14px 0 0", fontSize: 13.5 }}>Every Raptors regular season from 1995-96 to 2025-26 with 20+ games and 15+ minutes a night, as a Raptor only, from the NBA&apos;s official stats. Plus-minus and PER start in 1996-97. The daily run is the same for everyone and your first try counts. Free play is endless.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
