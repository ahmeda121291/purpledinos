import { startEmailLogin } from "@/lib/auth";
import { sendEmail } from "@/lib/notify";
import { cleanName } from "@/lib/raptordle";
import { C, SITE, button, card, esc, fallback, hero, shell, whatYouGet } from "@/lib/emailLook";

export const dynamic = "force-dynamic";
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
    shell(
      hero("Raptordle", "You're one tap away.", `Sign in to get on the leaderboard as <b style="color:${C.ink}">${esc(c.name)}</b>.`) +
      card(button(link, "Sign me in") + fallback(link) + `<div style="margin-top:12px;font-size:12px;color:${C.dim};text-align:center">The link works for 30 minutes.</div>`) +
      (list ? whatYouGet() : ""),
      { preheader: "Your one-tap sign-in link for Raptordle. It works for 30 minutes.", footer: `If you didn't ask for this, ignore it.<br>Purple Dinos · Toronto, Ontario · <a href="${SITE}" style="color:${C.dim}">purpledinos.ca</a>` },
    ));
  if (!sent.ok) return Response.json({ error: "Couldn't send the email. Try again in a minute." }, { status: 502 });
  return Response.json({ ok: true });
}
