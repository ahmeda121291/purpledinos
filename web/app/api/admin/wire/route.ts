import { revalidatePath } from "next/cache";
import { admin, tokenOk } from "@/lib/ingest";
import { decideFeature, runWire } from "@/lib/wire";
import { getMember, isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// POST {id, approve}: Featured decisions, from a signed-in team member on /wire/review.
export async function POST(req: Request) {
  if (!(await isAdmin(await getMember()))) return new Response("Unauthorized", { status: 401 });
  const b = await req.json().catch(() => ({}));
  const h = await decideFeature(admin(), Number(b.id), Boolean(b.approve));
  revalidatePath("/wire"); revalidatePath("/feed");
  return Response.json({ ok: Boolean(h), handle: h });
}

// GET ?token=&run=1 : review the queue now (ops).   ?token=&decide=<id>&approve=1 : decide from ops.
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams;
  if (q.get("decide")) {
    const h = await decideFeature(db, Number(q.get("decide")), q.get("approve") === "1");
    revalidatePath("/wire"); revalidatePath("/feed");
    return Response.json({ ok: Boolean(h), handle: h });
  }
  const out = await runWire(db, 100000);
  revalidatePath("/wire");
  return Response.json({ ok: true, out });
}
