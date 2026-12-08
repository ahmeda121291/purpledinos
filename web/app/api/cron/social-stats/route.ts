import { admin, tokenOk } from "@/lib/ingest";
import { runSocialStats } from "@/lib/socialStats";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Daily social snapshot for the stats hub (Vercel cron, 10:30 UTC). Read only, posts nothing.
// Manual run: /api/cron/social-stats?token=…
export async function GET(req: Request) {
  const db = admin();
  const secret = process.env.CRON_SECRET;
  const isCron = secret ? req.headers.get("authorization") === `Bearer ${secret}` : (req.headers.get("user-agent") ?? "").startsWith("vercel-cron");
  if (!isCron && !(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const { data: run } = await db.from("job_runs").insert({ job: "social_stats" }).select("id").single();
  const out = await runSocialStats(db);
  const failed = Object.values(out).filter((v: any) => v?.error).length;
  const status = failed === Object.keys(out).length ? "failed" : "ok";
  if (run?.id) await db.from("job_runs").update({ status, finished_at: new Date().toISOString(), detail: JSON.stringify(out).slice(0, 900) }).eq("id", run.id);
  return Response.json({ ok: status === "ok", ...out }, { status: status === "ok" ? 200 : 500 });
}
