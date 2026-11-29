import { revalidatePath } from "next/cache";
import { admin } from "@/lib/ingest";
import { submitPod } from "@/lib/pods";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const r = await submitPod(admin(), String(b?.url ?? ""));
  if (r.ok && r.status === "listed") revalidatePath("/pods");
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
