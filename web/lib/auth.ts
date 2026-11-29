/* eslint-disable @typescript-eslint/no-explicit-any */
// Sign in with X (OAuth 2.0 + PKCE). We only ask to read who you are: no posting, no DMs.
// Sessions live in our database; the cookie holds a random id and nothing else.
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
  await db.from("members").upsert({ x_user_id: u.id, handle: u.username, name: u.name, avatar_url: String(u.profile_image_url ?? "").replace("_normal.", "_400x400."), last_seen: new Date().toISOString() });
  const id = b64url(randomBytes(32));
  await db.from("sessions").insert({ id, x_user_id: u.id, expires_at: new Date(Date.now() + SESSION_DAYS * 86400000).toISOString() });
  return { id, maxAge: SESSION_DAYS * 86400 };
}

export type Member = { x_user_id: string; handle: string; name: string | null; avatar_url: string | null };
export async function getMember(): Promise<Member | null> {
  const sid = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sid || sid.length < 20) return null;
  const db = admin();
  const { data } = await db.from("sessions").select("expires_at, members(x_user_id, handle, name, avatar_url)").eq("id", sid).maybeSingle();
  if (!data || Date.parse(data.expires_at) < Date.now()) return null;
  return (data as any).members ?? null;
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
