import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import GradesView from "@/components/GradesView";
import { gameClips } from "@/lib/clips";
import { getLatestGrades } from "@/lib/cards";
import { db } from "@/lib/supabase";
import { getJerseyMap } from "@/lib/players";
import { teamName } from "@/lib/teams";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ gameId: string }> }): Promise<Metadata> {
  const { gameId } = await params;
  const g = await getLatestGrades(gameId);
  if (!g) return {};
  const t = `Raptors ${g.game.team_pts}–${g.game.opp_pts} ${g.game.is_home ? "vs" : "at"} ${teamName(g.game.opponent_abbr)} · Jurassic Park Grades`;
  const top = [...(g.rows as any[])].sort((a, b) => Number(b.game_score ?? 0) - Number(a.game_score ?? 0)).slice(0, 2)
    .map((r) => `${r.full_name} ${r.pts} pts, ${r.reb} reb, ${r.ast} ast (${r.lab})`).join("; ");
  const description = `Every Raptor graded: ${top}. Lab grades from the numbers next to the fan consensus.`;
  return { title: `${t} · Purple Dinos`, description, alternates: { canonical: `/grades/${g.game.game_id}` }, openGraph: { title: t, description }, twitter: { card: "summary_large_image", title: t, description } };
}

export default async function GradesGame({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const [g, latest, { data: history }, jerseys] = await Promise.all([getLatestGrades(gameId), getLatestGrades(), db.rpc("recent_grade_games", { p_limit: 12 }), getJerseyMap()]);
  if (!g) notFound();
  if (g.game.game_id !== gameId) permanentRedirect(`/grades/${g.game.game_id}`);
  const clips = await gameClips(g.game.game_id).catch(() => []);
  const { data: preview } = await db.from("v_previews").select("game_date, picks, graded").eq("game_date", g.game.game_date).maybeSingle();
  return <GradesView g={g} history={(history as never[]) ?? []} latestId={latest?.game.game_id ?? ""} jerseys={jerseys} clips={clips} preview={preview} />;
}
