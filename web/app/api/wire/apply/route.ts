import { admin } from "@/lib/ingest";
import { applyToWire } from "@/lib/wire";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const r = await applyToWire(admin(), String(body?.handle ?? ""), "web");
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
