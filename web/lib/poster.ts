/* eslint-disable @typescript-eslint/no-explicit-any */
import { CardType, getCard } from "./cards";
import { getNextGame, getRecentFinal } from "./feeds";
import { fastSync } from "./sync";
import { xPost, xUploadImage, xUploadVideo } from "./x";
import { rendered, videoMode } from "./video/jobs";
import { chartKey, chartName } from "./video/charts";
import { playerHref, utm } from "./slug";
import { warmLinkCard } from "./linkCard";
import { overUnder, careerHighs } from "./social";
import { monthSpendAll, setting } from "./feed";
import { canPost, lastOriginalAt, etNow } from "./cadence";
import { LAUNCH as RAPTORDLE_LAUNCH } from "./raptordle";

const TZ = "America/Toronto";
function torontoNow() {
  const d = new Date();
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", weekday: "short", hourCycle: "h23" })
      .formatToParts(d).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour), weekday: parts.weekday as string };
}

// How close a Record Watch chase must be before it's worth a post.
const RECORD_THRESHOLD: Record<string, number> = { points: 30, rebounds: 12, assists: 12, steals: 4, blocks: 4, threes: 5, games: 3 };

// "chart" is the Chart Reel of the day (lib/video/charts.ts): a video post with no card behind it.
type PostType = CardType | "chart";
type Candidate = { type: PostType; key: string; check?: (card: any) => string | null };

// X charges $0.20 for a post with a link (vs $0.015), so only one link reply a day,
// on the post most likely to get clicks. Every card already shows purpledinos.ca.
const LINK_PRIORITY: Partial<Record<PostType, number>> = { chart: 2, raptordle: 1, gameday: 1, gradesopen: 1, grades: 1, growth: 2, tracker: 2, record: 3, reveal: 4 };
function linkReply(type: PostType, card: any): string | null {
  switch (type) {
    case "chart": return `Chart any Raptor, any stat 👇\n${utm("/stats-lab", "chart")}`;
    case "gameday": return card.data?.preview ? `The full preview: the one number, the Lab's three calls, and 30 years of history 👇\n${utm(`/preview/${card.data.preview.date}`, "preview")}` : null;
    case "gradesopen": return `Grade every Raptor here. Results drop tomorrow at noon 👇\n${utm("/grades", "gradesopen")}`;
    case "raptordle": return `Play today's Raptordle 👇\n${utm("/raptordle", "raptordle")}`;
    case "rdweek": return `This week's board is wide open 👇\n${utm("/raptordle", "rdweek")}`;
    case "grades": return card.data?.game?.game_id ? `Grade them yourself and get your own report card 👇\n${utm(`/grades/${card.data.game.game_id}`, "grades")}` : null;
    case "record": return `${card.data.lead.full_name}'s full Raptors résumé 👇\n${utm(playerHref(card.data.lead.full_name), "record")}`;
    case "tracker": return `Every Raptors season ranked, any stat 👇\n${utm("/stats-lab?tab=best", "tracker")}`;
    case "growth": return `Chart any Raptor's career, any stat 👇\n${utm("/stats-lab?tab=progress", "growth")}`;
    case "reveal": return `More rabbit holes like this 👇\n${utm("/stats-lab", "trivia")}`;
    default: return null;
  }
}
const COST = { post: 0.015, link: 0.2 };
/** Whole sentences only, up to X's 280 characters. */
const fit280 = (text: string) => {
  if (text.length <= 280) return text;
  let out = "";
  for (const s of text.match(/[^.!?]+[.!?]+\s*/g) ?? [text]) { if ((out + s).trim().length > 280) break; out += s; }
  return (out.trim() || text.slice(0, 279)).trim();
};

const monthSpend = (db: any) => monthSpendAll(db);
async function budget(db: any) {
  const { data } = await db.from("app_settings").select("value").eq("key", "x_budget_month").maybeSingle();
  return Number(data?.value ?? 20) || 20;
}
async function linkUsedToday(db: any, date: string) {
  // The preview link on the Game Day post has its own allowance; this counts everything else.
  const { data } = await db.from("x_posts").select("id").gte("created_at", `${date}T05:00:00Z`).eq("payload->>linked", "true").not("post_type", "in", "(gameday,raptordle)").limit(1);
  return Boolean(data?.length);
}

