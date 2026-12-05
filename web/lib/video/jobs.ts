/* eslint-disable @typescript-eslint/no-explicit-any */
// Video Reels: what to render, and whether it's ready.
//
// The site queues a job (social_videos) with the props for one Remotion composition in video/.
// The "Render videos" GitHub workflow polls /api/social/videos/queue, renders each job and uploads
// <file> to the repo's "videos" release. checkRendered() notices the file and marks the job rendered.
// Meta pulls the MP4 from /api/social/video/<file> (our domain); X uploads it from the release.
// Nothing here posts: lib/meta/run.ts and lib/poster.ts decide when a rendered video goes out.
//
// Switch: app_settings.video_mode  off | preview (queue + render only) | live (also post)
import { setting } from "../feed";
import { etNow } from "../cadence";
import { currentSeason } from "../nba";
import * as B from "../meta/build";
import { quoteJob } from "./quote";

export const RELEASE = "https://github.com/ahmeda121291/purpledinos/releases/download/videos";
export const releaseUrl = (file: string) => `${RELEASE}/${file}`;
export const videoMode = (db: any) => setting(db, "video_mode", "off");

const addDays = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const comma = (n: number) => n.toLocaleString("en-US");

async function queue(db: any, key: string, comp: string, props: any, caption = "") {
  const file = `${key.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.mp4`;
  const { error } = await db.from("social_videos").insert({ key, comp, file, props, caption });
  return error ? null : file;
}

/** The rendered video for a key, or null (not queued, still rendering, or failed). */
export async function rendered(db: any, key: string): Promise<{ file: string; url: string; caption: string } | null> {
  const { data } = await db.from("social_videos").select("file, caption, status").eq("key", key).maybeSingle();
  return data && data.status === "rendered" ? { file: data.file, url: releaseUrl(data.file), caption: data.caption } : null;
}

/** Called from the poster cron: queue what the cadence will need soon, and pick up finished renders. */
export async function runVideos(db: any) {
  const log: string[] = [];
  const mode = await videoMode(db);
  if (mode !== "preview" && mode !== "live") return ["video: off"];
  const t = etNow();
  const tries: [string, () => Promise<string | null>][] = [];

  // Raptordle clue Reel for this morning's 9:00 posts (yesterday's answer + a real solve path).
  if (t.mins >= 30) tries.push([`raptordle:${t.date}`, () => raptordleJob(db, t.date)]);
  // Final Reel as soon as the game page has grades.
  const { data: lg } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home").order("game_date", { ascending: false }).limit(1).maybeSingle();
  if (lg && lg.game_date >= addDays(t.date, -1)) tries.push([`final:${lg.game_id}`, () => finalJob(db, lg)]);
  // Quote Reel: the morning after, 8:30 to 10:30, from what the beat writers posted overnight (app_settings.quote_reel).
  if (lg && lg.game_date === addDays(t.date, -1) && t.mins >= 8 * 60 + 30 && t.mins < 10 * 60 + 30 && (await setting(db, "quote_reel", "preview")) !== "off")
    tries.push([`quote:${lg.game_id}`, () => quoteJob(db, lg, (k, c, p, cap) => queue(db, k, c, p, cap))]);
  // Stat race: rendered the day before it's used (Thursday on X, Sunday on Instagram and Facebook).
  if (t.weekday === "Wed" || t.weekday === "Thu" || t.weekday === "Sat" || t.weekday === "Sun") tries.push([`race:${raceWeek(t.date)}`, () => raceJob(db, t.date)]);

  for (const [key, make] of tries) {
    const { data: had } = await db.from("social_videos").select("id").eq("key", key).maybeSingle();
    if (had) continue;
    const file = await make().catch((e: any) => { log.push(`video ${key}: ${e?.message ?? e}`); return null; });
    if (file) log.push(`video ${key}: queued`);
  }
  log.push(...(await checkRendered(db)));
  return log;
}

