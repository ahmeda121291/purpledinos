import { NextResponse } from "next/server";
import { admin } from "@/lib/ingest";
import { confirm } from "@/lib/weekly";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ok = await confirm(admin(), new URL(req.url).searchParams.get("t") ?? "");
  return NextResponse.redirect(new URL(`/email?${ok ? "confirmed=1" : "bad=1"}`, req.url), 303);
}
