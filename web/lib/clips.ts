// Read helpers for the highlights lane (public view, safe for any page).
import { db } from "./supabase";
import type { Clip } from "@/components/Highlight";

const COLS = "id, text, created_at, metrics, video, players, game_id, score, handle, name, avatar_url, game_date, opponent_abbr";

export async function latestGameClips(limit = 10): Promise<{ clips: Clip[]; game: { game_id: string; game_date: string; opponent_abbr: string } | null }> {
  const { data: g } = await db.from("v_highlights").select("game_id, game_date, opponent_abbr").not("game_id", "is", null).order("game_date", { ascending: false }).limit(1).maybeSingle();
  if (!g) return { clips: [], game: null };
  const { data } = await db.from("v_highlights").select(COLS).eq("game_id", g.game_id).order("score", { ascending: false }).limit(limit);
  return { clips: (data as Clip[]) ?? [], game: g as never };
}

export async function gameClips(gameId: string): Promise<Clip[]> {
  const { data } = await db.from("v_highlights").select(COLS).eq("game_id", gameId).order("score", { ascending: false }).limit(40);
  return (data as Clip[]) ?? [];
}

export async function playerClips(name: string, limit = 8): Promise<Clip[]> {
  const { data } = await db.from("v_highlights").select(COLS).contains("players", [name]).order("created_at", { ascending: false }).limit(limit);
  return (data as Clip[]) ?? [];
}
