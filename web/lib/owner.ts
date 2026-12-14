/* eslint-disable @typescript-eslint/no-explicit-any */
// The owner's personal X (@ahmedawad): his Raptors posts, read so the site can show them
// next to a follow link. READ ONLY. Nothing here, or anywhere, posts, replies, likes or
// reposts from or as this account, and these posts never enter feed_posts (so the bot
// never reposts them). Stored in owner_posts.
import { xGet } from "./x";
import { setting, setSetting, log, etMidnight, monthSpendAll, raptorsMatcher } from "./feed";
import { OWNER } from "./socials";

const READ = 0.005;
// He writes "Jak", "RJ", "IQ", "Scottie" more than "Raptors", so his posts get a looser test than the
// writers lane. One account posting a handful a day, so we read all his originals and filter here.
const NICKS = /\b(raps|jak|jakobe|rj|iq|scottie|poeltl|kawhi|darko|vince|demar|kyle|lowry|masai|ujiri|cmb|we the north|toronto)\b/i;
// Footer on every page: keep the site's plain voice, so posts with swearing are left off (still on X).
const SWEAR = /\b(f+u+c+k\w*|shit\w*|bitch\w*|ass(hole)?|damn|dick\w*|wtf|stfu|lmfao)\b/i;
const decode = (t: string) => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
export const ownerKeep = (text: string, isRaps: (t: string) => boolean) => (isRaps(text) || NICKS.test(text)) && !SWEAR.test(text);

export async function runOwner(db: any) {
  const out: string[] = [];
  try {
    const [budgetStr, spent] = await Promise.all([setting(db, "x_budget_month", "25"), monthSpendAll(db)]);
    if (spent >= (Number(budgetStr) || 25) * 0.6) return ["owner paused (budget)"];
    if (Date.now() - Number(await setting(db, "owner_last", "0")) < 30 * 60000) return out;
    const cap = Number(await setting(db, "owner_reads", "20")) || 20;
    const { data: used } = await db.from("x_usage").select("units").eq("kind", "owner_posts").gte("at", etMidnight());
    const remaining = cap - ((used as any[]) ?? []).reduce((s, r) => s + r.units, 0);
    if (remaining <= 0) return ["owner: daily cap reached"];
    await setSetting(db, "owner_last", String(Date.now()));

    const { test: isRaps } = await raptorsMatcher(db);
    const params: Record<string, string> = {
      query: `from:${OWNER.handle.slice(1)} -is:retweet -is:reply`,
      max_results: String(Math.max(10, Math.min(100, remaining))),
      "tweet.fields": "created_at,public_metrics,attachments,note_tweet",
      expansions: "attachments.media_keys", "media.fields": "type,preview_image_url,url",
    };
    const since = await setting(db, "owner_since", "");
    const fresh = since && (await db.from("owner_posts").select("created_at").eq("id", since).maybeSingle()).data?.created_at > new Date(Date.now() - 6 * 86400000).toISOString();
    if (since && fresh) params.since_id = since; else params.start_time = new Date(Date.now() - 6 * 86400000).toISOString();

    const body = await xGet("/2/tweets/search/recent", params);
    const posts = (body.data as any[]) ?? [];
    await log(db, "owner_posts", posts.length, posts.length * READ);
    const media = new Map(((body.includes?.media as any[]) ?? []).map((m) => [m.media_key, m]));
    const rows = posts.map((p) => {
      const raw = p.note_tweet?.text ?? p.text;
      return {
        id: p.id, created_at: p.created_at, metrics: p.public_metrics ?? {},
        text: decode(String(raw)).replace(/\s*https:\/\/t\.co\/\w+\s*$/g, "").trim(),
        media: ((p.attachments?.media_keys as string[]) ?? []).map((k) => media.get(k)).filter(Boolean)
          .map((x: any) => ({ type: x.type, url: x.url ?? x.preview_image_url })),
        _raps: ownerKeep(decode(String(raw)), isRaps),
      };
    });
    const keep = rows.filter((r) => r._raps && r.text).map(({ _raps, ...r }) => r);
    if (keep.length) {
      const { error } = await db.from("owner_posts").upsert(keep, { onConflict: "id" });
      if (error) throw new Error(`owner upsert: ${error.message}`);
    }
    if (posts.length) await setSetting(db, "owner_since", body.meta?.newest_id ?? posts[0].id);
    out.push(`owner: ${keep.length} Raptors posts (${posts.length} read)`);
    await db.from("owner_posts").delete().lt("created_at", new Date(Date.now() - 30 * 86400000).toISOString());
  } catch (e: any) {
    out.push(`owner failed: ${String(e?.message ?? e).slice(0, 100)}`);
  }
  return out;
}
