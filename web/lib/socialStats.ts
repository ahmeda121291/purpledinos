/* eslint-disable @typescript-eslint/no-explicit-any */
// Daily social snapshot for the stats hub: follower counts per account, and reach / likes per
// recent post, for X, Instagram and Facebook. Read only: it never posts or replies.
// Writes social_stats (one row per account per day) and social_post_stats (latest numbers per post).
import { metaGet, metaReady } from "@/lib/meta/graph";
import { xGet } from "@/lib/x";
import { log } from "@/lib/feed";

const DAY_MS = 24 * 3600000;
// Posts keep picking up views for a couple of days, so each post is re-read for 3 days, then left alone.
const WINDOW_DAYS = 3;
// X bills reads: $0.01 per user read, $0.005 per post read (same rates as lib/feed.ts).
const X_USER_READ = 0.01, X_POST_READ = 0.005, X_MAX_POSTS = 30;

const etDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
const num = (v: any) => (v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

async function saveAccount(db: any, platform: string, row: Record<string, any>) {
  await db.from("social_stats").upsert({ day: etDay(), platform, taken_at: new Date().toISOString(), ...row }, { onConflict: "day,platform" });
}
async function savePosts(db: any, rows: any[]) {
  if (rows.length) await db.from("social_post_stats").upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })), { onConflict: "platform,remote_id" });
}

async function recentSocial(db: any, platform: string) {
  const since = new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString();
  const { data } = await db.from("social_posts").select("kind,caption,remote_id,permalink,posted_at")
    .eq("platform", platform).eq("status", "posted").not("remote_id", "is", null).gte("posted_at", since);
  return (data ?? []) as any[];
}

/* ---------- X ---------- */
async function xStats(db: any) {
  const me = await xGet("/2/users/me", { "user.fields": "public_metrics" });
  const pm = me?.data?.public_metrics ?? {};
  await saveAccount(db, "x", { followers: num(pm.followers_count), following: num(pm.following_count), posts: num(pm.tweet_count), detail: { listed: num(pm.listed_count) } });
  const since = new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString();
  const { data: rows } = await db.from("x_posts").select("post_type,caption,x_post_id,posted_at")
    .eq("status", "posted").not("x_post_id", "is", null).gte("posted_at", since).order("posted_at", { ascending: false }).limit(X_MAX_POSTS);
  const posts = (rows ?? []) as any[];
  let read = 0;
  if (posts.length) {
    const j = await xGet("/2/tweets", { ids: posts.map((p) => p.x_post_id).join(","), "tweet.fields": "public_metrics" });
    const by = new Map<string, any>((j?.data ?? []).map((t: any) => [String(t.id), t.public_metrics ?? {}]));
    read = by.size;
    await savePosts(db, posts.filter((p) => by.has(String(p.x_post_id))).map((p) => {
      const m = by.get(String(p.x_post_id));
      return {
        platform: "x", remote_id: String(p.x_post_id), kind: p.post_type, caption: String(p.caption ?? "").slice(0, 280),
        permalink: `https://x.com/PurpleDinosTO/status/${p.x_post_id}`, posted_at: p.posted_at,
        views: num(m.impression_count), reach: null, likes: num(m.like_count), comments: num(m.reply_count),
        shares: (num(m.retweet_count) ?? 0) + (num(m.quote_count) ?? 0), saves: num(m.bookmark_count),
      };
    }));
  }
  await log(db, "social_stats", 1 + read, X_USER_READ + read * X_POST_READ);
  return { followers: num(pm.followers_count), posts: read };
}

/* ---------- Instagram ---------- */
// Feed posts, carousels and Reels: views, reach, likes, comments, saves, shares.
// Stories only report for 24 h, so a story is read only if it's still up.
async function igInsights(id: string, story: boolean) {
  const tries = story ? ["views,reach,replies", "reach,replies"] : ["views,reach,likes,comments,saved,shares", "reach,likes,comments,saved,shares", "reach"];
  for (const metric of tries) {
    try {
      const j = await metaGet(`${id}/insights`, { metric });
      return Object.fromEntries((j?.data ?? []).map((m: any) => [m.name, num(m.values?.[0]?.value ?? m.total_value?.value)]));
    } catch { /* try a smaller set: some metrics don't exist for some media types */ }
  }
  return {} as Record<string, number | null>;
}

