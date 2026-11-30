/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { admin, tokenOk } from "@/lib/ingest";
import { runFan } from "@/lib/fan";
import { runVibes } from "@/lib/vibes";
import { runPackPost } from "@/lib/packPost";
import { runWire } from "@/lib/wire";
import { runAsk } from "@/lib/ask";
import { refreshPods } from "@/lib/pods";
import { runWeekly, runGradesEmail } from "@/lib/weekly";
import { runGradeReplies } from "@/lib/gradeReplies";
import { runInGame } from "@/lib/ingame";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Called every 2 minutes by pg_cron: reads "diagnose me" mentions, works the queue, replies.
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const { data: run } = await db.from("job_runs").insert({ job: "fan" }).select("id").single();
  try {
    // Live game first: halftime and end-of-3rd posts are time-sensitive.
    const inGame = await runInGame(db, new URL(req.url).origin).catch((e: any) => [`in-game failed: ${String(e?.message ?? e).slice(0, 160)}`]);
    const vibes = await runVibes(db).catch((e: any) => [`vibes failed: ${String(e?.message ?? e).slice(0, 160)}`]);
    if (vibes.some((l) => l.startsWith("vibes: ") && !l.includes("skipped"))) { revalidatePath("/"); revalidatePath("/feed"); }
    const pack = await runPackPost(db).catch((e: any) => [`pack post failed: ${String(e?.message ?? e).slice(0, 160)}`]);
    const t0 = Date.now();
    const log = [...inGame, ...vibes, ...pack, ...(await runFan(db, 150000))];
    const left = 270000 - (Date.now() - t0);
    if (left > 40000) log.push(...(await runAsk(db, Math.min(60000, left - 30000)).catch((e: any) => [`ask failed: ${String(e?.message ?? e).slice(0, 120)}`])));
    log.push(...(await refreshPods(db).catch(() => [])));
    log.push(...(await runGradeReplies(db).catch((e) => [`grade replies: ${String(e?.message ?? e).slice(0, 100)}`])));
    log.push(...(await runWeekly(db).catch((e) => [`weekly: ${String(e).slice(0, 120)}`])));
    log.push(...(await runGradesEmail(db).catch((e) => [`grades email: ${String(e).slice(0, 120)}`])));
    const left2 = 270000 - (Date.now() - t0);
    if (left2 > 40000) log.push(...(await runWire(db, Math.min(60000, left2 - 30000)).catch((e: any) => [`wire failed: ${String(e?.message ?? e).slice(0, 120)}`])));
    if (log.some((l) => l.startsWith("@"))) revalidatePath("/fan");
    if (run?.id) await db.from("job_runs").update({ status: "ok", finished_at: new Date().toISOString(), detail: log.join(" | ").slice(0, 900) }).eq("id", run.id);
    return Response.json({ ok: true, log });
  } catch (e: any) {
    if (run?.id) await db.from("job_runs").update({ status: "failed", finished_at: new Date().toISOString(), detail: String(e?.message ?? e) }).eq("id", run.id);
    return Response.json({ ok: false, error: String(e?.message ?? e) }, { status: 500 });
  }
}
