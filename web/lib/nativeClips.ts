/* eslint-disable @typescript-eslint/no-explicit-any */
// Native clips for the Purple Dinos Desk (Instagram and Facebook tabs): Raptors video that the team and media
// posted on Instagram (Reels, via Meta's Business Discovery API) and on the Raptors' YouTube channel (public RSS).
// We only keep links and captions. The owner shares the original post by hand (Share to Story, or a YouTube
// link on the Facebook Page). Nothing is downloaded or re-uploaded, and nothing here posts.
import { igDiscover, metaReady } from "./meta/graph";
import { setting, setSetting, raptorsMatcher } from "./feed";

const PRESSER = /presser|press conference|post-?game|pre-?game|practice|shootaround|media availability|availability|said|says|speaks|talks|on the|reacts?|“|"/i;
const kindOf = (t: string) => (PRESSER.test(t) ? "presser" : /highlight|dunk|block|three|buzzer|top plays|full game/i.test(t) ? "highlight" : "other");

export async function runClips(db: any) {
  const out: string[] = [];
  // Every 30 minutes is plenty: pressers land a few times a day.
  if (Date.now() - Number(await setting(db, "clips_last", "0")) < 30 * 60000) return out;
  await setSetting(db, "clips_last", String(Date.now()));
  const { strict: isRaps } = await raptorsMatcher(db);
  const since = Date.now() - 3 * 86400000;
  const rows: any[] = [];

  if (metaReady()) {
    const accounts = (await setting(db, "clips_ig_accounts", "raptors,sportsnet,tsn_official,nba")).split(",").map((s: string) => s.trim()).filter(Boolean);
    for (const acct of accounts) {
      try {
        const media = await igDiscover(acct, 20);
        let n = 0;
        for (const m of media) {
          const video = m.media_type === "VIDEO" || m.media_product_type === "REELS";
          const cap = String(m.caption ?? "");
          if (!video || !m.permalink || Date.parse(m.timestamp) < since) continue;
          if (acct !== "raptors" && !isRaps(cap)) continue;
          rows.push({ id: `ig:${m.id}`, source: "ig", account: acct, url: m.permalink, caption: cap.slice(0, 2000), media_type: m.media_product_type ?? m.media_type,
            posted_at: m.timestamp, likes: m.like_count ?? null, comments: m.comments_count ?? null, views: m.view_count ?? null, kind: kindOf(cap), fetched_at: new Date().toISOString() });
          n++;
        }
        out.push(`clips ig ${acct}: ${n}`);
      } catch (e: any) { out.push(`clips ig ${acct}: ${String(e?.message ?? e).slice(0, 120)}`); }
    }
  } else out.push("clips ig: Meta env not set");

  try {
    // The channel id is looked up once from the channel page, then kept in app_settings.
    let cid = await setting(db, "clips_yt_channel", "");
    if (!cid) {
      const handle = await setting(db, "clips_yt_handle", "Raptors");
      const page = await fetch(`https://www.youtube.com/@${encodeURIComponent(handle)}`, { headers: { "accept-language": "en" }, cache: "no-store", signal: AbortSignal.timeout(15000) }).then((r) => r.text());
      cid = page.match(/"externalId":"(UC[\w-]{22})"/)?.[1] ?? page.match(/channel_id=(UC[\w-]{22})/)?.[1] ?? "";
      if (cid) await setSetting(db, "clips_yt_channel", cid);
    }
    if (cid) {
      const xml = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${cid}`, { cache: "no-store", signal: AbortSignal.timeout(15000) }).then((r) => r.text());
      const author = xml.match(/<author>\s*<name>([^<]+)<\/name>/)?.[1] ?? "Toronto Raptors";
      let n = 0;
      for (const e of xml.split("<entry>").slice(1)) {
        const id = e.match(/<yt:videoId>([^<]+)</)?.[1], title = decode(e.match(/<title>([^<]+)</)?.[1] ?? ""), at = e.match(/<published>([^<]+)</)?.[1];
        const views = Number(e.match(/<media:statistics views="(\d+)"/)?.[1] ?? NaN);
        if (!id || !at || Date.parse(at) < since) continue;
        rows.push({ id: `yt:${id}`, source: "yt", account: author, url: `https://www.youtube.com/watch?v=${id}`, caption: title, media_type: /\/shorts\//.test(e) ? "short" : "youtube",
          posted_at: at, likes: null, comments: null, views: Number.isFinite(views) ? views : null, kind: kindOf(title), fetched_at: new Date().toISOString() });
        n++;
      }
      out.push(`clips yt: ${n}`);
    } else out.push("clips yt: channel id not found");
  } catch (e: any) { out.push(`clips yt: ${String(e?.message ?? e).slice(0, 120)}`); }

  if (rows.length) {
    const { error } = await db.from("social_clips").upsert(rows, { onConflict: "id", ignoreDuplicates: false });
    if (error) out.push(`clips save: ${error.message}`);
  }
  await db.from("social_clips").delete().lt("posted_at", new Date(Date.now() - 14 * 86400000).toISOString());
  return out;
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