/** Queued jobs whose MP4 is now in the release get marked rendered; jobs stuck for 3 hours fail. */
export async function checkRendered(db: any) {
  const out: string[] = [];
  const { data } = await db.from("social_videos").select("id, key, file, created_at").eq("status", "queued").order("created_at").limit(10);
  for (const j of (data as any[]) ?? []) {
    const r = await fetch(releaseUrl(j.file), { method: "HEAD", redirect: "manual", cache: "no-store" }).catch(() => null);
    if (r && (r.status === 302 || r.status === 200)) {
      await db.from("social_videos").update({ status: "rendered", rendered_at: new Date().toISOString() }).eq("id", j.id);
      out.push(`video ${j.key}: rendered`);
    } else if (Date.now() - Date.parse(j.created_at) > 3 * 3600000) {
      await db.from("social_videos").update({ status: "failed", error: "not rendered within 3 hours" }).eq("id", j.id);
      out.push(`video ${j.key}: gave up`);
    }
  }
  return out;
}

/* ---------- jobs ---------- */
async function raptordleJob(db: any, today: string) {
  const yday = addDays(today, -1);
  const [{ data: t }, { data: y }] = await Promise.all([
    db.from("raptordle_days").select("puzzle_no").eq("day", today).maybeSingle(),
    db.from("raptordle_days").select("puzzle_no, player_id").eq("day", yday).maybeSingle(),
  ]);
  if (!t || !y) return null;
  const cols = "player_id, full_name, debut, seasons, gp, ppg, rpg, apg";
  const { data: ans } = await db.from("raptordle_players").select(cols).eq("player_id", y.player_id).maybeSingle();
  if (!ans) return null;
  // A real solve from yesterday: 3 to 6 guesses, the most common length first. Shown without names.
  const { data: plays } = await db.from("raptordle_plays").select("guesses").eq("day", yday).eq("solved", true).limit(300);
  const paths = ((plays as any[]) ?? []).map((p) => (p.guesses as string[]).map(String)).filter((g) => g.length >= 3 && g.length <= 6);
  const byLen = [4, 5, 3, 6].map((n) => paths.filter((g) => g.length === n)).find((g) => g.length);
  let ids = byLen?.[0] ?? null;
  if (!ids) {
    // Nobody solved it in 3-6: an example path of three other Raptors from the same era, then the answer.
    const { data: near } = await db.from("raptordle_players").select("player_id").neq("player_id", y.player_id).gte("debut", Number(ans.debut) - 4).lte("debut", Number(ans.debut) + 4).limit(40);
    const pool = ((near as any[]) ?? []).map((r) => String(r.player_id));
    const seed = Number(y.puzzle_no) || 1;
    ids = [0, 1, 2].map((i) => pool[(seed * 7 + i * 13) % Math.max(1, pool.length)]).filter(Boolean);
    ids = [...new Set(ids)].concat(String(y.player_id));
  }
  const { data: rows } = await db.from("raptordle_players").select(cols).in("player_id", ids.map(Number));
  const byId = new Map(((rows as any[]) ?? []).map((r) => [String(r.player_id), r]));
  const P = (r: any) => ({ name: r.full_name, debut: Number(r.debut), seasons: Number(r.seasons), gp: Number(r.gp), ppg: Number(r.ppg), rpg: Number(r.rpg), apg: Number(r.apg) });
  const guesses = ids.map((id) => byId.get(String(id))).filter(Boolean).map(P);
  if (guesses.length < 2 || guesses[guesses.length - 1].name !== ans.full_name) return null;
  const props = { no: Number(y.puzzle_no), today: Number(t.puzzle_no), answer: P(ans), guesses };
  return queue(db, `raptordle:${today}`, "raptordle", props);
}

