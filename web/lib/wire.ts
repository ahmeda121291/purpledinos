/* eslint-disable @typescript-eslint/no-explicit-any */
// Get on the Wire: anyone can put a handle forward. The Lab reads their recent Raptors posts
// and decides. Pass, and you're Community: your Raptors posts show on the site's Feed.
// Featured (reposted by @PurpleDinosTO) only ever happens after a person approves it.
import { xGet } from "./x";
import { setting } from "./feed";
import { searchTheirPosts, replyPlain } from "./fan";
import { notify } from "./notify";
import { logClaude } from "@/lib/aiUsage";

const READ = 0.005, USER_READ = 0.01;
const MIN_POSTS = 12;          // roughly one Raptors post a week over 90 days
const MIN_AGE_DAYS = 60;
const MODEL = "claude-sonnet-5-5";
const decode = (s: string) => String(s ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const logX = (db: any, units: number, cost: number) => db.from("x_usage").insert({ kind: "fan_wire", units, cost });
export const validHandle = (h: string) => /^[A-Za-z0-9_]{1,15}$/.test(h);

export async function applyToWire(db: any, raw: string, source: "web" | "mention", extra: any = {}) {
  const handle = String(raw ?? "").trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "").split(/[/?#]/)[0].toLowerCase();
  if (!validHandle(handle)) return { ok: false, error: "That doesn't look like an X handle." };
  if ((await setting(db, "wire_mode", "live")) !== "live") return { ok: false, error: "Applications are paused right now. Try again soon." };
  const { data: member } = await db.from("feed_accounts").select("lane").ilike("handle", handle).eq("active", true).in("lane", ["writers", "community"]).maybeSingle();
  if (member) return { ok: true, handle, status: "already", lane: member.lane };
  const { data: recent } = await db.from("wire_applications").select("id, status, created_at").eq("handle", handle).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (recent && ["queued", "reviewing"].includes(recent.status)) return { ok: true, handle, status: recent.status };
  if (recent && Date.now() - Date.parse(recent.created_at) < 30 * 86400000) return { ok: true, handle, status: recent.status, again: true };
  const cap = Number(await setting(db, "wire_daily_cap", "30")) || 30;
  const { count } = await db.from("wire_applications").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 86400000).toISOString());
  if ((count ?? 0) >= cap) return { ok: false, error: "The Lab is full for today. Try again tomorrow." };
  const { error } = await db.from("wire_applications").insert({ handle, display_handle: handle, source, ...extra });
  if (error) return { ok: false, error: "Couldn't take that application. Try again." };
  return { ok: true, handle, status: "queued" };
}

const TOOL = {
  name: "review_wire", description: "Record the review.",
  input_schema: {
    type: "object",
    properties: {
      relevance: { type: "number", description: "0-100: how much of this is genuinely about the Toronto Raptors" },
      originality: { type: "number", description: "0-100: their own takes, analysis, reactions vs. bare links, reposted headlines, engagement bait" },
      tone: { type: "number", description: "0-100: 100 = consistently civil; low = slurs, harassment, targeting people, hate" },
      spam: { type: "boolean", description: "bot-like, promotional, betting spam, follow-for-follow, copy-paste" },
      concerns: { type: "array", items: { type: "string" }, description: "specific problems, if any, in a few words each" },
      summary: { type: "string", description: "one line, max 14 words, what this account brings to Raptors Twitter" },
      feature_worthy: { type: "boolean", description: "would a Raptors fan be glad to see this account reposted? genuinely good, original, civil" },
    },
    required: ["relevance", "originality", "tone", "spam", "summary", "feature_worthy"],
  },
};
const SYSTEM = `You review accounts that applied to join the Purple Dinos Wire, a curated feed of Toronto Raptors voices. You get their recent public Raptors posts. Judge only what the posts show. Be fair to small accounts: a fan with 200 followers and sharp takes is exactly who we want. Be strict about tone: anything hateful, harassing or targeting people is a hard no. Call review_wire once.`;

async function claudeReview(user: any, lines: string[]) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 1500, system: SYSTEM, tools: [TOOL], tool_choice: { type: "auto" },
      messages: [{ role: "user", content: `ACCOUNT: @${user.username} (${user.name}), ${user.public_metrics?.followers_count ?? 0} followers. Bio: ${String(user.description ?? "").slice(0, 200)}\n\nRECENT RAPTORS POSTS:\n${lines.join("\n")}\n\nReview it with review_wire.` }] }),
  });
  const b: any = await res.json().catch(() => ({}));
  await logClaude("wire_review", b);
  if (!res.ok) throw new Error(`Claude ${res.status}: ${JSON.stringify(b).slice(0, 200)}`);
  const call = (b.content ?? []).find((c: any) => c.type === "tool_use");
  if (!call?.input) throw new Error("no review");
  return call.input;
}

async function finish(db: any, id: number, patch: any, row: any, replyText?: string) {
  await db.from("wire_applications").update({ ...patch, reviewed_at: new Date().toISOString() }).eq("id", id);
  if (row.mention_id && replyText) {
    const rid = await replyPlain(db, replyText, row.mention_id).catch(() => null);
    if (rid) await db.from("wire_applications").update({ reply_id: rid }).eq("id", id);
  }
}

