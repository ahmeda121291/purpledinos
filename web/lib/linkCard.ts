/**
 * X and Facebook fetch a link's preview image once, when the post goes up, and keep the result
 * for days. If the image is slow or fails at that moment, the post shows a blank card.
 * So before a post with a link goes up, load the page's share image ourselves: that draws it
 * and puts it in the CDN cache, and the platform's fetch a second later gets it at once.
 */
const UA = "Twitterbot/1.0";
const meta = (html: string, key: string) =>
  html.match(new RegExp(`<meta[^>]+(?:property|name)="${key}"[^>]+content="([^"]+)"`, "i"))?.[1]?.replace(/&amp;/g, "&") ?? null;

async function get(url: string, ms: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow", cache: "no-store", signal: ctl.signal }); }
  finally { clearTimeout(t); }
}

export async function warmLinkCard(url: string): Promise<{ ok: boolean; image: string | null; note: string }> {
  let image: string | null = null;
  try {
    const page = await get(url, 15000);
    if (!page.ok) return { ok: false, image, note: `page ${page.status}` };
    const html = await page.text();
    const src = meta(html, "twitter:image") ?? meta(html, "og:image");
    if (!src) return { ok: false, image, note: "page has no share image" };
    image = new URL(src, url).toString();
  } catch (e: any) {
    return { ok: false, image, note: `page: ${e?.message ?? e}` };
  }
  let last = "";
  for (let i = 0; i < 3; i++) {
    try {
      const r = await get(image, 20000);
      const type = r.headers.get("content-type") ?? "";
      const bytes = (await r.arrayBuffer()).byteLength;
      if (r.ok && type.startsWith("image/") && bytes > 1000) return { ok: true, image, note: `image ok (${Math.round(bytes / 1024)} KB)` };
      last = `image ${r.status} ${type} ${bytes}B`;
    } catch (e: any) { last = `image: ${e?.message ?? e}`; }
    await new Promise((res) => setTimeout(res, 2000));
  }
  return { ok: false, image, note: last };
}

// Share images that pages use for their link previews and that are drawn from live data.
// The feed cron (every 5 min) loads them so they stay in the CDN cache: links posted by hand
// get a card at once too. A cache hit costs nothing; a miss redraws one image.
const SHARE_IMAGES = ["/api/pulse-card/overview", "/api/raptordle/og", "/api/card/grades", "/api/card/gameday", "/api/fan/mood"];
export async function keepShareImagesWarm(site: string): Promise<string> {
  const res = await Promise.all(SHARE_IMAGES.map(async (p) => {
    try { const r = await get(`${site}${p}`, 20000); await r.arrayBuffer(); return r.ok && (r.headers.get("content-type") ?? "").startsWith("image/") ? null : `${p} ${r.status}`; }
    catch (e: any) { return `${p} ${e?.name === "AbortError" ? "timeout" : "error"}`; }
  }));
  const bad = res.filter(Boolean);
  return bad.length ? `share images: ${bad.join(", ")}` : "share images: ok";
}