async function finalJob(db: any, lg: any) {
  const d: any = await B.postgameData(lg);
  if (!d) return null; // grades not in yet: try again next run
  // Field goals, plus the stat that most went the way of the result.
  const rows = (d.team as any[]) ?? [];
  const fg = rows.find((r) => r[0] === "Field goals");
  const want = d.won ? 1 : -1;
  const val = (v: string) => { const m = String(v).match(/^(\d+)\/(\d+)$/); return m ? +m[1] : parseFloat(v) || 0; };
  const gap = (r: any[]) => Math.abs(val(r[1]) - val(r[2])) / Math.max(1, val(r[1]), val(r[2]));
  const other = rows.filter((r) => r[0] !== "Field goals" && r[3] === want).sort((a, b) => gap(b) - gap(a))[0] ?? rows.find((r) => r[0] !== "Field goals");
  const deciders = [fg, other].filter(Boolean).map((r: any[]) => [r[0], r[1], r[2], r[3]]);
  const props = { date: d.date, dateLong: d.dateLong, opp: d.opp, home: d.home, won: d.won, us: d.us, them: d.them, record: d.record,
    streak: d.streak, venue: d.venue ?? "", top: d.top, deciders };
  const t = d.top[0];
  const caption = [
    `${d.won ? "Raptors win" : "Raptors lose"} ${d.us}-${d.them} ${d.home ? "vs" : "at"} the ${d.opp}. ${d.record} on the season.`,
    `Top grade from the Lab: ${t.name}, ${t.lab} (${t.pts} pts, ${t.reb} reb, ${t.ast} ast).`,
  ].join("\n");
  return queue(db, `final:${lg.game_id}`, "final", props, caption);
}

// The race rotates weekly; Thursday (X) and Sunday (Instagram, Facebook) share one render per week.
const STATS = [
  { stat: "pts", title: "Most points as a Raptor", unit: "points" },
  { stat: "reb", title: "Most rebounds as a Raptor", unit: "rebounds" },
  { stat: "ast", title: "Most assists as a Raptor", unit: "assists" },
  { stat: "fg3m", title: "Most threes as a Raptor", unit: "threes" },
  { stat: "stl", title: "Most steals as a Raptor", unit: "steals" },
  { stat: "blk", title: "Most blocks as a Raptor", unit: "blocks" },
  { stat: "gp", title: "Most games as a Raptor", unit: "games" },
];
// Week label = the Monday of that Toronto week.
export const raceWeek = (date: string) => { const d = new Date(date + "T12:00:00Z"); return addDays(date, -((d.getUTCDay() + 6) % 7)); };
const raceStat = (date: string) => STATS[Math.floor(Date.parse(raceWeek(date) + "T12:00:00Z") / (7 * 86400000)) % STATS.length];

async function raceJob(db: any, date: string) {
  const s = raceStat(date);
  const { data, error } = await db.rpc("video_race", { p_stat: s.stat });
  if (error) throw new Error(error.message);
  const rows = (data as any[]) ?? [];
  if (!rows.length) return null;
  const seasons = [...new Set(rows.map((r) => String(r.season_id)))].sort();
  const cum: Record<string, Record<string, number>> = {};
  for (const r of rows) (cum[r.season_id] ??= {})[r.full_name] = Number(r.cum);
  const last = seasons[seasons.length - 1];
  const final = Object.entries(cum[last]).sort((a, b) => b[1] - a[1]);
  // Highlight the best-placed player who has played for Toronto this season.
  const { data: cur } = await db.from("v_player_games").select("full_name").eq("season_id", currentSeason()).limit(1000);
  const now = new Set(((cur as any[]) ?? []).map((r) => r.full_name));
  const hiIdx = final.findIndex(([n]) => now.has(n));
  const highlight = hiIdx >= 0 ? final[hiIdx][0] : final[0][0];
  const end = [`${final[0][0]} leads with ${comma(final[0][1])}.`];
  if (hiIdx > 0) end.push(`${highlight} is ${ordinal(hiIdx + 1)}. Next: ${final[hiIdx - 1][0]}, ${comma(final[hiIdx - 1][1] - final[hiIdx][1])} ${s.unit} ahead.`);
  else if (hiIdx === 0) end.push(`${highlight} is on top, ${comma(final[0][1] - final[1][1])} ${s.unit} clear.`);
  const props = { title: s.title, sub: `Regular season, ${seasons[0].slice(0, 4)} to today`, unit: s.unit, highlight, seasons, cum, end };
  const caption = `${s.title}, season by season. ${end.join(" ")}`;
  return queue(db, `race:${raceWeek(date)}`, "race", props, caption);
}
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4] ?? "th"}`;