export async function reviewOne(db: any, row: any) {
  await db.from("wire_applications").update({ status: "reviewing" }).eq("id", row.id);
  const r = await xGet(`/2/users/by/username/${row.handle}`, { "user.fields": "name,profile_image_url,description,public_metrics,protected,created_at" });
  await logX(db, 1, USER_READ);
  const u = r.data;
  if (!u) return finish(db, row.id, { status: "rejected", reason: "We couldn't find that account on X." }, row);
  const profile = {
    display_handle: u.username, x_user_id: u.id, name: u.name, followers: u.public_metrics?.followers_count ?? 0,
    avatar_url: String(u.profile_image_url ?? "").replace("_normal.", "_400x400."), account_created: String(u.created_at ?? "").slice(0, 10) || null,
  };
  if (u.protected) return finish(db, row.id, { ...profile, status: "rejected", reason: "The account is locked, so the Lab can't read it." }, row, "Your account is locked, so the Lab can't read it 🔒 Unlock it and apply again.");
  const ageDays = u.created_at ? (Date.now() - Date.parse(u.created_at)) / 86400000 : 999;
  if (ageDays < MIN_AGE_DAYS) return finish(db, row.id, { ...profile, status: "rejected", reason: "The account is less than two months old. Apply again once it's been around a little longer." }, row, "Your account's a bit new for the Wire 🦖 Give it a couple of months and apply again.");

  const { posts, days } = await searchTheirPosts(db, u.username);
  await logX(db, posts.length, posts.length * READ);
  const replies = posts.filter((p: any) => (p.referenced_tweets ?? []).some((x: any) => x.type === "replied_to")).length;
  const stats = { posts: posts.length, days, per_week: Math.round((posts.length / (days / 7)) * 10) / 10, reply_pct: posts.length ? Math.round((replies / posts.length) * 100) : 0 };
  await db.from("wire_applications").update({ ...profile, stats, posts_read: posts.length }).eq("id", row.id);
  if (posts.length < MIN_POSTS) {
    return finish(db, row.id, { status: "rejected", reason: `${posts.length} Raptors post${posts.length === 1 ? "" : "s"} in ${days >= 60 ? "three months" : "a week"}. The Wire needs about one a week. Keep posting and apply again in a month.` }, row,
      `Not quite yet 🦖 The Wire needs about one Raptors post a week, and we found ${posts.length}. Keep at it and apply again in a month.`);
  }
  const lines = posts.slice(0, 40).map((p: any) => `- (${p.public_metrics?.like_count ?? 0} likes) ${decode(p.note_tweet?.text ?? p.text).slice(0, 280)}`);
  const review = await claudeReview(u, lines);
  const pass = !review.spam && Number(review.tone) >= 65 && Number(review.relevance) >= 50;
  if (!pass) {
    const reason = review.spam ? "The posts read as promotional or automated." : Number(review.tone) < 65 ? "The tone of some posts doesn't fit the Wire." : "Not enough of the posts are about the Raptors.";
    return finish(db, row.id, { status: "rejected", review, reason }, row, "Not a fit for the Wire right now. Thanks for putting your hand up 🦖");
  }
  // Community: on the Feed right away.
  await db.from("feed_accounts").upsert({ handle: u.username, user_id: u.id, name: u.name, avatar_url: profile.avatar_url, verified: Boolean(u.verified),
    active: true, status: "ok", lane: "community", weight: 0.6, added_at: new Date().toISOString(), checked_at: new Date().toISOString() }, { onConflict: "handle" });
  const featureCandidate = Boolean(review.feature_worthy) && Number(review.originality) >= 65 && Number(review.tone) >= 80;
  await finish(db, row.id, { status: "community", pending_feature: featureCandidate, review, reason: null, decided_at: new Date().toISOString() }, row,
    `You're on the Wire 🦖 Your Raptors posts now show on the Purple Dinos Feed.`);
  if (featureCandidate) await notify(`Wire: @${u.username} could be Featured`, `@${u.username} (${profile.followers} followers) passed the Wire review and looks Featured-worthy.\n\n"${review.summary}"\n\nApprove or skip (sign in with X): https://www.purpledinos.ca/wire/review`, "wire").catch(() => null);
}

export async function runWire(db: any, budgetMs = 60000) {
  const t0 = Date.now(), out: string[] = [];
  await db.from("wire_applications").update({ status: "queued" }).eq("status", "reviewing").lt("created_at", new Date(Date.now() - 15 * 60000).toISOString());
  while (Date.now() - t0 < budgetMs) {
    const { data } = await db.from("wire_applications").select("*").eq("status", "queued").order("created_at").limit(1);
    const row = (data as any[])?.[0];
    if (!row) break;
    try { await reviewOne(db, row); out.push(`wire: @${row.handle} reviewed`); }
    catch (e: any) { await db.from("wire_applications").update({ status: "failed", error: String(e?.message ?? e).slice(0, 300) }).eq("id", row.id); out.push(`wire: @${row.handle} failed`); }
  }
  return out;
}

export async function decideFeature(db: any, id: number, approve: boolean) {
  const { data: row } = await db.from("wire_applications").select("*").eq("id", id).single();
  if (!row) return null;
  if (approve) {
    await db.from("feed_accounts").update({ lane: "writers", weight: 0.8 }).ilike("handle", row.display_handle ?? row.handle);
    await db.from("wire_applications").update({ status: "featured", pending_feature: false, decided_at: new Date().toISOString() }).eq("id", id);
  } else {
    await db.from("wire_applications").update({ pending_feature: false }).eq("id", id);
  }
  return row.handle;
}
