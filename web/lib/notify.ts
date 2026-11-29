/* eslint-disable @typescript-eslint/no-explicit-any */
// Emails to the team inbox (support@purpledinos.ca) and to subscribers, through Resend.
// Until purpledinos.ca is verified in Resend and RESEND_API_KEY is set, sends are skipped
// quietly and recorded in the notifications table, so nothing is lost.
import { admin } from "./ingest";

export const SUPPORT = "support@purpledinos.ca";
const FROM = process.env.RESEND_FROM || "Purple Dinos <lab@purpledinos.ca>";

export async function sendEmail(to: string | string[], subject: string, text: string, html?: string, extra: Record<string, any> = {}) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, skipped: "no RESEND_API_KEY" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to, subject, text, ...(html ? { html } : {}), ...extra }),
  });
  const b: any = await res.json().catch(() => ({}));
  return res.ok ? { ok: true, id: b.id } : { ok: false, error: `${res.status} ${JSON.stringify(b).slice(0, 200)}` };
}

// Something for the team to look at. Always recorded; emailed when email is set up.
export async function notify(subject: string, body: string, kind = "general") {
  const r = await sendEmail(SUPPORT, subject, body).catch((e) => ({ ok: false, error: String(e) }));
  await admin().from("notifications").insert({ kind, subject, body, emailed: Boolean((r as any).ok), error: (r as any).error ?? (r as any).skipped ?? null });
  return r;
}