const MAX_ATTEMPTS = 3;
async function existing(db: any, key: string) {
  const { data } = await db.from("x_posts").select("id, status, attempts, caption, image_url, post_type, payload").eq("dedupe_key", key).maybeSingle();
  return data as any;
}
// Skip a key if it was already made, unless it failed and still has retries left (live mode only).
const done = (row: any, mode: string) => row && !(mode === "live" && row.status === "failed" && Number(row.attempts) < MAX_ATTEMPTS);

export async function publish(db: any, row: any, log: string[], opts: { allowLink: boolean }) {
  const attempts = Number(row.attempts ?? 0) + 1;
  const p = row.payload ?? {};
  let cost = 0;
  try {
    let mediaIds: string[] | undefined;
    // A rendered Reel replaces the card image; if the video upload fails, the card goes instead.
    if (p.video) {
      try {
        const v = await fetch(p.video, { cache: "no-store", redirect: "follow" });
        if (!v.ok) throw new Error(`video file ${v.status}`);
        mediaIds = [await xUploadVideo(await v.arrayBuffer())];
      } catch (e: any) {
        // A Chart Reel has no card to fall back on: fail, so the next run retries the video.
        if (!row.image_url) throw e;
        log.push(`${row.post_type}: video failed, posting the card (${String(e?.message ?? e).slice(0, 120)})`);
      }
    }
    if (!mediaIds && row.image_url) {
      const img = await fetch(row.image_url, { cache: "no-store", redirect: "follow" });
      if (!img.ok) throw new Error(`card image ${img.status}`);
      mediaIds = [await xUploadImage(await img.arrayBuffer())];
    }
    // A text-only post can carry its own poll (trivia); image posts get the poll as a reply.
    const ownPoll = !row.image_url && p.poll ? p.poll : undefined;
    const posted = await xPost(row.caption, mediaIds, p.reply_to ?? undefined, ownPoll);
    cost += COST.post;
    const update: any = { status: "posted", posted_at: new Date().toISOString(), x_post_id: posted.id, attempts, error: null };
    if (row.image_url && p.poll && p.pollText) {
      const pr = await xPost(p.pollText, undefined, posted.id, p.poll).catch((e: any) => { log.push(`poll failed: ${e?.message}`); return null; });
      if (pr) { update.poll_post_id = pr.id; cost += COST.post; }
    }
    const link = opts.allowLink ? linkReply(row.post_type, { data: p }) : null;
    if (link) {
      // Draw and cache the page's preview image first, so X's card fetch doesn't land on a cold image.
      const url = link.match(/https?:\/\/\S+/)?.[0];
      if (url) { const w = await warmLinkCard(url); log.push(`link card: ${w.ok ? "ready" : "NOT ready"}, ${w.note}`); }
      const r = await xPost(link, undefined, posted.id).catch((e: any) => { log.push(`reply failed: ${e?.message}`); return null; });
      if (r) { update.reply_post_id = r.id; update.payload = { ...p, linked: true }; cost += COST.link; }
    }
    update.cost = cost;
    await db.from("x_posts").update(update).eq("id", row.id);
    log.push(`${row.post_type}: posted ${posted.id} ($${cost.toFixed(3)})`);
  } catch (e: any) {
    await db.from("x_posts").update({ status: "failed", attempts, error: String(e?.message ?? e), cost }).eq("id", row.id);
    log.push(`${row.post_type}: failed (${attempts}/${MAX_ATTEMPTS}) ${e?.message}`);
  }
}

