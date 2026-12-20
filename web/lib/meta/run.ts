/* eslint-disable @typescript-eslint/no-explicit-any */
// The Instagram + Facebook poster. Runs from the 15-minute poster cron, after X.
//
// Switch: app_settings.meta_mode
//   off      (default) nothing happens
//   preview  posts are built and saved to social_posts (see /cards/social) but never sent
//   live     posts go out, but only when META_ACCESS_TOKEN, META_PAGE_ID and META_IG_USER_ID are set;
//            without them it behaves like preview
//
// Instagram and Facebook never get the same post. Feed posts, per platform: at most one per run,
// at most 3 planned posts a Toronto day (the post-game post doesn't count), 90 minutes apart.
// Instagram Stories run on their own track (one per run, no daily cap: they vanish in 24 hours).
// A failed post retries up to 3 times; the team inbox gets an email on a token/permission
// problem (right away) or after the third failure.
import { setting } from "../feed";
import { notify } from "../notify";
import { etNow, isGameDay } from "../cadence";
import { getNextGame } from "../feeds";
import { metaReady, igPublish, fbPublish, igStoryPublish, igReelStart, igReelFinish, fbReelPublish, MetaError } from "./graph";
import { rendered, videoMode } from "../video/jobs";
import { chartKey } from "../video/charts";
import { gameHref } from "../gameHref";
import { buildTake } from "./take";
import * as B from "./build";
import * as L from "./launch";
import * as E from "./engage";
import type { Kind, Built, Platform } from "./build";

const MAX_ATTEMPTS = 3;
const DAY_CAP = 3, GAP_MIN = 90;
const URGENT = new Set<Kind>(["ig_postgame", "fb_recap", "igs_raptordle", "igs_gameday", "igs_final", "igs_grade"]); // skip the cap, only need 30 minutes of air (stories: none)
// The post-game Final Reel is the approved extra post on game nights (Dec 5): it skips the cap too.
const isUrgent = (kind: string, key: string) => URGENT.has(kind as Kind) || key.includes(":reel:final:");

type Cand = { kind: Kind; key: string; build: () => Promise<Built | null>; skipIfEmpty?: boolean };

// Launch burst (app_settings.meta_launch_until, e.g. 2026-12-07): extra history posts on top of the
// regular cadence, 9 AM to 10 PM Toronto, through that date. Its own daily caps and gaps, by day of
// the burst (last day = index 2). Regular posts always go first; a launch post only fills a free slot.
const LAUNCH = {
  ig: [{ cap: 7, gap: 45 }, { cap: 3, gap: 120 }, { cap: 3, gap: 120 }],
  fb: [{ cap: 4, gap: 90 }, { cap: 4, gap: 120 }, { cap: 3, gap: 120 }],
  igs: [{ cap: 2, gap: 180 }, { cap: 2, gap: 180 }, { cap: 2, gap: 180 }],
} as const;
type Rule = { cap: number; gap: number; launch?: boolean };
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);

export function launchCands(db: any, platform: Platform, date: string): Cand[] {
  const fact = (k: B.Kind, f: L.Fact | null) => (f ? (k === "fb_launch" ? B.fbLaunch(f) : B.igLaunch(f)) : null);
  if (platform === "ig") return Object.entries(L.IG_FACTS).map(([id, q]) => ({ kind: "ig_launch" as Kind, key: `ig:launch:${id}`, skipIfEmpty: true, build: async () => fact("ig_launch", await q(db)) }));
  if (platform === "igs") return Object.entries(L.STORY_FACTS).map(([id, q]) => ({ kind: "igs_launch" as Kind, key: `igs:launch:${id}`, skipIfEmpty: true, build: async () => fact("igs_launch", await q(db)) }));
  return [
    { kind: "fb_launch", key: `fb:launch:otd:${date}`, skipIfEmpty: true, build: async () => fact("fb_launch", await L.otdFact(db)) },
    ...Object.entries(L.FB_FACTS).map(([id, q]) => ({ kind: "fb_launch" as Kind, key: `fb:launch:${id}`, skipIfEmpty: true, build: async () => fact("fb_launch", await q(db)) })),
  ];
}

