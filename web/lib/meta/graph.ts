/* eslint-disable @typescript-eslint/no-explicit-any */
// Meta Graph API: post to the Purple Dinos Instagram account and Facebook Page.
// Needs three Vercel env vars, set by Ahmed (never in code or chat):
//   META_ACCESS_TOKEN  a never-expiring system-user token with instagram_basic, instagram_content_publish,
//                      pages_show_list, pages_read_engagement, pages_manage_posts
//   META_PAGE_ID       the Purple Dinos Facebook Page id
//   META_IG_USER_ID    the Instagram professional account id linked to that Page
// Optional: META_GRAPH_VERSION (default v25.0).
const V = () => process.env.META_GRAPH_VERSION || "v25.0";
const BASE = () => `https://graph.facebook.com/${V()}`;

export const metaReady = () => Boolean(process.env.META_ACCESS_TOKEN && process.env.META_PAGE_ID && process.env.META_IG_USER_ID);

/** Instagram refuses trial reels until the account has enough followers. */
export const TRIAL_REEL_SUB = 2207081;

export class MetaError extends Error {
  code?: number; sub?: number; auth: boolean;
  constructor(msg: string, code?: number, sub?: number) {
    super(msg); this.code = code; this.sub = sub;
    // 190 = token expired/revoked, 10 / 200-299 = permission missing
    // 2207081 (trial reels need more followers) comes back as code 10 but is not a permission problem.
    this.auth = sub !== TRIAL_REEL_SUB && (code === 190 || code === 102 || code === 10 || (code != null && code >= 200 && code < 300));
  }
}

