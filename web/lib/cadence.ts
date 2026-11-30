/* eslint-disable @typescript-eslint/no-explicit-any */
// One set of spacing rules for everything @PurpleDinosTO puts on the timeline.
// Every job that posts (poster, 6ix Pack, Fan Diagnosis promos, reposts) asks here first,
// so two jobs can never land on top of each other.
//
//  - Originals: at least 90 minutes apart, at most 3 a day (5 on game days).
//    The Final skips the queue (it's news); Grades Are Open needs 45 minutes after anything.
//  - Reposts: at most 2 a day across writers and highlights, 45+ minutes apart,
//    and never within 30 minutes of one of our own posts.
const TZ = "America/Toronto";
// Dec 2026 cadence (approved by Ahmed): ~3 originals on a normal day, 5 on game days, 2 reposts.
export const RULES = { gapMin: 90, capDay: 3, capGameDay: 5, repostCap: 2, repostGap: 45, repostAfterOurs: 30 };

export const etNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute), mins: Number(p.hour) * 60 + Number(p.minute), weekday: p.weekday as string };
};
const dayStartISO = (date: string) => new Date(`${date}T00:00:00-05:00`).toISOString();

export async function isGameDay(db: any, date = etNow().date) {
  const [{ data: pv }, { data: g }] = await Promise.all([
    db.from("game_previews").select("game_date").eq("game_date", date).maybeSingle(),
    db.from("games").select("game_id").eq("game_date", date).limit(1),
  ]);
  return Boolean(pv || (g as any[])?.length);
}

/** Times (ms) of our own original posts in the last 24 hours, newest first. */
async function originals(db: any) {
  const since = new Date(Date.now() - 24 * 3600000).toISOString();
  const [{ data: a }, { data: b }] = await Promise.all([
    db.from("x_posts").select("posted_at").eq("status", "posted").not("post_type", "in", "(highlight,gradecard)").gte("posted_at", since), // replies don't fill the timeline
    db.from("x_usage").select("at").in("kind", ["pack_post", "fan_promo"]).gte("at", since),
  ]);
  return [...((a as any[]) ?? []).map((r) => Date.parse(r.posted_at)), ...((b as any[]) ?? []).map((r) => Date.parse(r.at))].sort((x, y) => y - x);
}

export async function lastOriginalAt(db: any) {
  return (await originals(db))[0] ?? null;
}

/** May a non-urgent original go out right now? */
export async function canPost(db: any, opts: { gameDay?: boolean; gapMin?: number } = {}) {
  const t = etNow();
  const times = await originals(db);
  const gap = (opts.gapMin ?? RULES.gapMin) * 60000;
  if (times[0] && Date.now() - times[0] < gap) return { ok: false, reason: `last post ${Math.round((Date.now() - times[0]) / 60000)}m ago` };
  const today = times.filter((x) => x >= Date.parse(dayStartISO(t.date))).length;
  const gameDay = opts.gameDay ?? (await isGameDay(db, t.date));
  const cap = gameDay ? RULES.capGameDay : RULES.capDay;
  if (today >= cap) return { ok: false, reason: `daily cap ${cap} reached` };
  return { ok: true, reason: "" };
}

/** May a repost go out right now? (Each repost job still applies its own quality bar.) */
export async function canRepost(db: any) {
  if (nearPosterRun()) return { ok: false, reason: "poster window" };
  const t = etNow();
  const last = (await originals(db))[0];
  if (last && Date.now() - last < RULES.repostAfterOurs * 60000) return { ok: false, reason: "our post is fresh" };
  const dayStart = dayStartISO(t.date);
  const [{ data: w }, { data: h }] = await Promise.all([
    db.from("feed_posts").select("reposted_at").gte("reposted_at", dayStart),
    db.from("x_posts").select("posted_at").eq("post_type", "highlight").gte("posted_at", dayStart),
  ]);
  const times = [...((w as any[]) ?? []).map((r) => Date.parse(r.reposted_at)), ...((h as any[]) ?? []).map((r) => Date.parse(r.posted_at))].sort((x, y) => y - x);
  if (times.length >= RULES.repostCap) return { ok: false, reason: "repost cap reached" };
  if (times[0] && Date.now() - times[0] < RULES.repostGap * 60000) return { ok: false, reason: "repost gap" };
  return { ok: true, reason: "" };
}

/** The poster runs on the quarter hour; side jobs stay clear of it so two posts can't race past the gate. */
export const nearPosterRun = () => new Date().getMinutes() % 15 < 4;
