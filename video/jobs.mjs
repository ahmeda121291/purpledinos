// Renders the Reels the site has queued (GET /api/social/videos/queue) to out/<file>.
// The workflow then uploads them to the repo's "videos" release, where the site finds them.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const SITE = process.env.SITE_URL || "https://www.purpledinos.ca";
const res = await fetch(`${SITE}/api/social/videos/queue`, { cache: "no-store" });
const { jobs = [] } = res.ok ? await res.json() : {};
if (!jobs.length) { console.log("nothing queued"); process.exit(0); }
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const browserExecutable = process.env.CHROME_PATH || undefined;
mkdirSync("out", { recursive: true });
const done = [];
for (const job of jobs) {
  if (!/^[a-z0-9-]+\.mp4$/.test(job.file)) continue;
  try {
    const composition = await selectComposition({ serveUrl, id: job.comp, inputProps: job.props, browserExecutable });
    const t = Date.now();
    await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: `out/${job.file}`, inputProps: job.props, browserExecutable,
      // Instagram and Facebook want an AAC track even on a silent Reel. crf 23 keeps a 20 s Reel near 3 MB.
      muted: false, enforceAudioTrack: true, audioCodec: "aac", pixelFormat: "yuv420p", crf: 23 });
    console.log(`${job.file} in ${((Date.now() - t) / 1000).toFixed(0)}s`);
    done.push(job.file);
  } catch (e) { console.error(`${job.file} failed: ${e?.message ?? e}`); }
}
writeFileSync("out/done.txt", done.join("\n"));
