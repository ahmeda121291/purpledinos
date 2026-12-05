/* eslint-disable @typescript-eslint/no-explicit-any */
import crypto from "node:crypto";

// Minimal X API client using OAuth 1.0a user context (posts as @PurpleDinosTO).
const API = "https://api.x.com";

function creds() {
  const c = {
    key: process.env.X_API_KEY,
    secret: process.env.X_API_SECRET,
    token: process.env.X_ACCESS_TOKEN,
    tokenSecret: process.env.X_ACCESS_TOKEN_SECRET,
  };
  const missing = Object.entries(c).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`Missing X credentials: ${missing.join(", ")}`);
  return c as Record<keyof typeof c, string>;
}

const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (ch) => "%" + ch.charCodeAt(0).toString(16).toUpperCase());

function oauthHeader(method: string, url: string, query: Record<string, string> = {}) {
  const c = creds();
  const oauth: Record<string, string> = {
    oauth_consumer_key: c.key,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: c.token,
    oauth_version: "1.0",
  };
  const params = { ...query, ...oauth };
  const paramStr = Object.keys(params).sort().map((k) => `${enc(k)}=${enc(params[k])}`).join("&");
  const base = [method.toUpperCase(), enc(url), enc(paramStr)].join("&");
  const signingKey = `${enc(c.secret)}&${enc(c.tokenSecret)}`;
  oauth.oauth_signature = crypto.createHmac("sha1", signingKey).update(base).digest("base64");
  return "OAuth " + Object.keys(oauth).sort().map((k) => `${enc(k)}="${enc(oauth[k])}"`).join(", ");
}

export async function xMe() {
  const url = `${API}/2/users/me`;
  const res = await fetch(url, { headers: { Authorization: oauthHeader("GET", url) } });
  const body: any = await res.json().catch(() => ({}));
  return { status: res.status, accessLevel: res.headers.get("x-access-level"), body };
}

// Uploads a PNG and returns its media id. Tries the v2 endpoint, then the v1.1 one.
export async function xUploadImage(png: ArrayBuffer): Promise<string> {
  const attempts = [
    { url: `${API}/2/media/upload`, extra: { media_category: "tweet_image" }, pick: (b: any) => b?.data?.id },
    { url: "https://upload.twitter.com/1.1/media/upload.json", extra: {}, pick: (b: any) => b?.media_id_string },
  ];
  let lastErr = "";
  for (const a of attempts) {
    const form = new FormData();
    form.append("media", new Blob([png], { type: "image/png" }), "card.png");
    for (const [k, v] of Object.entries(a.extra)) form.append(k, v as string);
    const res = await fetch(a.url, { method: "POST", headers: { Authorization: oauthHeader("POST", a.url) }, body: form });
    const body: any = await res.json().catch(() => ({}));
    const id = a.pick(body);
    if (res.ok && id) return String(id);
    lastErr = `${a.url} ${res.status} ${JSON.stringify(body).slice(0, 200)}`;
  }
  throw new Error(`Media upload failed: ${lastErr}`);
}

// Video (MP4) by chunked upload, for the Reels. Waits for X to finish processing (up to ~60 s).
export async function xUploadVideo(mp4: ArrayBuffer): Promise<string> {
  const json = async (res: Response, what: string) => {
    const b: any = await res.json().catch(() => ({}));
    if (!res.ok || (b?.errors?.length && !b?.data)) throw new Error(`Video ${what} ${res.status}: ${JSON.stringify(b).slice(0, 200)}`);
    return b;
  };
  const initUrl = `${API}/2/media/upload/initialize`;
  const init = await json(await fetch(initUrl, {
    method: "POST", headers: { Authorization: oauthHeader("POST", initUrl), "Content-Type": "application/json" },
    body: JSON.stringify({ media_type: "video/mp4", total_bytes: mp4.byteLength, media_category: "tweet_video" }),
  }), "init");
  const id = String(init?.data?.id ?? "");
  if (!id) throw new Error("Video init: no media id");
  const CHUNK = 4 * 1024 * 1024;
  for (let i = 0, seg = 0; i < mp4.byteLength; i += CHUNK, seg++) {
    const url = `${API}/2/media/upload/${id}/append`;
    const form = new FormData();
    form.append("segment_index", String(seg));
    form.append("media", new Blob([mp4.slice(i, i + CHUNK)], { type: "application/octet-stream" }), "chunk");
    const res = await fetch(url, { method: "POST", headers: { Authorization: oauthHeader("POST", url) }, body: form });
    if (!res.ok) throw new Error(`Video append ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  }
  const finUrl = `${API}/2/media/upload/${id}/finalize`;
  let info = (await json(await fetch(finUrl, { method: "POST", headers: { Authorization: oauthHeader("POST", finUrl) } }), "finalize"))?.data?.processing_info;
  for (let i = 0; info && info.state !== "succeeded" && i < 12; i++) {
    if (info.state === "failed") throw new Error(`Video processing failed: ${JSON.stringify(info.error ?? {}).slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, Math.min(10, Number(info.check_after_secs) || 3) * 1000));
    const stUrl = `${API}/2/media/upload`, q = { command: "STATUS", media_id: id };
    info = (await json(await fetch(`${stUrl}?${new URLSearchParams(q)}`, { headers: { Authorization: oauthHeader("GET", stUrl, q) }, cache: "no-store" }), "status"))?.data?.processing_info;
  }
  if (info && info.state !== "succeeded") throw new Error("Video still processing after 60s");
  return id;
}

export async function xPost(text: string, mediaIds?: string[], replyTo?: string, poll?: { options: string[]; minutes: number }, quoteId?: string) {
  const url = `${API}/2/tweets`;
  const payload: any = { text };
  if (mediaIds?.length) payload.media = { media_ids: mediaIds };
  if (replyTo) payload.reply = { in_reply_to_tweet_id: replyTo };
  if (poll) payload.poll = { options: poll.options, duration_minutes: poll.minutes };
  if (quoteId) payload.quote_tweet_id = quoteId;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: oauthHeader("POST", url), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`X post failed ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body?.data as { id: string; text: string };
}

export async function xDelete(id: string) {
  const url = `${API}/2/tweets/${id}`;
  const res = await fetch(url, { method: "DELETE", headers: { Authorization: oauthHeader("DELETE", url) } });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`X delete failed ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
  return Boolean(body?.data?.deleted);
}

// Signed GET (OAuth 1.0a user context). Query params are part of the signature.
export async function xGet(path: string, query: Record<string, string> = {}) {
  const url = `${API}${path}`;
  const qs = new URLSearchParams(query).toString();
  const res = await fetch(qs ? `${url}?${qs}` : url, { headers: { Authorization: oauthHeader("GET", url, query) }, cache: "no-store" });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`X GET ${path} ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

export async function xRepost(myId: string, tweetId: string) {
  const url = `${API}/2/users/${myId}/retweets`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: oauthHeader("POST", url), "Content-Type": "application/json" },
    body: JSON.stringify({ tweet_id: tweetId }),
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`X repost failed ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body?.data as { retweeted: boolean };
}
