/* eslint-disable @typescript-eslint/no-explicit-any */
// Voices lane: Raptors takes from national and Canadian hosts, analysts and shows
// (First Take, Perk, Lowe, Grange...). Read so the Purple Dinos Desk can suggest a
// "take of the night" that the owner quote-posts by hand. Stored in voice_posts, apart
// from feed_posts: never shown on /feed and never reposted by the bot.
import { xGet } from "./x";
import { setting, setSetting, log, etMidnight, monthSpendAll, raptorsMatcher, type FeedMode } from "./feed";

const READ = 0.005;

export async function runVoices(db: any, mode: FeedMode) {
  const out: string[] = [];
  try {
    const [budgetStr, spent] = await Promise.all([setting(db, "x_budget_month", "25"), monthSpendAll(db)]);
    if (spent >= (Number(budgetStr) || 25) * 0.6) return ["voices paused (budget)"];
    // Big shows talk about Toronto most after games; once an hour is plenty otherwise.
    const busy = mode === "postgame" || mode === "morning";
    const every = busy ? 30 : 60;
    if (Date.now() - Number(await setting(db, "voices_last", "0")) < every * 60000) return out;
    const cap = Number(await setting(db, "voices_reads", "20")) || 20;
    const { data: used } = await db.from("x_usage").select("units").eq("kind", "voice_posts").gte("at", etMidnight());
    let remaining = cap - ((used as any[]) ?? []).reduce((s, r) => s + r.units, 0);
    if (remaining <= 0) return ["voices: daily cap reached"];
    await setSetting(db, "voices_last", String(Date.now()));

    const { data: accts } = await db.from("feed_accounts").select("handle, user_id").eq("lane", "voices").eq("active", true).eq("status", "ok").order("added_at");
    const list = (accts as any[]) ?? [];
    if (!list.length) return out;
    const byId = new Map(list.map((a) => [a.user_id, a.handle]));
    const { test: isRaps, clause } = await raptorsMatcher(db);
    const per = Math.max(2, Math.floor((470 - clause.length) / 22));
    for (let gi = 0; gi * per < list.length && remaining > 0; gi++) {
      const hs = list.slice(gi * per, gi * per + per).map((a) => a.handle);
      const q = `(${hs.map((h) => `from:${h}`).join(" OR ")}) ${clause} -is:retweet -is:reply`;
      const key = `voices_since_${gi}`;
      const since = await setting(db, key, "");
      const params: Record<string, string> = {
        query: q, max_results: String(Math.max(10, Math.min(100, remaining))),
        "tweet.fields": "created_at,public_metrics,attachments,note_tweet,referenced_tweets,author_id",
        expansions: "attachments.media_keys", "media.fields": "type,preview_image_url,url",
      };
      const fresh = since && (await db.from("voice_posts").select("created_at").eq("id", since).maybeSingle()).data?.created_at > new Date(Date.now() - 24 * 3600000).toISOString();
      if (since && fresh) params.since_id = since; else params.start_time = new Date(Date.now() - 24 * 3600000).toISOString();
      const body = await xGet("/2/tweets/search/recent", params);
      const posts = (body.data as any[]) ?? [];
      remaining -= posts.length;
      await log(db, "voice_posts", posts.length, posts.length * READ);
      const media = new Map(((body.includes?.media as any[]) ?? []).map((m) => [m.media_key, m]));
      const rows = posts.map((p) => {
        const m = ((p.attachments?.media_keys as string[]) ?? []).map((k) => media.get(k)).filter(Boolean)
          .map((x: any) => ({ type: x.type, url: x.url ?? x.preview_image_url }));
        const raw = p.note_tweet?.text ?? p.text;
        return {
          id: p.id, author_id: p.author_id, handle: byId.get(p.author_id) ?? null, text: raw, created_at: p.created_at,
          metrics: p.public_metrics ?? {}, media: m, has_video: m.some((x: any) => x.type === "video" || x.type === "animated_gif"),
          quoted_id: ((p.referenced_tweets as any[]) ?? []).find((r) => r.type === "quoted")?.id ?? null,
          _raps: isRaps(raw),
        };
      });
      const keep = rows.filter((r) => r._raps).map(({ _raps, ...r }) => r);
      if (keep.length) {
        const { error } = await db.from("voice_posts").upsert(keep, { onConflict: "id" });
        if (error) throw new Error(`voices upsert: ${error.message}`);
      }
      if (posts.length) await setSetting(db, key, body.meta?.newest_id ?? posts[0].id);
      out.push(`voices group ${gi + 1}: ${keep.length} Raptors takes (${posts.length} read)`);
    }
    await db.from("voice_posts").delete().lt("created_at", new Date(Date.now() - 7 * 86400000).toISOString());
  } catch (e: any) {
    out.push(`voices failed: ${String(e?.message ?? e).slice(0, 100)}`);
  }
  return out;
}
