/* eslint-disable @typescript-eslint/no-explicit-any */
// Sign in with X (OAuth 2.0 + PKCE). We only ask to read who you are: no posting, no DMs.
// Sessions live in our database; the cookie holds a random id and nothing else.
import { syncConfirmed } from "./beehiiv";
import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { admin } from "./ingest";
import { setting } from "./feed";

export const SESSION_COOKIE = "pd_session";
const SESSION_DAYS = 60;
export const authConfigured = () => Boolean(process.env.X_CLIENT_ID && process.env.X_CLIENT_SECRET);
export const redirectUri = () => `${process.env.SITE_ORIGIN || "https://purpledinos.ca"}/api/auth/x/callback`;

const b64url = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export function pkce() {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge, state: b64url(randomBytes(16)) };
}

export function authorizeUrl(state: string, challenge: string) {
  const u = new URL("https://x.com/i/oauth2/authorize");
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", process.env.X_CLIENT_ID!);
  u.searchParams.set("redirect_uri", redirectUri());
  u.searchParams.set("scope", "users.read tweet.read");
  u.searchParams.set("state", state);
  u.searchParams.set("code_challenge", challenge);
  u.searchParams.set("code_challenge_method", "S256");
  return u.toString();
}

export async function exchangeCode(code: string, verifier: string) {
  const basic = Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString("base64");
  const res = await fetch("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${basic}` },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: verifier, client_id: process.env.X_CLIENT_ID! }),
  });
  const b: any = await res.json().catch(() => ({}));
  if (!res.ok || !b.access_token) throw new Error(`token ${res.status}`);
  const me = await fetch("https://api.x.com/2/users/me?user.fields=profile_image_url,name,username", { headers: { Authorization: `Bearer ${b.access_token}` } });
  const mb: any = await me.json().catch(() => ({}));
  if (!me.ok || !mb.data?.id) throw new Error(`me ${me.status}`);
  return mb.data as { id: string; username: string; name: string; profile_image_url?: string };
}

export async function createSession(u: { id: string; username: string; name: string; profile_image_url?: string }) {
  const db = admin();
  await db.from("members").upsert({ x_user_id: u.id, handle: u.username, name: u.name, avatar_url: String(u.profile_image_url ?? "").replace("_normal.", "_400x400."), last_seen: new Date().toISOString(), kind: "x" });
  return openSession(u.id);
}

async function openSession(memberId: string) {
  const db = admin();
  const id = b64url(randomBytes(32));
  await db.from("sessions").insert({ id, x_user_id: memberId, expires_at: new Date(Date.now() + SESSION_DAYS * 86400000).toISOString() });
  return { id, maxAge: SESSION_DAYS * 86400 };
}

// kind "x" = signed in with X (x_user_id is their X id); kind "email" = magic link (x_user_id is "e:<hash>").
export type Member = { x_user_id: string; handle: string; name: string | null; avatar_url: string | null; kind: "x" | "email"; display_name: string | null; tag_ok: boolean };
export async function getMember(): Promise<Member | null> {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sid || sid.length < 20) return null;
  const db = admin();
  const { data } = await db.from("sessions").select("expires_at, members(x_user_id, handle, name, avatar_url, kind, display_name, tag_ok)").eq("id", sid).maybeSingle();
  if (!data || Date.parse(data.expires_at) < Date.now()) return null;
  const m = (data as any).members;
  return m ? { ...m, kind: m.kind === "email" ? "email" : "x", tag_ok: Boolean(m.tag_ok) } : null;
}

export async function isAdmin(m: Member | null) {
  if (!m) return false;
  const list = (await setting(admin(), "admin_handles", "purpledinosto")).toLowerCase().split(/[,\s]+/).filter(Boolean);
  return list.includes(m.handle.toLowerCase());
}

export async function endSession() {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  if (sid) await admin().from("sessions").delete().eq("id", sid);
}

async function joinList(db: any, email: string, source: string) {
  const { data: have } = await db.from("subscribers").select("id, confirmed, unsubscribed").eq("email", email).maybeSingle();
  if (have?.confirmed && !have.unsubscribed) return;
  const now = new Date().toISOString();
  if (have) await db.from("subscribers").update({ confirmed: true, unsubscribed: false, confirmed_at: now, source }).eq("id", have.id);
  else await db.from("subscribers").insert({ email, source, confirmed: true, unsubscribed: false, confirmed_at: now });
  await syncConfirmed(db, email, source); // on to beehiiv for the daily (when beehiiv_sync is live)
}

// Email sign-in (no password): a one-time link, good for 30 minutes. The email is never shown publicly;
// the leaderboard uses the display name they pick.
export const emailMemberId = (email: string) => `e:${createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 24)}`;
export async function startEmailLogin(email: string, displayName: string, next: string, subscribe = false) {
  const db = admin();
  const e = email.trim().toLowerCase();
  const { count } = await db.from("email_logins").select("token", { count: "exact", head: true }).eq("email", e).gte("expires_at", new Date(Date.now() - 30 * 60000).toISOString()); // links sent in the last hour
  if ((count ?? 0) >= 3) return { error: "We just sent you a link. Check your inbox (and spam)." };
  const token = b64url(randomBytes(32));
  await db.from("email_logins").insert({ token, email: e, display_name: displayName, tag_ok: false, next, subscribe, expires_at: new Date(Date.now() + 30 * 60000).toISOString() });
  return { token };
}
export async function finishEmailLogin(token: string) {
  const db = admin();
  const { data: row } = await db.from("email_logins").select("*").eq("token", token).maybeSingle();
  // Good until it expires, not single-use: email security scanners often "click" links before the person does.
  if (!row || Date.parse(row.expires_at) < Date.now()) return null;
  if (!row.used_at) await db.from("email_logins").update({ used_at: new Date().toISOString() }).eq("token", token);
  const id = emailMemberId(row.email);
  const { data: existing } = await db.from("members").select("display_name").eq("x_user_id", id).maybeSingle();
  await db.from("members").upsert({ x_user_id: id, kind: "email", email: row.email, handle: id, display_name: existing?.display_name ?? row.display_name, last_seen: new Date().toISOString() });
  // Ticked "also email me" on the Raptordle card: clicking this link proves the address, so they're confirmed.
  if (row.subscribe) await joinList(db, row.email, "raptordle").catch(() => {});
  const s = await openSession(id);
  return { ...s, next: row.next as string };
}
