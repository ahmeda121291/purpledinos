/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { admin, tokenOk } from "@/lib/ingest";
import { adminDiagnose, forget, classify } from "@/lib/fan";
import { runVibes } from "@/lib/vibes";
import { xGet } from "@/lib/x";
import { discoverHandles } from "@/lib/company";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// ?seed=a,b,c   diagnose these accounts now (seeds: promoted one a day once fan_seed_drip is on)
// ?run=handle   re-run one account          ?hide=handle   remove a diagnosis and its posts
// ?classify=text  test the mention parser
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams;
  const out: string[] = [];
  if (q.get("vibes")) { const v = await runVibes(db, { force: true }); revalidatePath("/"); revalidatePath("/feed"); return Response.json({ ok: true, out: v }); }
  if (q.get("handles") === "discover") return Response.json({ ok: true, ...(await discoverHandles(db)) });
  // ?lookup=Full Name:handle|Full Name:handle  checks candidates against X (unconfirmed until ?confirm=)
  if (q.get("lookup")) {
    const pairs = q.get("lookup")!.split("|").map((x) => x.split(":")).filter((x) => x.length === 2);
    const r: any = await xGet("/2/users/by", { usernames: pairs.map((p) => p[1]).join(","), "user.fields": "name,verified,verified_type,public_metrics,description,created_at" });
    await db.from("x_usage").insert({ kind: "company_handles", units: pairs.length, cost: pairs.length * 0.01 });
    const users = (r.data as any[]) ?? [];
    const out = [];
    for (const [name, handle] of pairs) {
      const u = users.find((x) => x.username.toLowerCase() === handle.toLowerCase());
      if (u) await db.from("player_handles").upsert({ full_name: name, handle: u.username, x_user_id: u.id, followers: u.public_metrics?.followers_count ?? null, verified: Boolean(u.verified || u.verified_type), source: "web+x_lookup", confirmed: false, updated_at: new Date().toISOString() });
      out.push(u ? { name, handle: u.username, x_name: u.name, verified: u.verified_type ?? u.verified, followers: u.public_metrics?.followers_count, bio: String(u.description ?? "").slice(0, 120) } : { name, handle, missing: true });
    }
    return Response.json({ ok: true, out, errors: r.errors ?? null });
  }
  if (q.get("confirm")) {
    const names = q.get("confirm")!.split("|").map((x) => x.trim()).filter(Boolean);
    const { data } = await db.from("player_handles").update({ confirmed: true }).in("full_name", names).select("full_name, handle");
    return Response.json({ ok: true, confirmed: data });
  }
  if (q.get("classify")) return Response.json({ kind: classify(q.get("classify")!) });
  const t0 = Date.now();
  for (const h of (q.get("seed") ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
    if (Date.now() - t0 > 230000) { out.push(`stopped before @${h}: time`); break; }
    out.push(await adminDiagnose(db, h, "seed"));
  }
  if (q.get("run")) out.push(await adminDiagnose(db, q.get("run")!, "admin"));
  if (q.get("hide")) { await forget(db, q.get("hide")!.replace(/^@/, "").toLowerCase()); out.push(`hid @${q.get("hide")}`); }
  revalidatePath("/fan");
  return Response.json({ ok: true, out });
}