const raceWeekOf = (date: string) => { const d = new Date(date + "T12:00:00Z"); return new Date(Date.parse(date + "T12:00:00Z") - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10); };
const dayStartISO = (date: string) => new Date(`${date}T00:00:00-05:00`).toISOString();
const addDays = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);

export async function runSocial(db: any, origin: string) {
  const log: string[] = [];
  const mode = await setting(db, "meta_mode", "off");
  if (mode !== "live" && mode !== "preview") return { mode: "off", log: ["meta: off"] };
  const live = mode === "live" && metaReady();
  if (mode === "live" && !live) log.push("meta: live mode but the Meta env vars are not set, saving previews only");

  const t = etNow();
  // Latest game and when the Final went out on X (the anchor for post-game timing).
  const { data: lg } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home").order("game_date", { ascending: false }).limit(1).maybeSingle();
  let finalAt: number | null = null;
  if (lg && lg.game_date >= addDays(t.date, -1)) {
    const { data: fx } = await db.from("x_posts").select("posted_at, created_at").eq("dedupe_key", `final:${lg.game_id}`).maybeSingle();
    finalAt = fx ? Date.parse(fx.posted_at ?? fx.created_at) : lg.game_date < t.date ? Date.parse(dayStartISO(t.date)) + 8 * 3600000 : null;
  }
  const sinceFinal = finalAt ? (Date.now() - finalAt) / 60000 : -1;
  const next = await getNextGame().catch(() => null);
  const nextDate = next ? new Date(next.tipISO).toLocaleDateString("en-CA", { timeZone: "America/Toronto" }) : null;
  const tipMins = next ? (() => { const d = new Date(next.tipISO); return Number(d.toLocaleString("en-CA", { timeZone: "America/Toronto", hour: "2-digit", hourCycle: "h23" })) * 60 + d.getMinutes(); })() : 0;

  const ig: Cand[] = [], fb: Cand[] = [];
  // Video Reels (app_settings.video_mode = live): a rendered video takes the place of the image post,
  // and the Final Reel is an extra post on game nights. Nothing waits on a video for long: Raptordle
  // falls back to the image at 10 AM, the Sunday stat card at 4 PM.
  const videoLive = (await videoMode(db)) === "live";
  const reel = (video: { file: string } | null, caption: string): Built | null => (video ? { caption, payload: { video: video.file, caption }, slides: 1 } : null);
  // A Reel that failed all its tries gives its slot back to the image post (same key, see runPlatform).
  const rdVideo = videoLive && t.hour >= 9 && !(await reelDead(db, `ig:raptordle:${t.date}`)) ? await rendered(db, `raptordle:${t.date}`) : null;
  const finalVideo = videoLive && lg ? await rendered(db, `final:${lg.game_id}`) : null;
  // Chart Reel of the day (lib/video/charts.ts): Instagram 3 PM, Facebook 1 PM. Sunday's is the weekly stat race,
  // which keeps its old keys (ig:statweek, fb:reel:race) and its image fallback on Instagram at 4 PM.
  const sunday = t.weekday === "Sun";
  const igChartKey = sunday ? `ig:statweek:${t.date}` : `ig:chart:${t.date}`;
  const chartVideo = videoLive && !(await reelDead(db, igChartKey)) ? await rendered(db, chartKey(t.date)) : null;
  const fbChartVideo = videoLive ? await rendered(db, chartKey(t.date)) : null;
  const gameToday = await isGameDay(db, t.date).catch(() => true); // unsure = treat as a game day
  const dayAfter = Boolean(lg && lg.game_date === addDays(t.date, -1));
  // Quote Reel: 11 AM to 6 PM the day after a game, only when app_settings.quote_reel = live. Counts toward the cap.
  const quoteVideo = videoLive && lg && lg.game_date === addDays(t.date, -1) && t.hour >= 11 && t.hour < 18 && (await setting(db, "quote_reel", "preview")) === "live"
    ? await rendered(db, `quote:${lg.game_id}`) : null;
  // ---- Instagram ----
  if (lg && sinceFinal >= 60 && sinceFinal < 30 * 60) {
    ig.push({ kind: "ig_postgame", key: `ig:postgame:${lg.game_id}`, build: async () => { const d = await B.postgameData(lg); return d ? B.igPostgame(d) : null; } });
  }
  if (lg && finalVideo && sinceFinal >= 90 && sinceFinal < 30 * 60) ig.push({ kind: "ig_reel", key: `ig:reel:final:${lg.game_id}`, build: async () => reel(finalVideo, `${finalVideo.caption}\nEvery grade and the full box score: link in bio.\n\n#Raptors #WeTheNorth #NBA`) });
  if (rdVideo) ig.push({ kind: "ig_reel", key: `ig:raptordle:${t.date}`, build: async () => { const d = await B.raptordleData(db, t.date); return d ? reel(rdVideo, B.igRaptordle(d).caption) : null; } });
  else if (t.hour >= 9 && (!videoLive || t.hour >= 10)) ig.push({ kind: "ig_raptordle", key: `ig:raptordle:${t.date}`, build: async () => { const d = await B.raptordleData(db, t.date); return d ? B.igRaptordle(d) : null; } });
  if (lg && quoteVideo) ig.push({ kind: "ig_reel", key: `ig:reel:quote:${lg.game_id}`, build: async () => reel(quoteVideo, `${quoteVideo.caption}\nBox score and grades: link in bio.\n\n#Raptors #WeTheNorth #NBA`) });
  // Dec 6: the daily Take of the day image is gone from Instagram (the chart Reel took its slot).
  if (chartVideo && t.hour >= 15) ig.push({ kind: "ig_reel", key: igChartKey, build: async () => reel(chartVideo, `${chartVideo.caption}\n\nEvery Raptor's numbers, any stat: link in bio.\n\n#Raptors #WeTheNorth #NBA`) });
  else if (sunday && t.hour >= (videoLive ? 16 : 15)) ig.push({ kind: "ig_statweek", key: igChartKey, skipIfEmpty: true, build: async () => { const d = await B.statWeekData(t.date); return d ? B.igStatWeek(d) : null; } });
  if (lg && lg.game_date === addDays(t.date, -1) && t.hour >= 15) ig.push({ kind: "ig_milestone", key: `ig:milestone:${lg.game_id}`, skipIfEmpty: true, build: async () => { const d = await B.milestoneData(lg.game_id); return d ? B.igMilestone(d) : null; } });

  // ---- Facebook ----
  if (lg && sinceFinal >= 45 && sinceFinal < 30 * 60) {
    fb.push({ kind: "fb_recap", key: `fb:recap:${lg.game_id}`, build: async () => { const d = await B.postgameData(lg); return d ? B.fbRecap(d) : null; } });
  }
  if (lg && finalVideo && sinceFinal >= 75 && sinceFinal < 30 * 60) fb.push({ kind: "fb_reel", key: `fb:reel:final:${lg.game_id}`, build: async () => reel(finalVideo, `${finalVideo.caption}\nEvery grade and the full box score: ${B.fbLink(gameHref(lg), "finalreel")}`) });
  if (fbChartVideo && t.hour >= 13) fb.push({ kind: "fb_reel", key: sunday ? `fb:reel:race:${t.date}` : `fb:chart:${t.date}`, build: async () => reel(fbChartVideo, `${fbChartVideo.caption}\n\nChart any Raptor, any stat: ${B.fbLink("/stats-lab", sunday ? "statrace" : "chartreel")}`) });
  if (lg && quoteVideo) fb.push({ kind: "fb_reel", key: `fb:reel:quote:${lg.game_id}`, build: async () => reel(quoteVideo, `${quoteVideo.caption}\n\nBox score and grades: ${B.fbLink(gameHref(lg), "quotereel")}`) });
  if (next && nextDate === t.date && t.mins >= Math.max(12 * 60, tipMins - 300) && t.mins < tipMins) fb.push({ kind: "fb_gameday", key: `fb:gameday:${t.date}`, build: async () => { const d = await B.gamedayData(); return d ? B.fbGameday(d) : null; } });
  if (t.weekday === "Mon" && t.hour >= 10) fb.push({ kind: "fb_schedule", key: `fb:schedule:${t.date}`, skipIfEmpty: true, build: async () => { const d = await B.scheduleData(t.date); return d ? B.fbSchedule(d) : null; } });
  if (t.weekday === "Wed" && t.hour >= 12) fb.push({ kind: "fb_raptordle", key: `fb:raptordle:${t.date}`, build: async () => { const d = await B.fbRaptordleData(db, t.date); return d ? B.fbRaptordle(d) : null; } });
  // Take of the day: off days only (not a game day, not the day after one).
  if (!gameToday && !dayAfter && t.hour >= 17 && t.hour < 22) fb.push({ kind: "fb_take", key: `fb:take:${t.date}`, build: async () => { const tk = await todaysTake(db, t.date); return tk ? B.fbTake(tk) : null; } });

  // ---- Engagement posts (app_settings.engage_mode = live; see lib/meta/engage.ts) ----
  if ((await setting(db, "engage_mode", "off")) === "live") {
    const deco = (list: Cand[]) => list.forEach((c) => { const b = c.build; c.build = async () => E.decorate(c.kind, await b()); });
    deco(ig); deco(fb);
    if (next && nextDate === t.date && t.mins >= tipMins - 180 && t.mins < tipMins - 30)
      ig.unshift({ kind: "ig_predict", key: `ig:predict:${t.date}`, skipIfEmpty: true, build: async () => { const d = await E.predictData(); return d ? E.igPredict(d) : null; } });
    // Dec 6: the static This or That poll is gone; Wednesday's Duel chart Reel replaces it.
    if (!gameToday && (t.weekday === "Fri" || t.weekday === "Sat") && t.hour >= 19 && t.hour < 22)
      fb.push({ kind: "fb_question", key: `fb:question:${raceWeekOf(t.date)}`, build: async () => E.fbQuestion(E.questionData(t.date)) });
  }

  // ---- Instagram Stories ----
  const igs: Cand[] = [];
  if (lg && sinceFinal >= 20 && sinceFinal < 6 * 60) igs.push({ kind: "igs_final", key: `igs:final:${lg.game_id}`, build: async () => { const d = await B.postgameData(lg); return d ? B.storyOf(d) : null; } });
  if (next && nextDate === t.date && t.mins >= tipMins - 120 && t.mins < tipMins) igs.push({ kind: "igs_gameday", key: `igs:gameday:${t.date}`, build: async () => { const d = await B.gamedayData(); return d ? B.storyOf(d) : null; } });
  if (t.hour >= 9 && t.hour < 20) igs.push({ kind: "igs_raptordle", key: `igs:raptordle:${t.date}`, build: async () => { const d = await B.raptordleData(db, t.date); return d ? B.storyOf(d) : null; } });
  if (lg && lg.game_date === addDays(t.date, -1) && t.hour >= 10 && t.hour < 18) igs.push({ kind: "igs_grade", key: `igs:grade:${lg.game_id}`, skipIfEmpty: true, build: async () => { const d = await B.postgameData(lg); return d ? B.storyOf(d) : null; } });

  const until = await setting(db, "meta_launch_until", "");
  const left = until ? daysBetween(t.date, until) : -1;
  const launchDay = left >= 0 && left <= 2 && t.hour >= 9 && t.hour < 22 ? 2 - left : -1;
  for (const [platform, cands] of [["ig", ig], ["fb", fb], ["igs", igs]] as [Platform, Cand[]][]) {
    try {
      const posted = await runPlatform(db, origin, platform, cands, live, t.date, log, { cap: DAY_CAP, gap: platform === "igs" ? 0 : launchDay >= 0 ? Math.min(GAP_MIN, LAUNCH[platform][launchDay].gap) : GAP_MIN });
      if (!posted && launchDay >= 0) await runPlatform(db, origin, platform, launchCands(db, platform, t.date), live, t.date, log, { ...LAUNCH[platform][launchDay], launch: true });
    } catch (e: any) { log.push(`${platform}: crashed ${e?.message ?? e}`); }
  }
  return { mode: live ? "live" : "preview", log };
}

