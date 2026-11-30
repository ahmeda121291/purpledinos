import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import Raptordle from "@/components/Raptordle";
import { authConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";
const desc = "Guess today's mystery Raptor from his numbers as a Raptor. Eight tries, a new player every day, every Raptor since 1995. Free, no sign-up needed.";
export const metadata: Metadata = {
  title: "Raptordle · the daily Raptors guessing game · Purple Dinos",
  description: desc,
  alternates: { canonical: "/raptordle" },
  openGraph: { title: "Raptordle 🦖 Guess today's mystery Raptor", description: desc, images: [{ url: "/api/raptordle/og", width: 1200, height: 675 }] },
  twitter: { card: "summary_large_image", title: "Raptordle 🦖 Guess today's mystery Raptor", description: desc, images: ["/api/raptordle/og"] },
};

export default async function RaptordlePage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const { auth } = await searchParams;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="raptordle" />
      <main className="wrap" style={{ paddingTop: 56, paddingBottom: 72, maxWidth: 720 }}>
        <div className="k gold" style={{ marginBottom: 12 }}>The daily game</div>
        <h1 style={{ margin: "0 0 10px", fontSize: "clamp(44px,9vw,76px)", letterSpacing: -3, lineHeight: 0.95 }}>Raptordle</h1>
        <p className="soft" style={{ margin: "0 0 26px", fontSize: 17, maxWidth: "34em" }}>One mystery Raptor a day. Guess him from his numbers in Toronto: debut year, seasons, games, points, rebounds and assists. Eight tries. No sign-up needed to play.</p>
        {auth === "expired" ? <p role="alert" className="glass" style={{ padding: "12px 18px", margin: "0 0 18px", fontSize: 14.5 }}>That sign-in link expired. Ask for a new one below after you play.</p> : null}
        {auth && auth !== "expired" ? <p role="alert" className="glass" style={{ padding: "12px 18px", margin: "0 0 18px", fontSize: 14.5 }}>Sign-in didn&apos;t finish. You can try again or use email.</p> : null}
        <Raptordle authOn={authConfigured()} />
        <p className="muted" style={{ margin: "22px 0 0", fontSize: 13 }}>Numbers are regular-season, as a Raptor only. Answers come from players with at least 82 games in Toronto; you can guess anyone who&apos;s played for the Raptors.</p>
      </main>
      <Footer />
    </div>
  );
}
