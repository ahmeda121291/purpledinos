import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import Raptordle from "@/components/Raptordle";
import { GameSwitch } from "@/components/GameSwitch";
import { authConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";
const desc = "A daily Raptors Wordle: guess today's mystery Raptor from his numbers in Toronto. Eight tries, a new player every midnight, every Raptor since 1995. Free to play.";
export const metadata: Metadata = {
  title: "Raptordle: the daily Raptors Wordle, guess the mystery Raptor · Purple Dinos",
  description: desc,
  alternates: { canonical: "/raptordle" },
  openGraph: { title: "Raptordle 🦖 Guess today's mystery Raptor", description: desc, images: [{ url: "/api/raptordle/og", width: 1200, height: 675 }] },
  twitter: { card: "summary_large_image", title: "Raptordle 🦖 Guess today's mystery Raptor", description: desc, images: ["/api/raptordle/og"] },
};

const ld = {
  "@context": "https://schema.org", "@type": ["VideoGame", "WebApplication"], name: "Raptordle", url: "https://www.purpledinos.ca/raptordle",
  description: desc, applicationCategory: "GameApplication", genre: "Puzzle", operatingSystem: "Any", gamePlatform: "Web browser",
  isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
  about: { "@type": "SportsTeam", name: "Toronto Raptors" }, publisher: { "@id": "https://www.purpledinos.ca/#org" },
};

export default async function RaptordlePage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const { auth } = await searchParams;
  return (
    <div style={{ overflow: "hidden" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Header active="raptordle" />
      <main className="wrap" style={{ paddingTop: 40, paddingBottom: 72, maxWidth: 720 }}>
        <GameSwitch on="raptordle" />
        <div className="k gold" style={{ marginBottom: 12 }}>The daily game</div>
        <h1 style={{ margin: "0 0 10px", fontSize: "clamp(44px,9vw,76px)", letterSpacing: -3, lineHeight: 0.95 }}>Raptordle</h1>
        <p className="soft" style={{ margin: "0 0 26px", fontSize: 17, maxWidth: "34em" }}>One mystery Raptor a day and eight guesses to get him. Your only clues are his numbers as a Raptor. Get him, keep your streak going, and send your grid to friends.</p>
        {auth === "expired" ? <p role="alert" className="glass" style={{ padding: "12px 18px", margin: "0 0 18px", fontSize: 14.5 }}>That sign-in link expired. Ask for a new one below after you play.</p> : null}
        {auth && auth !== "expired" ? <p role="alert" className="glass" style={{ padding: "12px 18px", margin: "0 0 18px", fontSize: 14.5 }}>Sign-in didn&apos;t finish. You can try again or use email.</p> : null}
        <Raptordle authOn={authConfigured()} />
        <section aria-labelledby="how-h" style={{ marginTop: 40 }}>
          <h2 id="how-h" style={{ margin: "0 0 12px", fontSize: 24 }}>How to play Raptordle</h2>
          <ol className="soft" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8, fontSize: 15.5 }}>
            <li>Type the name of any player who has suited up for the Toronto Raptors since 1995.</li>
            <li>Each guess shows his Raptors numbers next to the mystery player&apos;s: debut year, seasons, games, points, rebounds and assists per game.</li>
            <li>Green means exact, gold means close, and the arrow points toward the answer.</li>
            <li>You get eight guesses. A new mystery Raptor drops at midnight, Toronto time, and your streak counts the days in a row you solve it.</li>
            <li>Numbers are regular season, as a Raptor only. Answers come from players with at least 82 games in Toronto; you can guess anyone who&apos;s played for the Raptors.</li>
          </ol>
          <p className="muted" style={{ margin: "14px 0 0", fontSize: 13.5 }}>Like Wordle, but for Raptors fans. Share your grid without giving away the answer.</p>
        </section>
        <div style={{ marginTop: 40, display: "flex", justifyContent: "center", opacity: 0.85 }}>
          <a href="https://relaydle.com/"><img src="https://relaydle.com/badge.svg" alt="Listed on relaydle, the daily games directory" width="144" height="28" loading="lazy" /></a>
        </div>
      </main>
      <Footer />
    </div>
  );
}