async function runPlatform(db: any, origin: string, platform: Platform, cands: Cand[], live: boolean, date: string, log: string[], rule: Rule): Promise<boolean> {
  // What went out (or would have, in preview) today on this platform.
  const sent = live ? ["posted"] : ["posted", "preview"];
  const { data: today } = await db.from("social_posts").select("kind, dedupe_key, posted_at, created_at, status").eq("platform", platform).in("status", sent).gte(live ? "posted_at" : "created_at", dayStartISO(date));
  const rows = (today as any[]) ?? [];
  const times = rows.map((r) => Date.parse(r.posted_at ?? r.created_at)).sort((a, b) => b - a);
  const isLaunch = (k: string) => k.endsWith("_launch");
  // Regular and launch posts have separate daily caps; the gap counts every post on the platform.
  const planned = rows.filter((r) => !isUrgent(r.kind, r.dedupe_key ?? "") && isLaunch(r.kind) === !!rule.launch).length;
  const lastAgo = times[0] ? (Date.now() - times[0]) / 60000 : Infinity;

  for (const c of cands) {
    const urgent = isUrgent(c.kind, c.key);
    if (urgent ? platform !== "igs" && lastAgo < 30 : lastAgo < rule.gap || planned >= rule.cap) continue;
    const { data: had } = await db.from("social_posts").select("*").eq("dedupe_key", c.key).maybeSingle();
    if (had && live && had.kind === "ig_reel" && c.kind !== "ig_reel" && had.status === "failed" && Number(had.attempts) >= MAX_ATTEMPTS) {
      // The Reel for this slot failed for good: the image version takes its place in the same row.
      const built = await c.build().catch(() => null);
      if (!built) continue;
      const { data: row } = await db.from("social_posts").update({ kind: c.kind, caption: built.caption, link: built.link ?? null, payload: built.payload, slides: built.slides, status: "queued", attempts: 0, error: `Reel failed ${had.attempts}x, image posted instead. Last error: ${String(had.error ?? "").slice(0, 400)}` }).eq("id", had.id).select("*").single();
      if (!row) continue;
      log.push(`${c.kind}: Reel failed, posting the image instead`);
      await publish(db, origin, row, log);
      return true;
    }
    if (had) {
      const retry = live && (had.status === "queued" || had.status === "preview" || (had.status === "failed" && Number(had.attempts) < MAX_ATTEMPTS));
      if (!retry) continue;
      await publish(db, origin, had, log);
      return true;
    }
    const built = await c.build().catch((e: any) => { log.push(`${c.kind}: build failed ${e?.message}`); return null; });
    if (!built) {
      if (c.skipIfEmpty) await db.from("social_posts").insert({ platform, kind: c.kind, dedupe_key: c.key, status: "skipped", caption: "", payload: {}, slides: 0 });
      log.push(`${c.kind}: nothing to post`);
      continue;
    }
    const { data: row, error } = await db.from("social_posts").insert({
      platform, kind: c.kind, dedupe_key: c.key, caption: built.caption, link: built.link ?? null, payload: built.payload, slides: built.slides,
      status: live ? "queued" : "preview",
    }).select("*").single();
    if (error) { log.push(`${c.kind}: ${error.message}`); continue; }
    if (live) await publish(db, origin, row, log);
    else log.push(`${c.kind}: saved as preview`);
    return true; // one post per platform per run
  }
  return false;
}

