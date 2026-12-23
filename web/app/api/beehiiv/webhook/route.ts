/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin } from "@/lib/ingest";
import { subscriptionStatus, beehiivReady } from "@/lib/beehiiv";

export const dynamic = "force-dynamic";

// beehiiv -> us: someone unsubscribed (or came back) in beehiiv. We don't trust the payload: we take only
// the email from it and ask beehiiv for that address's real status, so a forged call can't change anything.
// Set up in beehiiv: Settings > Webhooks, URL https://www.purpledinos.ca/api/beehiiv/webhook,
// events subscription.deleted, subscription.paused, subscription.resumed, subscription.confirmed.
export async function POST(req: Request) {
  const body: any = await req.json().catch(() => ({}));
  const email = String(body?.data?.email ?? "").trim().toLowerCase();
  if (!email || !beehiivReady()) return Response.json({ ok: true, skipped: true });
  const status = await subscriptionStatus(email).catch(() => "error");
  if (status === "error") return Response.json({ ok: false }, { status: 500 }); // beehiiv retries
  const db = admin();
  const gone = status === null || ["inactive", "paused", "unsubscribed"].includes(String(status));
  if (gone) await db.from("subscribers").update({ unsubscribed: true }).eq("email", email);
  else if (status === "active") await db.from("subscribers").update({ unsubscribed: false }).eq("email", email).eq("confirmed", true);
  return Response.json({ ok: true, status });
}
