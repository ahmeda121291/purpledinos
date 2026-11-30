/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { admin, runIngest, tokenOk } from "@/lib/ingest";
import { espnBackfill } from "@/lib/espn";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const db = admin();
  const secret = process.env.CRON_SECRET;
  const isCron = secret ? req.headers.get("authorization") === `Bearer ${secret}` : (req.headers.get("user-agent") ?? "").startsWith("vercel-cron");
  if (!isCron && !(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const { data: run } = await db.from("job_runs").insert({ job: "nightly" }).select("id").single();
  let res: any = null, nbaError: string | null = null;
  try {
    res = await runIngest(db, { budgetMs: 200000 });
  } catch (e: any) {
    nbaError = String(e?.message ?? e);
  }
  // Whatever the NBA source managed, fill any recent game still missing a box score from ESPN.
  const backup = await espnBackfill(db).catch((e: any) => [`espn failed: ${String(e?.message ?? e)}`]);
  revalidatePath("/");
  revalidatePath("/stats-lab");
  revalidatePath("/grades");
  for (const p of ["/players", "/preview", "/schedule", "/pack", "/play"]) revalidatePath(p);
  revalidatePath("/players/[slug]", "page");
  const filled = backup.some((l) => l.includes("filled"));
  const status = nbaError ? (filled ? "ok" : "failed") : "ok";
  const detail = nbaError ? `NBA source failed (${nbaError}); ${backup.join(" | ") || "nothing to backfill"}` : JSON.stringify({ ...res.counts, backup });
  if (run?.id) await db.from("job_runs").update({ status, finished_at: new Date().toISOString(), detail: detail.slice(0, 900) }).eq("id", run.id);
  return Response.json({ ok: status === "ok", nbaError, backup, ...(res ?? {}) }, { status: status === "ok" ? 200 : 500 });
}
