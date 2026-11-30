import { NextResponse } from "next/server";
import { admin } from "@/lib/ingest";
import { unsubscribe } from "@/lib/weekly";

export const dynamic = "force-dynamic";

// GET from the email link, POST from mail apps' one-click unsubscribe.
async function handle(req: Request, redirect: boolean) {
  const u = new URL(req.url);
  const only = (["grades", "weekly"] as const).find((x) => x === u.searchParams.get("only"));
  const ok = await unsubscribe(admin(), u.searchParams.get("t") ?? "", only);
  return redirect ? NextResponse.redirect(new URL(`/email?${ok ? (only ? `stopped=${only}` : "unsubscribed=1") : "bad=1"}`, req.url), 303) : new Response(ok ? "Unsubscribed" : "Not found", { status: ok ? 200 : 404 });
}
export const GET = (req: Request) => handle(req, true);
export const POST = (req: Request) => handle(req, false);
