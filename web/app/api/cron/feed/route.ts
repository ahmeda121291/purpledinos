/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin, tokenOk } from "@/lib/ingest";
import { runFeed, feedMode } from "@/lib/feed";
import { runHighlights } from "@/lib/highlights";
import { runVoices } from "@/lib/voices";
import { runOwner } from "@/lib/owner";
import { runClips } from "@/lib/nativeClips";
import { fastSync } from "@/lib/sync";
import { keepShareImagesWarm } from "@/lib/linkCard";
import { SITE } from "@/lib/slug";
import { setting, setSetting } from "@/lib/feed";
import { getSchedule } from "@/lib/schedule";
import { heroPlan } from "@/lib/heroPlan";
import { revalidatePath } from "next/cache";

// The home hero order depends on the clock (24 h after a final, 10 AM on a back-to-back, day before a game).
// The page only re-renders when someone visits, so a quiet morning could serve last night's order.
// Re-render it here the moment the planned order changes.
async function heroCheck(db: any): Promise<string> {
  const games = await getSchedule();
  if (!games.length) return "hero: no schedule";
  const p = heroPlan(games, Date.now());
  const key = `${p.moment}:${p.order.join(",")}`;
  if ((await setting(db, "hero_plan", "")) === key) return `hero: ${p.moment}`;
  await setSetting(db, "hero_plan", key);
  revalidatePath("/");
  return `hero: now ${p.moment}, home refreshed`;
}

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called every 10 minutes by Supabase pg_cron: reads new posts, rescores, maybe reposts one.
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const { data: run } = await db.from("job_runs").insert({ job: "feed" }).select("id").single();
  try {
    const mode = await feedMode();
    // Files a just-finished game within minutes (see lib/sync): scores, record, box score, pages.
    const sync = await fastSync(db).catch((e: any) => [`sync failed: ${String(e?.message).slice(0, 100)}`]);
    const hero = await heroCheck(db).catch((e: any) => `hero failed: ${String(e?.message).slice(0, 80)}`);
    const cards = await keepShareImagesWarm(SITE).catch((e: any) => `share images failed: ${e?.message ?? e}`);
    const log = [...sync, hero, cards, ...(await runFeed(db, mode)), ...(await runHighlights(db, mode)), ...(await runVoices(db, mode)), ...(await runOwner(db)), ...(await runClips(db).catch((e: any) => [`clips: ${e?.message ?? e}`]))];
    if (run?.id) await db.from("job_runs").update({ status: "ok", finished_at: new Date().toISOString(), detail: log.join(" | ").slice(0, 900) }).eq("id", run.id);
    return Response.json({ ok: true, log });
  } catch (e: any) {
    if (run?.id) await db.from("job_runs").update({ status: "failed", finished_at: new Date().toISOString(), detail: String(e?.message ?? e) }).eq("id", run.id);
    return Response.json({ ok: false, error: String(e?.message ?? e) }, { status: 500 });
  }
}
