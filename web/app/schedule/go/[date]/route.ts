// The link inside each calendar event: the game page once it's played, the preview before tip
// if there is one, otherwise the home page (which leads with the next game).
import { db } from "@/lib/supabase";
import { gameHref } from "@/lib/gameHref";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ date: string }> }) {
  const date = (await params).date;
  let path = "/";
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [{ data: g }, { data: pv }] = await Promise.all([
      db.from("games").select("game_id, game_date, opponent_abbr, is_home").eq("game_date", date).maybeSingle(),
      db.from("v_previews").select("game_date").eq("game_date", date).maybeSingle(),
    ]);
    if (g) path = `${gameHref(g as { game_date: string; opponent_abbr: string; is_home: boolean })}`;
    else if (pv) path = `/preview/${date}`;
  }
  const u = new URL(path, req.url);
  u.searchParams.set("utm_source", "calendar");
  u.searchParams.set("utm_medium", "ics");
  return Response.redirect(u, 307);
}