async function call(method: "GET" | "POST", path: string, params: Record<string, string>, token: string) {
  const body = new URLSearchParams({ ...params, access_token: token });
  const url = method === "GET" ? `${BASE()}/${path}?${body}` : `${BASE()}/${path}`;
  const res = await fetch(url, { method, ...(method === "POST" ? { body, headers: { "Content-Type": "application/x-www-form-urlencoded" } } : {}), cache: "no-store", signal: AbortSignal.timeout(30000) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || j?.error) {
    const e = j?.error ?? {};
    // Never echo the token back into logs.
    throw new MetaError(`${e.type ?? "HTTP"} ${e.code ?? res.status}${e.error_subcode ? `/${e.error_subcode}` : ""}: ${String(e.error_user_msg ?? e.message ?? res.statusText).slice(0, 300)}`, e.code, e.error_subcode);
  }
  return j;
}

// A system-user token can post to the Page directly once the Page is assigned to it, but the
// Page's own token is the documented route, so swap for it (cached per cold start).
let pageToken: string | null = null;
async function pageAccess() {
  if (pageToken) return pageToken;
  const t = process.env.META_ACCESS_TOKEN!;
  try {
    const j = await call("GET", process.env.META_PAGE_ID!, { fields: "access_token" }, t);
    pageToken = j.access_token || t;
  } catch { pageToken = t; }
  return pageToken!;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Wait for an Instagram container to finish fetching and processing the image. */
async function ready(id: string, token: string) {
  for (let i = 0; i < 12; i++) {
    const j = await call("GET", id, { fields: "status_code,status" }, token);
    if (j.status_code === "FINISHED") return;
    if (j.status_code === "ERROR" || j.status_code === "EXPIRED") throw new MetaError(`container ${j.status_code}: ${j.status ?? ""}`);
    await sleep(2500);
  }
  throw new MetaError("container not ready after 30s");
}

// Instagram poll (caption add-on, Sept 2026): 2-4 options of 1-25 characters, on feed posts, carousels
// and Reels (not Stories). The caption is the question. Same shape as the Threads API's poll_attachment.
export const pollParam = (poll?: string[] | null): Record<string, string> => {
  const opts = (poll ?? []).map((o) => String(o).trim().slice(0, 25)).filter(Boolean).slice(0, 4);
  if (opts.length < 2) return {};
  return { poll_attachment: JSON.stringify(Object.fromEntries(opts.map((o, i) => [`option_${"abcd"[i]}`, o]))) };
};
/** "We restrict certain activity to protect our community": Instagram's integrity block on one action. */
export const RESTRICTED_SUB = 2207051;
// If Instagram rejects the poll itself (a parameter error), post without it rather than lose the post.
// Since Dec 18 2026 Instagram has answered every poll post with the 2207051 restriction while the same
// account's posts without a poll go through, so that answer also means: try once more without the poll.
const pollRejected = (e: any) => e instanceof MetaError && (e.code === 100 || e.sub === RESTRICTED_SUB || /poll/i.test(e.message));

/** One image, or a carousel when given 2-10 image URLs (all public JPEGs, same aspect ratio). Optional poll. */
export async function igPublish(images: string[], caption: string, poll?: string[] | null) {
  const token = process.env.META_ACCESS_TOKEN!, ig = process.env.META_IG_USER_ID!;
  let pollDropped: string | null = null;
  const withPoll = async (p: Record<string, string>) => {
    const extra = pollParam(poll);
    if (!Object.keys(extra).length) return (await call("POST", `${ig}/media`, p, token)).id;
    try { return (await call("POST", `${ig}/media`, { ...p, ...extra }, token)).id; }
    catch (e) {
      if (!pollRejected(e)) throw e;
      pollDropped = (e as Error).message;
      console.warn(`instagram poll rejected, posting without it: ${pollDropped}`);
      return (await call("POST", `${ig}/media`, p, token)).id;
    }
  };
  let creation: string;
  if (images.length === 1) {
    creation = await withPoll({ image_url: images[0], caption });
  } else {
    const kids: string[] = [];
    for (const url of images.slice(0, 10)) kids.push((await call("POST", `${ig}/media`, { image_url: url, is_carousel_item: "true" }, token)).id);
    for (const k of kids) await ready(k, token);
    creation = await withPoll({ media_type: "CAROUSEL", children: kids.join(","), caption });
  }
  await ready(creation, token);
  const pub = await call("POST", `${ig}/media_publish`, { creation_id: creation }, token);
  const info = await call("GET", pub.id, { fields: "permalink" }, token).catch(() => ({}));
  return { id: String(pub.id), permalink: (info as any).permalink ?? null, pollDropped };
}

/** An Instagram Story (one 1080x1920 JPEG). The API can't add link stickers, so stories point to the link in bio. */
export async function igStoryPublish(image: string) {
  const token = process.env.META_ACCESS_TOKEN!, ig = process.env.META_IG_USER_ID!;
  const creation = (await call("POST", `${ig}/media`, { image_url: image, media_type: "STORIES" }, token)).id;
  await ready(creation, token);
  const pub = await call("POST", `${ig}/media_publish`, { creation_id: creation }, token);
  return { id: String(pub.id), permalink: null as string | null };
}

/** A photo post on the Page. Links in the message are clickable on Facebook. */
export async function fbPublish(image: string, message: string) {
  const token = await pageAccess(), page = process.env.META_PAGE_ID!;
  const j = await call("POST", `${page}/photos`, { url: image, message, published: "true" }, token);
  const id = String(j.post_id ?? j.id);
  return { id, permalink: `https://www.facebook.com/${id}` };
}

/** Cheap health check for the admin route: who the token is, and Instagram's 24h publishing usage. */
export async function metaHealth() {
  const token = process.env.META_ACCESS_TOKEN!;
  const [page, ig, quota] = await Promise.all([
    call("GET", process.env.META_PAGE_ID!, { fields: "name" }, await pageAccess()).catch((e) => ({ error: e.message })),
    call("GET", process.env.META_IG_USER_ID!, { fields: "username" }, token).catch((e) => ({ error: e.message })),
    call("GET", `${process.env.META_IG_USER_ID}/content_publishing_limit`, { fields: "config,quota_usage" }, token).catch((e) => ({ error: e.message })),
  ]);
  return { page, ig, quota };
}

/* ---------- Reels (video) ---------- */
// Instagram processes a Reel for anywhere from 20 seconds to a few minutes, so publishing is two
// steps: igReelStart() makes the container (saved with the post), igReelFinish() publishes it once
// Instagram says it's FINISHED (the next poster run if it isn't yet).
export async function igReelStart(videoUrl: string, caption: string, trial: boolean) {
  const token = process.env.META_ACCESS_TOKEN!, ig = process.env.META_IG_USER_ID!;
  const p: Record<string, string> = { media_type: "REELS", video_url: videoUrl, caption, share_to_feed: "true", thumb_offset: "1500" };
  // Trial Reels go to non-followers first; Instagram shares them with followers if they do well.
  // They need a minimum follower count, so if Instagram refuses, the Reel goes out as a normal one.
  if (trial) {
    try {
      return String((await call("POST", `${ig}/media`, { ...p, trial_params: JSON.stringify({ graduation_strategy: "SS_PERFORMANCE" }) }, token)).id);
    } catch (e) {
      if (!(e instanceof MetaError && e.sub === TRIAL_REEL_SUB)) throw e;
    }
  }
  return String((await call("POST", `${ig}/media`, p, token)).id);
}

/** null = still processing; throws on ERROR / EXPIRED. Waits up to ~40 s in this run. */
export async function igReelFinish(container: string) {
  const token = process.env.META_ACCESS_TOKEN!, ig = process.env.META_IG_USER_ID!;
  for (let i = 0; i < 5; i++) {
    const j = await call("GET", container, { fields: "status_code,status" }, token);
    if (j.status_code === "FINISHED") {
      const pub = await call("POST", `${ig}/media_publish`, { creation_id: container }, token);
      const info = await call("GET", pub.id, { fields: "permalink" }, token).catch(() => ({}));
      return { id: String(pub.id), permalink: (info as any).permalink ?? null };
    }
    if (j.status_code === "ERROR" || j.status_code === "EXPIRED") throw new MetaError(`reel container ${j.status_code}: ${j.status ?? ""}`);
    await sleep(8000);
  }
  return null;
}

/** A Facebook Page Reel: start an upload session, have Facebook fetch the file, then publish. */
export async function fbReelPublish(videoUrl: string, description: string) {
  const token = await pageAccess(), page = process.env.META_PAGE_ID!;
  const start = await call("POST", `${page}/video_reels`, { upload_phase: "start" }, token);
  const vid = String(start.video_id);
  const res = await fetch(`https://rupload.facebook.com/video-upload/${V()}/${vid}`, {
    method: "POST", headers: { Authorization: `OAuth ${token}`, file_url: videoUrl }, cache: "no-store", signal: AbortSignal.timeout(60000),
  });
  const up: any = await res.json().catch(() => ({}));
  if (!res.ok || up?.success === false || up?.error) throw new MetaError(`reel upload ${res.status}: ${String(up?.error?.message ?? up?.debug_info?.message ?? "").slice(0, 200)}`, up?.error?.code);
  await call("POST", `${page}/video_reels`, { upload_phase: "finish", video_id: vid, video_state: "PUBLISHED", description }, token);
  return { id: vid, permalink: `https://www.facebook.com/reel/${vid}` };
}

/** Recent media of another public Instagram professional account (Business Discovery). Read-only. */
export async function igDiscover(username: string, limit = 20) {
  const token = process.env.META_ACCESS_TOKEN!, ig = process.env.META_IG_USER_ID!;
  const u = username.replace(/[^A-Za-z0-9._]/g, "");
  const want = (f: string) => ({ fields: `business_discovery.username(${u}){media.limit(${limit}){${f}}}` });
  const full = "id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count,view_count";
  let j: any;
  try { j = await call("GET", ig, want(full), token); }
  catch { j = await call("GET", ig, want("id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count"), token); }
  return ((j?.business_discovery?.media?.data as any[]) ?? []);
}

/* ---------- Read-only stats (lib/socialStats.ts) ---------- */
/** A plain GET for stats. page=true uses the Page token (Page fields and Page posts). */
export async function metaGet(path: string, params: Record<string, string>, page = false) {
  return call("GET", path, params, page ? await pageAccess() : process.env.META_ACCESS_TOKEN!);
}
