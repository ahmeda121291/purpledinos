/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin, tokenOk } from "@/lib/ingest";
import { runFeed, feedMode } from "@/lib/feed";
import { runHighlights } from "@/lib/highlights";
import { fastSync } from "@/lib/sync";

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
    const log = [...sync, ...(await runFeed(db, mode)), ...(await runHighlights(db, mode))];
    if (run?.id) await db.from("job_runs").update({ status: "ok", finished_at: new Date().toISOString(), detail: log.join(" | ").slice(0, 900) }).eq("id", run.id);
    return Response.json({ ok: true, log });
  } catch (e: any) {
    if (run?.id) await db.from("job_runs").update({ status: "failed", finished_at: new Date().toISOString(), detail: String(e?.message ?? e) }).eq("id", run.id);
    return Response.json({ ok: false, error: String(e?.message ?? e) }, { status: 500 });
  }
}
