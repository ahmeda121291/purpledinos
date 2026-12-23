/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin, tokenOk } from "@/lib/ingest";
import { buildDaily, renderPage, runDaily } from "@/lib/daily";
import { addSubscriber, beehiivReady } from "@/lib/beehiiv";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Ops tools for the daily email (all need ?token=…):
//   (nothing)   today's issue as JSON          &html=1   the issue as it reads in the email
//   &x=0        skip the read of Ahmed's posts (no X cost)
//   &draft=1    build it and save it in beehiiv as a draft (nothing is sent), for a test send
//   &backfill=1 push every confirmed, still-subscribed person to beehiiv (run once at launch)
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams;
  if (q.get("draft")) return Response.json({ log: await runDaily(db, { force: true }) });
  if (q.get("backfill")) {
    if (!beehiivReady()) return Response.json({ error: "no BEEHIIV_API_KEY" }, { status: 400 });
    const { data: subs } = await db.from("subscribers").select("email, source").eq("confirmed", true).eq("unsubscribed", false).limit(5000);
    let ok = 0; const errors: string[] = [];
    for (const s of (subs as any[]) ?? []) {
      try { await addSubscriber(s.email, s.source ?? "site"); ok++; } catch (e: any) { errors.push(String(e?.message ?? e).slice(0, 160)); }
      await new Promise((r) => setTimeout(r, 150));
    }
    return Response.json({ added: ok, of: subs?.length ?? 0, errors: errors.slice(0, 5) });
  }
  const d = await buildDaily(db, { skipAhmed: q.get("x") === "0" });
  if (q.get("html")) return new Response(renderPage(d), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  return Response.json(d);
}