async function reelDead(db: any, key: string) {
  const { data } = await db.from("social_posts").select("kind, status, attempts").eq("dedupe_key", key).maybeSingle();
  return (data as any)?.kind === "ig_reel" && (data as any).status === "failed" && Number((data as any).attempts) >= MAX_ATTEMPTS;
}

export const imageUrls = (origin: string, row: any) => Array.from({ length: Math.max(1, Number(row.slides) || 1) }, (_, i) => `${origin}/api/social/img/${row.id}/${i}`);

async function publish(db: any, origin: string, row: any, log: string[]) {
  const attempts = Number(row.attempts ?? 0) + 1;
  try {
    if (row.payload?.video) {
      const r = await publishReel(db, origin, row, log);
      if (!r) return; // Instagram is still processing it: the next run publishes it
      await db.from("social_posts").update({ status: "posted", posted_at: new Date().toISOString(), remote_id: r.id, permalink: r.permalink, attempts, error: null }).eq("id", row.id);
      log.push(`${row.kind}: posted reel ${r.id}`);
      return;
    }
    const imgs = imageUrls(origin, row);
    const r = row.platform === "ig" ? await igPublish(imgs, row.caption, row.payload?.poll) : row.platform === "igs" ? await igStoryPublish(imgs[0]) : await fbPublish(imgs[0], row.caption);
    // Keep a note when this image replaced a failed Reel, so the Reel error can still be read.
    // Keep a note when Instagram took the post but not its poll, so the stats can tell the two apart.
    const dropped = (r as any).pollDropped ? `Posted without the poll. Instagram said: ${(r as any).pollDropped}` : null;
    await db.from("social_posts").update({ status: "posted", posted_at: new Date().toISOString(), remote_id: r.id, permalink: r.permalink, attempts, error: /^Reel failed/.test(String(row.error ?? "")) ? row.error : dropped?.slice(0, 900) ?? null }).eq("id", row.id);
    log.push(`${row.kind}: posted ${r.id}${dropped ? " (without poll)" : ""}`);
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    // An image standing in for a failed Reel keeps the Reel's note in front of its own error.
    const note = /^Reel failed/.test(String(row.error ?? "")) ? String(row.error).split(" | image: ")[0] + " | image: " : "";
    await db.from("social_posts").update({ status: "failed", attempts, error: (note + msg).slice(0, 900) }).eq("id", row.id);
    log.push(`${row.kind}: failed (${attempts}/${MAX_ATTEMPTS}) ${msg}`);
    const auth = e instanceof MetaError && e.auth;
    if ((auth && attempts === 1) || attempts >= MAX_ATTEMPTS) {
      const where = row.platform === "fb" ? "Facebook" : row.platform === "igs" ? "Instagram Story" : "Instagram";
      await notify(
        `${where} post failed: ${B.KIND_META[row.kind as Kind]?.name ?? row.kind}`,
        `The ${where} post "${row.dedupe_key}" failed (attempt ${attempts} of ${MAX_ATTEMPTS}).\n\nError: ${msg}\n\n` +
          (auth ? "This looks like a token or permission problem. Check the Meta token in Vercel (META_ACCESS_TOKEN) and the system user's access to the Page and Instagram account. Nothing else will post on this platform until it works.\n\n" : "") +
          `To stop all Instagram and Facebook posting, set app_settings.meta_mode to off.`,
        "meta",
      ).catch(() => null);
    }
  }
}

