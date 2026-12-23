/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { admin, tokenOk } from "@/lib/ingest";
import { runVibes } from "@/lib/vibes";
import { refreshPods } from "@/lib/pods";
import { runWeekly, runGradesEmail } from "@/lib/weekly";
import { runGradeReplies } from "@/lib/gradeReplies";
import { runInGame } from "@/lib/ingame";
import { runDaily } from "@/lib/daily";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Called every 2 minutes by pg_cron: in-game posts, the vibe check, pods, grade replies, emails
// (the 9 AM daily goes out through beehiiv: lib/daily.ts, switch app_settings.daily_mode).
// Dec 10 2026: Fan Diagnosis, Ask the Lab, the Wire and the 6ix Pack were cut from the site, so their
// X jobs (the "diagnose me" / ask / wire mention replies, the fan mood post, the pack post) no longer run here.
// Their code and tables are kept in lib/fan.ts, lib/ask.ts, lib/wire.ts.
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const { data: run } = await db.from("job_runs").insert({ job: "fan" }).select("id").single();
  try {
    // Live game first: halftime and end-of-3rd posts are time-sensitive.
    const inGame = await runInGame(db, new URL(req.url).origin).catch((e: any) => [`in-game failed: ${String(e?.message ?? e).slice(0, 160)}`]);
    const vibes = await runVibes(db).catch((e: any) => [`vibes failed: ${String(e?.message ?? e).slice(0, 160)}`]);
    if (vibes.some((l) => l.startsWith("vibes: ") && !l.includes("skipped"))) { revalidatePath("/"); revalidatePath("/feed"); }
    const log = [...inGame, ...vibes];
    log.push(...(await refreshPods(db).catch(() => [])));
    log.push(...(await runGradeReplies(db).catch((e) => [`grade replies: ${String(e?.message ?? e).slice(0, 100)}`])));
    log.push(...(await runDaily(db).catch((e) => [`daily: ${String(e?.message ?? e).slice(0, 160)}`])));
    log.push(...(await runWeekly(db).catch((e) => [`weekly: ${String(e).slice(0, 120)}`])));
    log.push(...(await runGradesEmail(db).catch((e) => [`grades email: ${String(e).slice(0, 120)}`])));
    if (run?.id) await db.from("job_runs").update({ status: "ok", finished_at: new Date().toISOString(), detail: log.join(" | ").slice(0, 900) }).eq("id", run.id);
    return Response.json({ ok: true, log });
  } catch (e: any) {
    if (run?.id) await db.from("job_runs").update({ status: "failed", finished_at: new Date().toISOString(), detail: String(e?.message ?? e) }).eq("id", run.id);
    return Response.json({ ok: false, error: String(e?.message ?? e) }, { status: 500 });
  }
}
