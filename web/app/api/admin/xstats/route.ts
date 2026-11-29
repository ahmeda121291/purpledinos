/* eslint-disable @typescript-eslint/no-explicit-any */
import { admin, tokenOk } from "@/lib/ingest";
import { xGet, xMe } from "@/lib/x";
import { setting } from "@/lib/feed";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Ops: views and engagement for our own recent posts (originals + reposts), to tune the schedule.
// Costs ~$0.005 per post read. ?token=…&n=60
export async function GET(req: Request) {
  const db = admin();
  if (!(await tokenOk(db, req))) return new Response("Unauthorized", { status: 401 });
  const n = Math.min(100, Number(new URL(req.url).searchParams.get("n")) || 60);
  let me = await setting(db, "x_user_id", "");
  if (!me) { const r = await xMe(); me = r.body?.data?.id ?? ""; }
  const r: any = await xGet(`/2/users/${me}/tweets`, { max_results: String(n), "tweet.fields": "created_at,public_metrics,referenced_tweets", exclude: "replies" });
  const rows = (r.body?.data ?? r.data ?? []) as any[];
  await db.from("x_usage").insert({ kind: "ops_stats", units: rows.length, cost: rows.length * 0.005 });
  const { data: ours } = await db.from("x_posts").select("x_post_id, post_type").in("x_post_id", rows.map((t) => t.id));
  const type = new Map(((ours as any[]) ?? []).map((o) => [o.x_post_id, o.post_type]));
  return Response.json(rows.map((t) => ({
    at: new Date(t.created_at).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }),
    type: type.get(t.id) ?? (t.referenced_tweets?.[0]?.type === "retweeted" ? "repost" : String(t.text).startsWith("The Lab diagnosed") ? "fan_promo" : String(t.text).startsWith("Today's 6ix Pack") ? "pack" : "other"),
    views: t.public_metrics?.impression_count, likes: t.public_metrics?.like_count, rts: t.public_metrics?.retweet_count, replies: t.public_metrics?.reply_count,
    text: String(t.text).slice(0, 60),
  })));
}
