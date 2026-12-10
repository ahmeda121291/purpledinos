/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header, Footer } from "@/components/Chrome";
import { getLatestGrades } from "@/lib/cards";
import { decodeMine, encodeMine } from "@/lib/myGrades";
import { teamName } from "@/lib/teams";

// The link fans post: X unfurls it as their report card, and the page sends people to grade too.
type P = { params: Promise<{ gameId: string }>; searchParams: Promise<{ v?: string }> };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { gameId } = await params;
  const v = encodeMine(decodeMine((await searchParams).v));
  const g = await getLatestGrades(gameId);
  if (!g) return {};
  const id = g.game.game_id;
  const title = `My Raptors report card: ${g.game.team_pts}–${g.game.opp_pts} ${g.game.is_home ? "vs" : "at"} ${teamName(g.game.opponent_abbr)}`;
  const image = `https://www.purpledinos.ca/api/grades/card/${id}?v=${v}`;
  return {
    title: `${title} · Purple Dinos`, description: "Grade every Raptor, see the Lab's grades from the numbers, and post your own report card.",
    robots: { index: false }, alternates: { canonical: `/grades/${id}` },
    openGraph: { title, images: [{ url: image, width: 1200, height: 675 }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function Mine({ params, searchParams }: P) {
  const { gameId } = await params;
  const v = encodeMine(decodeMine((await searchParams).v));
  const g = await getLatestGrades(gameId);
  if (!g) notFound();
  const id = g.game.game_id;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="grades" />
      <main className="wrap" style={{ paddingTop: 64, maxWidth: 980 }}>
        <div className="k gold" style={{ marginBottom: 14 }}>A fan&apos;s report card. Think they got it wrong?</div>
        <img src={`/api/grades/card/${id}?v=${v}`} alt="A fan's grades for every Raptor in this game" width={1200} height={675} style={{ width: "100%", height: "auto", borderRadius: 18, border: "1px solid rgba(243,238,230,.14)" }} />
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 24 }}>
          <Link className="btn btn-g" href={`/grades/${id}`}>Grade them yourself →</Link>
          <Link className="btn btn-o" href="/grades">Latest game</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
