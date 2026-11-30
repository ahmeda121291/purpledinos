/* eslint-disable @typescript-eslint/no-explicit-any */
// Non-game days, mid-afternoon ET: four cards from the 6ix Pack in one post. No link in the post
// (links cost extra on X); the pack lives at the link in our bio.
import { xPost, xUploadImage } from "./x";
import { setting, setSetting, monthSpendAll } from "./feed";
import { getPack } from "./pack";
import { SITE } from "./slug";
import { canPost, isGameDay, nearPosterRun } from "./cadence";

const ORDER = ["talking", "lineups", "heaters", "history", "next"]; // the Vibe Check already posts on its own at 11

export async function runPackPost(db: any): Promise<string[]> {
  const now = new Date();
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const hour = Number(now.toLocaleString("en-CA", { timeZone: "America/Toronto", hour: "2-digit", hourCycle: "h23" }));
  // Afternoon on non-game days (the Game Day card owns game days), and only with room on the timeline.
  if (hour < 15 || hour > 20) return [];
  if ((await setting(db, "posting_mode", "preview")) !== "live") return [];
  // Dec 2026 cadence: the 6ix Pack is a page for creators, not a timeline post. Set pack_post_mode=on to bring it back.
  if ((await setting(db, "pack_post_mode", "off")) !== "on") return [];
  if ((await setting(db, "pack_posted", "")) === today) return [];
  if (nearPosterRun() || (await isGameDay(db, today))) return [];
  if (!(await canPost(db, { gameDay: false })).ok) return [];
  const budget = Number(await setting(db, "x_budget_month", "25")) || 25;
  if ((await monthSpendAll(db)) >= budget) return ["pack post: posting budget reached"];
  await setSetting(db, "pack_posted", today); // claim the day first so two runs can't both post
  const pack = await getPack(db);
  const pick = ORDER.map((s) => pack.find((c) => c.slot === s)).filter(Boolean).slice(0, 4) as any[];
  if (pick.length < 2) return ["pack post: not enough cards today"];
  const media: string[] = [];
  for (const c of pick) {
    const r = await fetch(`${SITE}/pack/${c.slot}.png?v=${today}`, { cache: "no-store" });
    if (r.ok) media.push(await xUploadImage(await r.arrayBuffer()));
  }
  if (media.length < 2) return ["pack post: images failed"];
  const p = await xPost(`Today's 6ix Pack 🦖\n\nFree Raptors cards for your posts, pods and videos. Three sizes, link in bio.`, media);
  await db.from("x_usage").insert({ kind: "pack_post", units: 1, cost: 0.015 });
  return [`pack post: ${p.id} (${pick.map((c) => c.slot).join(", ")})`];
}
