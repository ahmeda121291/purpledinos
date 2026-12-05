/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin, tokenOk } from "@/lib/ingest";
import { runPoster } from "@/lib/poster";
import { runSocial } from "@/lib/meta/run";
import { runVideos } from "@/lib/video/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Called every 15 minutes by Supabase pg_cron. Decides what (if anything) to post right now.
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const { data: run } = await db.from("job_runs").insert({ job: "poster" }).select("id").single();
  try {
    // Reels: queue the next renders and pick up finished ones first, so this run can post them.
    const vids = await runVideos(db).catch((e: any) => [`video crashed: ${e?.message ?? e}`]);
    const res = await runPoster(db, "https://www.purpledinos.ca");
    res.log.push(...vids.filter((l) => l !== "video: off"));
    // Instagram + Facebook (off unless app_settings.meta_mode says otherwise). Never breaks the X run.
    const social = await runSocial(db, "https://www.purpledinos.ca").catch((e: any) => ({ mode: "error", log: [`meta crashed: ${e?.message ?? e}`] }));
    res.log.push(...social.log.filter((l) => l !== "meta: off"));
    if (run?.id) await db.from("job_runs").update({ status: "ok", finished_at: new Date().toISOString(), detail: res.log.join(" | ").slice(0, 900) }).eq("id", run.id);
    return Response.json({ ok: true, ...res });
  } catch (e: any) {
    if (run?.id) await db.from("job_runs").update({ status: "failed", finished_at: new Date().toISOString(), detail: `${String(e?.message ?? e)} | ${String(e?.stack ?? "").slice(0, 700)}` }).eq("id", run.id);
    return Response.json({ ok: false, error: String(e?.message ?? e), at: String(e?.stack ?? "").split("\n").slice(1, 4).join(" | ") }, { status: 500 });
  }
}
