import { startEmailLogin } from "@/lib/auth";
import { sendEmail } from "@/lib/notify";
import { cleanName } from "@/lib/raptordle";

export const dynamic = "force-dynamic";
const SITE = "https://www.purpledinos.ca";
const safeNext = (n: unknown) => (typeof n === "string" && /^\/[a-z0-9/_\-?=&.%]*$/i.test(n) && !n.startsWith("//") ? n : "/raptordle");

// Email sign-in, step 1: send a one-time link. No password, ever.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (b?.website) return Response.json({ ok: true }); // honeypot
  const email = String(b?.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) || email.length > 120) return Response.json({ error: "That email doesn't look right." }, { status: 400 });
  const c = cleanName(String(b?.name ?? ""));
  if ("error" in c) return Response.json({ error: c.error }, { status: 400 });
  const list = b?.subscribe === true;
  const r = await startEmailLogin(email, c.name, safeNext(b?.next), list);
  if ("error" in r) return Response.json({ error: r.error }, { status: 429 });
  const link = `${SITE}/api/auth/email?t=${r.token}`;
  const sent = await sendEmail(email, "Your Raptordle sign-in link 🦖",
    `Tap to sign in and get on the Raptordle leaderboard:\n\n${link}\n\n${list ? "Signing in also starts your emails: the grades link after every game and the week every Monday. Every email has an unsubscribe link.\n\n" : ""}The link works for 30 minutes. If you didn't ask for this, ignore it.\n\nPurple Dinos · Toronto · ${SITE}`,
    `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1b1626"><h2 style="margin:0 0 12px">You're one tap away 🦖</h2><p>Sign in to get on the Raptordle leaderboard as <b>${c.name.replace(/[<>&]/g, "")}</b>.</p>${list ? "<p>Signing in also starts your emails: the grades link after every game and the week every Monday. Every email has an unsubscribe link.</p>" : ""}<p><a href="${link}" style="display:inline-block;background:#6b3fd4;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700">Sign me in</a></p><p style="font-size:13px;color:#666">Button not working? Tap or paste this link:<br><a href="${link}" style="color:#6b3fd4;word-break:break-all">${link}</a></p><p style="color:#666;font-size:13px">The link works for 30 minutes. If you didn't ask for this, ignore it.<br>Purple Dinos · Toronto · <a href="${SITE}">purpledinos.ca</a></p></div>`);
  if (!sent.ok) return Response.json({ error: "Couldn't send the email. Try again in a minute." }, { status: 502 });
  return Response.json({ ok: true });
}
