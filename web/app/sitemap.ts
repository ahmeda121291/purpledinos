/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MetadataRoute } from "next";
import { getAllPlayers } from "@/lib/players";
import { db } from "@/lib/supabase";
import { gameHref } from "@/lib/gameHref";

export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://www.purpledinos.ca";
  const [players, { data: previews }, { data: games }] = await Promise.all([
    getAllPlayers(),
    db.from("v_previews").select("game_date, updated_at").order("game_date", { ascending: false }).limit(200),
    db.from("games").select("game_id, game_date, opponent_abbr, is_home, updated_at").gte("game_date", "2025-10-01").order("game_date", { ascending: false }).limit(200),
  ]);
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/stats-lab`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/grades`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/raptordle`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/players`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/preview`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/feed`, changeFrequency: "hourly", priority: 0.7 },
    { url: `${base}/fan`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/pack`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/schedule`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/play`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/ask`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/wire`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/pods`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/email`, changeFrequency: "monthly", priority: 0.5 },
    ...((previews as any[]) ?? []).map((p) => ({ url: `${base}/preview/${p.game_date}`, lastModified: p.updated_at, changeFrequency: "daily" as const, priority: 0.7 })),
    ...((games as any[]) ?? []).map((g) => ({ url: `${base}${gameHref(g)}`, lastModified: g.updated_at ?? g.game_date, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...players.filter((p) => p.gp > 0).map((p) => ({ url: `${base}/players/${p.slug}`, changeFrequency: (p.is_active ? "daily" : "monthly") as "daily" | "monthly", priority: p.is_active ? 0.8 : 0.5 })),
  ];
}
