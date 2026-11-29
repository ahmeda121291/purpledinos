/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { admin, tokenOk } from "@/lib/ingest";
import { adminDiagnose, forget, classify } from "@/lib/fan";
import { runVibes } from "@/lib/vibes";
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
