// IndexNow: tells Bing (and the other engines that share it) a page changed, so new game pages
// get crawled in hours instead of days. The key is public by design; it's served at /<key>.txt.
const KEY = "8229ac5ff936419daa8a4790a5227101";
const HOST = "www.purpledinos.ca";

export async function indexNow(paths: string[]) {
  const urlList = [...new Set(paths)].map((p) => `https://${HOST}${p}`);
  if (!urlList.length) return "indexnow: nothing";
  try {
    const r = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(8000),
    });
    return `indexnow: ${r.status} (${urlList.length} urls)`;
  } catch (e: any) {
    return `indexnow: failed ${String(e?.message).slice(0, 60)}`;
  }
}
