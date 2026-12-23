/* eslint-disable @typescript-eslint/no-explicit-any */
// beehiiv sends the daily email. Our site still owns signup and consent: a person reaches beehiiv only
// after they confirmed on purpledinos.ca (confirm link, or a Raptordle sign-in link with the box ticked),
// so beehiiv's own double opt-in stays off and nobody gets a second confirmation.
// beehiiv owns unsubscribes; its webhook tells us (app/api/beehiiv/webhook).
//
// Switches (app_settings):
//   beehiiv_sync  off | live   push newly confirmed people to beehiiv
//   daily_mode    off | draft | live   (lib/daily.ts)
// Env (Vercel): BEEHIIV_API_KEY. BEEHIIV_PUBLICATION_ID is optional (defaults to Purple Dinos).
import { setting } from "./feed";

const API = "https://api.beehiiv.com/v2";
export const PUB = process.env.BEEHIIV_PUBLICATION_ID || "pub_e8a24c97-8644-444c-8947-dd2d35603569";

export const beehiivReady = () => Boolean(process.env.BEEHIIV_API_KEY);

export async function bh(path: string, init: { method?: string; body?: any } = {}) {
  const key = process.env.BEEHIIV_API_KEY;
  if (!key) throw new Error("no BEEHIIV_API_KEY");
  const res = await fetch(`${API}/publications/${PUB}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const b: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`beehiiv ${init.method ?? "GET"} ${path.split("?")[0]} ${res.status}: ${JSON.stringify(b).slice(0, 300)}`);
  return b;
}

/** Add one confirmed person. Their consent was collected on our site, so no beehiiv confirmation email. */
export async function addSubscriber(email: string, source: string) {
  return bh("/subscriptions", {
    method: "POST",
    body: {
      email,
      reactivate_existing: false, // someone who unsubscribed in beehiiv stays unsubscribed
      send_welcome_email: false,  // the welcome email is our automation, not beehiiv's preset
      double_opt_override: "off",
      utm_source: source || "site",
      utm_medium: "purpledinos.ca",
      referring_site: "https://www.purpledinos.ca",
    },
  });
}

/** Called right after someone is confirmed on our side. Never throws: signup must not fail on beehiiv. */
export async function syncConfirmed(db: any, email: string, source: string) {
  try {
    if (!beehiivReady() || (await setting(db, "beehiiv_sync", "off")) !== "live") return "beehiiv: sync off";
    await addSubscriber(email, source);
    return "beehiiv: added";
  } catch (e: any) {
    await db.from("notifications").insert({ kind: "beehiiv", subject: "beehiiv signup sync failed", body: String(e?.message ?? e).slice(0, 500), emailed: false }).then(() => null, () => null);
    return `beehiiv: ${String(e?.message ?? e).slice(0, 120)}`;
  }
}

/** beehiiv's view of one address: active, inactive, pending... or null if they aren't there. */
export async function subscriptionStatus(email: string): Promise<string | null> {
  try {
    const b = await bh(`/subscriptions/by_email/${encodeURIComponent(email)}`);
    return String(b?.data?.status ?? "") || null;
  } catch (e: any) {
    if (/ 404:/.test(String(e?.message))) return null;
    throw e;
  }
}

/** One post. status "draft" stays in beehiiv for review; "confirmed" sends at scheduled_at. */
export async function createPost(p: { title: string; subtitle: string; html: string; status: "draft" | "confirmed"; sendAt?: string }) {
  const b = await bh("/posts", {
    method: "POST",
    body: {
      title: p.title,
      subtitle: p.subtitle,
      body_content: p.html,
      status: p.status,
      ...(p.sendAt ? { scheduled_at: p.sendAt } : {}),
      email_subject_line: p.title,
      email_preview_text: p.subtitle,
      content_tags: ["daily"],
      // Our issue has its own headline; beehiiv's title, subtitle and byline would repeat it.
      email_settings: { display_title_in_email: false, display_subtitle_in_email: false, display_byline_in_email: false },
      web_settings: { display_thumbnail_on_web: false },
    },
  });
  return { id: String(b?.data?.id ?? ""), url: String(b?.data?.web_url ?? "") };
}
