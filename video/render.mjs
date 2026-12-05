// Renders one or all Reels to out/<id>.mp4.  node render.mjs [final|raptordle|race] [--props data.json]
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const pi = args.indexOf("--props");
const inputProps = pi >= 0 ? JSON.parse(readFileSync(args[pi + 1], "utf8")) : undefined;
const ids = args.filter((a, i) => !a.startsWith("--") && (pi < 0 || i !== pi + 1));
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const browserExecutable = process.env.CHROME_PATH || undefined;
mkdirSync("out", { recursive: true });
for (const id of ids.length ? ids : ["final", "raptordle", "race"]) {
  const composition = await selectComposition({ serveUrl, id, inputProps, browserExecutable });
  const out = `out/${id}.mp4`;
  const t = Date.now();
  await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: out, inputProps, browserExecutable,
    // Instagram and Facebook want an AAC track even on a silent Reel.
    muted: false, enforceAudioTrack: true, audioCodec: "aac", pixelFormat: "yuv420p", crf: 20 });
  console.log(`${out} in ${((Date.now() - t) / 1000).toFixed(0)}s`);
}