// One take a day, written once: Instagram's noon post and Facebook's 5 PM post use the two
// versions from the same write-up (so they never repeat each other word for word).
async function todaysTake(db: any, date: string) {
  const { data } = await db.from("social_posts").select("payload").in("kind", ["ig_take", "fb_take"]).like("dedupe_key", `%:take:${date}`).limit(1).maybeSingle();
  if ((data as any)?.payload?.fb) return (data as any).payload;
  return buildTake(db, date);
}

// Reels: Facebook in one go; Instagram in two runs if it needs time to process the video.
async function publishReel(db: any, origin: string, row: any, log: string[]) {
  const url = `${origin}/api/social/video/${row.payload.video}`;
  if (row.platform === "fb") return fbReelPublish(url, row.caption);
  let container = row.payload.container as string | undefined;
  if (!container) {
    const trial = (await setting(db, "ig_trial_reels", "off")) === "on";
    container = await igReelStart(url, row.caption, trial);
    await db.from("social_posts").update({ status: "queued", payload: { ...row.payload, container } }).eq("id", row.id);
  }
  const r = await igReelFinish(container).catch(async (e) => {
    // A container that errored can't be reused: the retry starts a fresh one.
    await db.from("social_posts").update({ payload: { ...row.payload, container: null } }).eq("id", row.id);
    throw e;
  });
  if (!r) log.push(`${row.kind}: Instagram still processing the video`);
  return r;
}
