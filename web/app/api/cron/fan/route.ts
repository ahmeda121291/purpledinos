/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { admin, tokenOk } from "@/lib/ingest";
import { runFan } from "@/lib/fan";
import { runVibes } from "@/lib/vibes";
import { runPackPost } from "@/lib/packPost";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Called every 2 minutes by pg_cron: reads "diagnose me" mentions, works the queue, replies.
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const { data: run } = await db.from("job_runs").insert({ job: "fan" }).select("id").single();
  try {
    const vibes = await runVibes(db).catch((e: any) => [`vibes failed: ${String(e?.message ?? e).slice(0, 160)}`]);
    if (vibes.some((l) => l.startsWith("vibes: ") && !l.includes("skipped"))) { revalidatePath("/"); revalidatePath("/feed"); }
    const pack = await runPackPost(db).catch((e: any) => [`pack post failed: ${String(e?.message ?? e).slice(0, 160)}`]);
    const log = [...vibes, ...pack, ...(await runFan(db))];
    if (log.some((l) => l.startsWith("@"))) revalidatePath("/fan");
    if (run?.id) await db.from("job_runs").update({ status: "ok", finished_at: new Date().toISOString(), detail: log.join(" | ").slice(0, 900) }).eq("id", run.id);
    return Response.json({ ok: true, log });
  } catch (e: any) {
    if (run?.id) await db.from("job_runs").update({ status: "failed", finished_at: new Date().toISOString(), detail: String(e?.message ?? e) }).eq("id", run.id);
    return Response.json({ ok: false, error: String(e?.message ?? e) }, { status: 500 });
  }
}