export async function runPoster(db: any, origin: string) {
  const { data: modeRow } = await db.from("app_settings").select("value").eq("key", "posting_mode").maybeSingle();
  const mode = modeRow?.value === "live" ? "live" : "preview";
  const t = torontoNow();
  const log: string[] = [];
  const cands: Candidate[] = [];

  // Spend guard: over 80% of the monthly budget means no link replies; over 100% means game posts only.
  const [spent, cap] = await Promise.all([monthSpend(db), budget(db)]);
  const tight = spent >= cap * 0.8, broke = spent >= cap;
  if (broke) log.push(`budget: $${spent.toFixed(2)} of $${cap} spent, game posts only`);

  // Final: within ~10h of the buzzer. Pull the game first if the nightly job hasn't yet.
  const fin = await getRecentFinal();
  if (fin) {
    const { data: g } = await db.from("games").select("game_id, game_date").order("game_date", { ascending: false }).limit(1).maybeSingle();
    if (!g || g.game_date < fin.dateET) {
      log.push("final: filing the game");
      log.push(...(await fastSync(db).catch((e: any) => [`sync failed: ${e?.message}`])));
    }
    const { data: g2 } = await db.from("games").select("game_id, game_date").order("game_date", { ascending: false }).limit(1).maybeSingle();
    if (g2 && g2.game_date === fin.dateET) cands.push({ type: "final", key: `final:${g2.game_id}` });
    else log.push("final: game not in database yet");
  }

  // Grades are open: a standalone call to vote, 30 min to 6 h after the Final went out.
  const { data: fp } = await db.from("x_posts").select("dedupe_key, created_at, posted_at, status").like("dedupe_key", "final:%").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (fp && fp.status !== "failed") {
    const age = Date.now() - Date.parse(fp.posted_at ?? fp.created_at);
    if (age >= 45 * 60000 && age < 6 * 3600000) cands.push({ type: "gradesopen", key: `gradesopen:${String(fp.dedupe_key).slice(6)}` });
  }

  const next = await getNextGame();
  // A game that already went final today still makes today a game day.
  const gameToday = Boolean(next && new Date(next.tipISO).toLocaleDateString("en-CA", { timeZone: TZ }) === t.date) || Boolean(fin && fin.dateET === t.date);
  // Game Day goes out about 6 hours before tip (never before 10), after the morning Vibe Check.
  const now = etNow();
  const tipMins = next ? (() => { const d = new Date(next.tipISO); const h = Number(d.toLocaleString("en-CA", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" })); return h * 60 + d.getMinutes(); })() : 19 * 60;
  if (gameToday && now.mins >= Math.max(600, tipMins - 360)) cands.push({ type: "gameday", key: `gameday:${t.date}` });

  // Jurassic Park Grades: noon the day after a game (fans vote overnight).
  const { data: lg } = await db.from("games").select("game_id, game_date").order("game_date", { ascending: false }).limit(1).maybeSingle();
  const afterGame = Boolean(lg && lg.game_date < t.date && (Date.parse(t.date) - Date.parse(lg.game_date)) <= 86400000);
  if (t.hour >= 12 && lg && lg.game_date < t.date && (Date.parse(t.date) - Date.parse(lg.game_date)) <= 2 * 86400000)
    cands.push({ type: "grades", key: `grades:${lg.game_id}` });

  // Raptordle: every morning from 9, the new puzzle plus yesterday's answer and shout-outs.
  if (t.hour >= 9 && t.date >= RAPTORDLE_LAUNCH) cands.push({ type: "raptordle", key: `raptordle:${t.date}` });
  // Mondays at noon: last week's Raptordle leaders (skipped until at least three people are ranked).
  if (t.weekday === "Mon" && t.hour >= 12) cands.push({ type: "rdweek", key: `rdweek:${t.date}` });

  // The Company: the morning after a game, when someone did something rare in franchise history.
  if (t.hour >= 9 && t.hour < 14 && (await setting(db, "company_mode", "off")) === "live") cands.push({ type: "company", key: "", check: (card) => `company:${card.data.game_id}` });

  // Dec 2026 cadence. Normal day: Raptordle, Vibe Check, one evening post. Game day: Raptordle, Game Day,
  // halftime, Final, Grades Are Open. Day after a game: Raptordle, Jurassic Park Grades (+ The Company if rare).
  const dayAfter = afterGame && !gameToday;
  const quietDay = !gameToday && !dayAfter;

  // Vibe Check: as soon as today's reading exists (8:30, moved from 10:30 for the daily email): the morning post, on quiet days only.
  if (quietDay && now.mins >= 510) cands.push({ type: "vibes", key: `vibes:${t.date}` });

  // Chart Reel (Dec 6): Tuesday, Thursday and Sunday evenings from 19:00, any day that isn't a game day.
  // It goes first, so on quiet days it takes the evening slot from the weekly series and the filler below.
  if (!gameToday && t.hour >= 19 && ["Tue", "Thu", "Sun"].includes(t.weekday) && (await videoMode(db)) === "live")
    cands.push({ type: "chart", key: `chart:x:${t.date}` });

  // One evening slot from 19:00 on quiet days: that day's weekly series, else Record Watch, else On This Day.
  const evening = quietDay && t.hour >= 19;
  // Weekly series (one evergreen post a day).
  const wk = Math.floor(Date.parse(t.date) / (7 * 86400000));
  if (evening && t.weekday === "Mon") cands.push({ type: "report", key: `report:${t.date}` });
  if (evening && t.weekday === "Tue") cands.push({ type: "timemachine", key: `timemachine:${t.date}` });
  if (evening && t.weekday === "Wed") cands.push({ type: "lineup", key: `lineup:${t.date}` });
  if (evening && t.weekday === "Thu") {
    const first: CardType = wk % 2 ? "growth" : "tracker", second: CardType = wk % 2 ? "tracker" : "growth";
    cands.push({ type: first, key: `thu:${t.date}` }, { type: second, key: `thu:${t.date}` });
  }
  if (evening && t.weekday === "Fri") cands.push({ type: "legends", key: `legends:${t.date}` });
  if (evening && t.weekday === "Sat") cands.push({ type: "trivia", key: `trivia:${t.date}` });
  if (evening && t.weekday === "Sun") cands.push({ type: "reveal", key: `reveal:${t.date}` });

  if (evening) {
    const { count } = await db.from("x_posts").select("id", { count: "exact", head: true }).eq("post_type", "record").gte("created_at", `${t.date}T00:00:00-05:00`);
    if (!count) cands.push({
      type: "record", key: "",
      check: (card) => {
        const r = card.data.lead;
        if (Number(r.gap) > (RECORD_THRESHOLD[r.category] ?? 0)) return null;
        return `record:${r.full_name}:${r.category}:${r.next_name}`;
      },
    });
  }
  // On This Day fills the evening slot when nothing else did (the daily cap stops a second evening post).
  if (evening) cands.push({ type: "onthisday", key: `onthisday:${t.date}` });

  const CORE = new Set<PostType>(["gameday", "final", "gradesopen", "grades"]);
  const linkFree = !tight && !(await linkUsedToday(db, t.date));
  // On game days the one link is saved for Grades Are Open; other days the first eligible post gets it.
  const gameWindow = gameToday || Boolean(fin) || cands.some((c) => c.type === "gradesopen");
  // Game Day and the daily Raptordle post each get their own link; everything else shares one a day.
  const allowLink = (type: PostType) => type === "gameday" || type === "raptordle" ? !tight : linkFree && Boolean(LINK_PRIORITY[type]) && (type === "gradesopen" || type === "grades" || !gameWindow);

  // Spacing (lib/cadence): 90+ minutes between our posts and a daily cap. The Final is news and
  // skips the line; Grades Are Open only needs 45 minutes of air after whatever went before.
  const gate = await canPost(db, { gameDay: gameToday });
  const lastAt = await lastOriginalAt(db);
  const clear45 = !lastAt || Date.now() - lastAt >= 45 * 60000;
  // The Sunday trivia reveal is a reply to Saturday's post: it only needs 45 minutes of air, never the daily cap.
  // Only when Saturday's trivia actually went out; otherwise it would be a standalone post and takes the normal gate.
  let revealParent: string | null = null; // Saturday's trivia post, looked up once and used for the reply itself
  if (cands.some((c) => c.type === "reveal")) {
    const sat = new Date(Date.parse(t.date) - 86400000).toISOString().slice(0, 10);
    const { data: tv } = await db.from("x_posts").select("x_post_id").eq("dedupe_key", `trivia:${sat}`).maybeSingle();
    revealParent = (tv as any)?.x_post_id ?? null;
  }
  const revealThreaded = Boolean(revealParent);
  const allowedNow = (type: PostType) => type === "final" ? true : type === "gradesopen" || (type === "reveal" && revealThreaded) ? clear45 : gate.ok;
  if (!gate.ok) log.push(`spacing: ${gate.reason}`);

  // One post per run, in priority order, so the feed never gets dumped all at once.
  for (const c of cands) {
    if (broke && !CORE.has(c.type)) continue;
    if (!allowedNow(c.type)) continue;
    if (c.key) {
      const row = await existing(db, c.key);
      if (done(row, mode)) continue;
      if (row) {
        // A saved reveal without a reply target is a standalone post: it takes the normal gate.
        if (c.type === "reveal" && !row.payload?.reply_to && !gate.ok) continue;
        await publish(db, row, log, { allowLink: allowLink(c.type) }); break; // retry a failed live post
      }
    }
    if (c.type === "chart") {
      const v = await rendered(db, chartKey(t.date)).catch(() => null);
      if (!v) { log.push("chart: video not rendered yet"); continue; }
      const { data: row, error } = await db.from("x_posts").insert({
        post_type: "chart", payload: { video: v.url, chart: chartName(t.date) }, caption: fit280(v.caption), image_url: null,
        status: mode === "live" ? "queued" : "preview", dedupe_key: c.key, scheduled_for: new Date().toISOString(),
      }).select("id, caption, image_url, post_type, payload, attempts").single();
      if (error) { log.push(`chart: ${error.message}`); continue; }
      if (mode === "live") await publish(db, row, log, { allowLink: allowLink("chart") });
      else log.push("chart: added to preview");
      break;
    }
    const card = await getCard(c.type).catch(() => null);
    if (!card) { log.push(`${c.type}: no data`); continue; }
    const key = c.check ? c.check(card) : c.key;
    if (!key) { log.push(`${c.type}: below threshold`); continue; }
    if (c.check) {
      const row = await existing(db, key);
      if (done(row, mode)) continue;
      if (row) { await publish(db, row, log, { allowLink: allowLink(c.type) }); break; }
    }

    // Extras: polls, over/under, career highs, trivia threading.
    const payload: any = { ...card.data };
    let caption = card.caption;
    if (card.poll) { payload.poll = card.poll; if (card.pollText) payload.pollText = card.pollText; }
    if (c.type === "gameday") {
      const ou = await overUnder().catch(() => null);
      if (ou) { payload.ou = { player: ou.player, line: ou.line }; payload.poll = ou.poll; payload.pollText = ou.text; }
    }
    if (c.type === "final") {
      const gid = key.slice(6);
      const { data: g } = await db.from("games").select("game_date").eq("game_id", gid).maybeSingle();
      const { data: gd } = g ? await db.from("x_posts").select("payload").eq("dedupe_key", `gameday:${g.game_date}`).maybeSingle() : { data: null };
      const ou = (gd as any)?.payload?.ou;
      if (ou) {
        const { data: b } = await db.from("v_player_games").select("pts").eq("game_id", gid).eq("full_name", ou.player).maybeSingle();
        if (b) caption += ` O/U: ${ou.player.split(" ").pop()} had ${b.pts} (line ${ou.line}) ${Number(b.pts) > ou.line ? "✅ over" : "❌ under"}.`;
      }
      const highs = await careerHighs(gid).catch(() => [] as string[]);
      if (highs.length) caption += ` 🔥 Raptors career high: ${highs.join(", ")}.`;
    }
    if (c.type === "reveal" && revealParent) payload.reply_to = revealParent;

    // One tag on game-night posts so they show up in the live #WeTheNorth feed.
    if (["gameday", "final", "gradesopen"].includes(c.type) && !/#WeTheNorth/i.test(caption) && caption.length <= 266) caption += " #WeTheNorth";
    // Video slots (app_settings.video_mode = live): Raptordle at 9 and Grades the day after a game (the
    // Final Reel). The stat race moved to the Chart Reel slot above (Dec 6).
    if (["raptordle", "grades"].includes(c.type) && (await videoMode(db)) === "live") {
      const vkey = c.type === "raptordle" ? `raptordle:${t.date}` : `final:${key.slice(7)}`;
      const v = await rendered(db, vkey).catch(() => null);
      if (v) payload.video = v.url;
    }
    const image_url = c.type === "trivia" ? null : card.image ?? `${origin}/api/card/${c.type}?v=${Date.now()}`;
    const { data: row, error } = await db.from("x_posts").insert({
      post_type: c.type, payload, caption, image_url,
      status: mode === "live" ? "queued" : "preview", dedupe_key: key, scheduled_for: new Date().toISOString(),
    }).select("id, caption, image_url, post_type, payload, attempts").single();
    if (error) { log.push(`${c.type}: ${error.message}`); continue; }

    if (mode === "live") await publish(db, row, log, { allowLink: allowLink(c.type) });
    else log.push(`${c.type}: added to preview${payload.poll ? " (with poll)" : ""}`);
    break;
  }
  return { mode, toronto: t, log };
}
