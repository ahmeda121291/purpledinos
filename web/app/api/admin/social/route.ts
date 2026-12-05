/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin, tokenOk } from "@/lib/ingest";
import { metaReady, metaHealth } from "@/lib/meta/graph";
import { runSocial, launchCands } from "@/lib/meta/run";
import * as B from "@/lib/meta/build";
import { buildTake } from "@/lib/meta/take";
import { etToday } from "@/lib/raptordle";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Ops for Instagram + Facebook (needs ?token=):
//   ?check=1  is the Meta token set, and does it reach the Page and the Instagram account? (posts nothing)
//   ?build=1  builds every post type from today's data and returns captions, including the take of the day (calls Claude once; saves and posts nothing)
//   ?run=1    runs the poster once, exactly like the cron (respects meta_mode)
//   ?launch=1 builds every launch-burst post now and saves each one as a preview, in posting order, so
//             the whole burst can be checked at /cards/social (sends nothing; once live, the poster
//             sends these saved previews in that order, under the launch caps)
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams;
  if (q.get("check")) return Response.json({ ready: metaReady(), ...(metaReady() ? await metaHealth() : {}) });
  if (q.get("launch")) {
    const out: string[] = [];
    for (const p of ["ig", "igs", "fb"] as const) {
      for (const c of launchCands(db, p, etToday())) {
        const { data: had } = await db.from("social_posts").select("id").eq("dedupe_key", c.key).maybeSingle();
        if (had) { out.push(`${c.key}: already saved`); continue; }
        const b = await c.build().catch((e: any) => { out.push(`${c.key}: ${e?.message}`); return null; });
        if (!b) { out.push(`${c.key}: nothing to post`); continue; }
        const { error } = await db.from("social_posts").insert({ platform: p, kind: c.kind, dedupe_key: c.key, caption: b.caption, link: b.link ?? null, payload: b.payload, slides: b.slides, status: "preview" });
        out.push(`${c.key}: ${error ? error.message : "saved as preview"}`);
      }
    }
    return Response.json({ launch: out });
  }
  if (q.get("run")) return Response.json(await runSocial(db, "https://www.purpledinos.ca"));
  const safe = async (f: () => Promise<any>) => { try { return await f(); } catch (e: any) { return { error: String(e?.message ?? e) }; } };
  const pg = await safe(() => B.postgameData());
  return Response.json({
    ig_postgame: pg && !pg.error ? B.igPostgame(pg).caption : pg,
    fb_recap: pg && !pg.error ? B.fbRecap(pg).caption : pg,
    ig_raptordle: await safe(async () => { const d = await B.raptordleData(db); return d ? B.igRaptordle(d).caption : null; }),
    ig_milestone: await safe(async () => { const d = await B.milestoneData(); return d ? B.igMilestone(d).caption : null; }),
    ig_statweek: await safe(async () => { const d = await B.statWeekData(); return d ? B.igStatWeek(d).caption : null; }),
    fb_gameday: await safe(async () => { const d = await B.gamedayData(); return d ? B.fbGameday(d).caption : null; }),
    fb_schedule: await safe(async () => { const d = await B.scheduleData(); return d ? B.fbSchedule(d).caption : null; }),
    fb_raptordle: await safe(async () => { const d = await B.fbRaptordleData(db); return d ? B.fbRaptordle(d).caption : null; }),
    take: await safe(() => buildTake(db, etToday())),
  });
}