async function igStats(db: any) {
  const ig = process.env.META_IG_USER_ID!;
  const acct = await metaGet(ig, { fields: "followers_count,follows_count,media_count" });
  let profileViews: number | null = null, reach: number | null = null;
  try {
    const ins = await metaGet(`${ig}/insights`, { metric: "reach,profile_views", period: "day", metric_type: "total_value" });
    for (const m of ins?.data ?? []) {
      const v = num(m.total_value?.value ?? m.values?.at(-1)?.value);
      if (m.name === "profile_views") profileViews = v; else if (m.name === "reach") reach = v;
    }
  } catch { /* account insights can be unavailable for small accounts */ }
  await saveAccount(db, "ig", { followers: num(acct.followers_count), following: num(acct.follows_count), posts: num(acct.media_count), detail: { profile_views_day: profileViews, reach_day: reach } });
  const rows: any[] = [];
  for (const plat of ["ig", "igs"]) {
    for (const p of await recentSocial(db, plat)) {
      if (plat === "igs" && Date.now() - new Date(p.posted_at).getTime() > DAY_MS) continue;
      const m = await igInsights(p.remote_id, plat === "igs");
      if (!Object.keys(m).length) continue;
      rows.push({
        platform: plat, remote_id: p.remote_id, kind: p.kind, caption: String(p.caption ?? "").slice(0, 280), permalink: p.permalink, posted_at: p.posted_at,
        views: m.views ?? null, reach: m.reach ?? null, likes: m.likes ?? null, comments: m.comments ?? m.replies ?? null, shares: m.shares ?? null, saves: m.saved ?? null,
      });
    }
  }
  await savePosts(db, rows);
  return { followers: num(acct.followers_count), posts: rows.length };
}

/* ---------- Facebook ---------- */
async function fbStats(db: any) {
  const page = process.env.META_PAGE_ID!;
  const acct = await metaGet(page, { fields: "followers_count,fan_count" }, true);
  await saveAccount(db, "fb", { followers: num(acct.followers_count), detail: { page_likes: num(acct.fan_count) } });
  const rows: any[] = [];
  let firstError: string | null = null;
  for (const p of await recentSocial(db, "fb")) {
    // Reels are video objects (a bare id); feed posts are page_post ids. They take different fields.
    const reel = !String(p.remote_id).includes("_");
    try {
      const j = await metaGet(p.remote_id, { fields: reel
        ? "likes.summary(total_count).limit(0),comments.summary(total_count).limit(0)"
        : "reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares" }, true);
      let views: number | null = null, reach: number | null = null;
      try { // Needs the read_insights permission; without it only reactions, comments and shares come back.
        const ins = reel
          ? await metaGet(`${p.remote_id}/video_insights`, { metric: "total_video_impressions,total_video_impressions_unique" }, true)
          : await metaGet(`${p.remote_id}/insights`, { metric: "post_impressions,post_impressions_unique" }, true);
        for (const m of ins?.data ?? []) {
          if (/impressions$/.test(m.name)) views = num(m.values?.[0]?.value);
          if (/impressions_unique$/.test(m.name)) reach = num(m.values?.[0]?.value);
        }
      } catch { /* leave views and reach empty */ }
      rows.push({
        platform: "fb", remote_id: p.remote_id, kind: p.kind, caption: String(p.caption ?? "").slice(0, 280), permalink: p.permalink, posted_at: p.posted_at,
        views, reach, likes: num(reel ? j?.likes?.summary?.total_count : j?.reactions?.summary?.total_count), comments: num(j?.comments?.summary?.total_count),
        shares: reel ? null : num(j?.shares?.count) ?? 0, saves: null,
      });
    } catch (e: any) { firstError ??= String(e?.message ?? e).slice(0, 200); /* a deleted post, or a permission the token lacks */ }
  }
  await savePosts(db, rows);
  return { followers: num(acct.followers_count), posts: rows.length, ...(firstError ? { error: firstError } : {}) };
}

/** One snapshot of all three accounts. Each platform fails on its own without stopping the others. */
export async function runSocialStats(db: any) {
  const out: Record<string, any> = {};
  const run = async (k: string, f: () => Promise<any>) => { try { out[k] = await f(); } catch (e: any) { out[k] = { error: String(e?.message ?? e).slice(0, 300) }; } };
  await run("x", () => xStats(db));
  if (metaReady()) { await run("ig", () => igStats(db)); await run("fb", () => fbStats(db)); }
  else out.meta = { error: "Meta env vars not set" };
  return out;
}
