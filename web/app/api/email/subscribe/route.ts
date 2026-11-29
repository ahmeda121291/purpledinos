import { admin } from "@/lib/ingest";
import { subscribe } from "@/lib/weekly";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (b?.website) return Response.json({ ok: true }); // honeypot
  const r = await subscribe(admin(), String(b?.email ?? ""), String(b?.source ?? "site").slice(0, 20));
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
