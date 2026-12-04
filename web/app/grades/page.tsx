import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GradesView from "@/components/GradesView";
import { getLatestGrades } from "@/lib/cards";
import { db } from "@/lib/supabase";
import { getJerseyMap } from "@/lib/players";
import { gameClips } from "@/lib/clips";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Raptors player grades after every game · Jurassic Park Grades · Purple Dinos",
  description: "A letter grade for every Raptor after every game, from the numbers and from fans. Grade the players yourself and see how you compare.",
  alternates: { canonical: "/grades" },
  openGraph: { images: ["/api/card/grades"] },
  twitter: { card: "summary_large_image", images: ["/api/card/grades"] },
};

export default async function Grades() {
  const [g, { data: history }, jerseys] = await Promise.all([getLatestGrades(), db.rpc("recent_grade_games", { p_limit: 12 }), getJerseyMap()]);
  if (!g) notFound();
  const clips = await gameClips(g.game.game_id).catch(() => []);
  const { data: preview } = await db.from("v_previews").select("game_date, picks, graded").eq("game_date", g.game.game_date).maybeSingle();
  return <GradesView g={g} history={(history as never[]) ?? []} latestId={g.game.game_id} jerseys={jerseys} clips={clips} preview={preview} />;
}
