/* eslint-disable @typescript-eslint/no-explicit-any */
// Raptors podcast directory. Shows submit their RSS feed; we list the show if at least 3 of
// its last 20 episodes are about the Raptors, and only ever show those Raptors episodes.
import { XMLParser } from "fast-xml-parser";
import { raptorsMatcher } from "./feed";
import { notify } from "./notify";

const MIN_RAPTORS = 3, CHECK = 20;
const strip = (s: any) => String(s ?? "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const text = (v: any): string => (v == null ? "" : typeof v === "object" ? text(v["#text"] ?? v["@_href"] ?? "") : String(v));

// Only public http(s) feeds: no local or private addresses.
export function safeFeedUrl(raw: string) {
  let u: URL;
  try { u = new URL(String(raw ?? "").trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && !["80", "443"].includes(u.port))) return null;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?$|\[?f[cd])/.test(h) || !h.includes(".")) return null;
  return u.toString();
}

async function fetchFeed(url: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const res = await fetch(url, { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "PurpleDinosPods/1.0 (+https://www.purpledinos.ca/pods)", Accept: "application/rss+xml, application/xml, text/xml" } });
    if (!res.ok) throw new Error(`feed returned ${res.status}`);
    if (res.url && !safeFeedUrl(res.url)) throw new Error("feed redirected somewhere we won't follow");
    const body = await res.text();
    if (body.length > 8_000_000) throw new Error("feed too large");
    return body;
  } finally { clearTimeout(t); }
}

export function parseFeed(xml: string) {
  const p = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text", processEntities: false });
  const j: any = p.parse(xml);
  const ch = j?.rss?.channel ?? j?.feed;
  if (!ch) throw new Error("that isn't a podcast RSS feed");
  const items: any[] = [].concat(ch.item ?? ch.entry ?? []);
  const image = ch["itunes:image"]?.["@_href"] ?? text(ch.image?.url) ?? null;
  return {
    title: strip(text(ch.title)).slice(0, 200), author: strip(text(ch["itunes:author"] ?? ch.author)).slice(0, 120),
    link: text(ch.link) || null, image, description: strip(text(ch.description ?? ch["itunes:summary"])).slice(0, 500),
    items: items.slice(0, 40).map((it) => ({
      guid: text(it.guid) || text(it.enclosure?.["@_url"]) || text(it.link) || text(it.title),
      title: strip(text(it.title)).slice(0, 300),
      published_at: it.pubDate ? new Date(text(it.pubDate)).toISOString() : null,
      duration: text(it["itunes:duration"]) || null,
      audio_url: it.enclosure?.["@_url"] ? String(it.enclosure["@_url"]).replace(/&amp;/g, "&") : null,
      link: text(it.link).replace(/&amp;/g, "&") || null,
      image: it["itunes:image"]?.["@_href"] ?? null,
      summary: strip(text(it.description ?? it["itunes:summary"] ?? it["content:encoded"])).slice(0, 400),
    })).filter((e) => e.guid && e.title),
  };
}

async function load(db: any, podId: number, url: string) {
  const feed = parseFeed(await fetchFeed(url));
  const { test } = await raptorsMatcher(db);
  const recent = feed.items.slice(0, CHECK);
  const raptorsEps = feed.items.filter((e) => test(`${e.title} ${e.summary}`));
  const n = recent.filter((e) => test(`${e.title} ${e.summary}`)).length;
  if (raptorsEps.length) {
    await db.from("podcast_episodes").upsert(raptorsEps.slice(0, 30).map((e) => ({ podcast_id: podId, guid: e.guid.slice(0, 500), title: e.title, published_at: e.published_at, duration: e.duration, audio_url: safeFeedUrl(e.audio_url ?? "") , link: safeFeedUrl(e.link ?? ""), image: safeFeedUrl(e.image ?? ""), summary: e.summary })), { onConflict: "podcast_id,guid" });
  }
  return { feed, n, checked: recent.length };
}

export async function submitPod(db: any, raw: string) {
  const url = safeFeedUrl(raw);
  if (!url) return { ok: false, error: "That doesn't look like a public podcast RSS feed link." };
  const { data: existing } = await db.from("podcasts").select("id, status, title, reason").eq("feed_url", url).maybeSingle();
  if (existing && existing.status === "listed") return { ok: true, status: "listed", title: existing.title };
  const { count } = await db.from("podcasts").select("id", { count: "exact", head: true }).gte("submitted_at", new Date(Date.now() - 86400000).toISOString());
  if (!existing && (count ?? 0) >= 25) return { ok: false, error: "We've had a lot of submissions today. Try again tomorrow." };
  const { data: row } = existing ? { data: existing } : await db.from("podcasts").insert({ feed_url: url }).select("id").single();
  try {
    const { feed, n, checked } = await load(db, row.id, url);
    const listed = n >= MIN_RAPTORS;
    const reason = listed ? null : `${n} of the last ${checked} episodes are about the Raptors. We list shows with at least ${MIN_RAPTORS}.`;
    await db.from("podcasts").update({ title: feed.title, author: feed.author, image: safeFeedUrl(feed.image ?? ""), link: safeFeedUrl(feed.link ?? ""), description: feed.description,
      status: listed ? "listed" : "rejected", raptors_eps: n, checked_eps: checked, reason, error: null, checked_at: new Date().toISOString(), ...(listed ? { listed_at: new Date().toISOString() } : {}) }).eq("id", row.id);
    await notify(`Pods: ${feed.title} ${listed ? "listed" : "not listed"}`, `${feed.title} by ${feed.author || "?"}\n${url}\n${n}/${checked} Raptors episodes. ${listed ? "Now on purpledinos.ca/pods." : reason}`, "pods").catch(() => null);
    return { ok: true, status: listed ? "listed" : "rejected", title: feed.title, reason };
  } catch (e: any) {
    await db.from("podcasts").update({ status: "broken", error: String(e?.message ?? e).slice(0, 200), checked_at: new Date().toISOString() }).eq("id", row.id);
    return { ok: false, error: `We couldn't read that feed: ${String(e?.message ?? e).slice(0, 80)}.` };
  }
}

// Hourly-ish refresh of listed shows, a few per run.
export async function refreshPods(db: any) {
  const { data } = await db.from("podcasts").select("id, feed_url").eq("status", "listed").lt("checked_at", new Date(Date.now() - 60 * 60000).toISOString()).order("checked_at").limit(4);
  const out: string[] = [];
  for (const p of (data as any[]) ?? []) {
    try { const { n } = await load(db, p.id, p.feed_url); await db.from("podcasts").update({ checked_at: new Date().toISOString(), raptors_eps: n, error: null }).eq("id", p.id); }
    catch (e: any) { await db.from("podcasts").update({ checked_at: new Date().toISOString(), error: String(e?.message ?? e).slice(0, 200) }).eq("id", p.id); }
    out.push(`pod ${p.id} refreshed`);
  }
  return out;
}
