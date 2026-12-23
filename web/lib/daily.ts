/* eslint-disable @typescript-eslint/no-explicit-any */
// The daily email: one 2-minute Raptors catch-up at 9 AM Toronto, sent by beehiiv.
// Built from our own tables, ESPN's schedule and injuries, and posts we already collect. Every number
// comes from those sources; we never write the news ourselves (reporters are quoted and linked), and
// Ahmed's section is his own public posts, word for word.
//
// Sections, each shown only when it has something real:
//   lead (result + Lab grades the morning after a game) · tonight (game day) · from Ahmed · vibe score ·
//   news · Monday: last week · listen · play.
// Timing: the vibe score is read at 8:30 (lib/vibes.ts). From 8:40 the job builds the issue and hands it
// to beehiiv, scheduled for 9:00. If the vibe read isn't in by 8:50 it goes without the new score.
// Switch: app_settings.daily_mode = off | draft | live. draft makes a beehiiv draft only (nothing is sent).
import { setting, setSetting, log, raptorsMatcher } from "./feed";
import { gradesRpc } from "./gradesRpc";
import { getNextGame, getInjuries, getHeadlines } from "./feeds";
import { getPickSlates } from "./picks";
import { findNews, otherNotes, postUrl, firstSentence, shortHeadline, BEAT, SOLO, type NewsPost } from "./news";
import { gameHref } from "./gameHref";
import { teamName } from "./teams";
import { LAUNCH } from "./raptordle";
import { buildIssue } from "./weekly";
import { xGet } from "./x";
import { createPost, beehiivReady } from "./beehiiv";
import { C, FONT, SITE, esc } from "./emailLook";
import { notify } from "./notify";

const TZ = "America/Toronto";
const AHMED = { id: "1877003460110909440", handle: "ahmedawad" };
const READ = 0.005;
const etDate = (t: number | string) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
const etMins = (t = Date.now()) => { const d = new Date(t); return Number(d.toLocaleString("en-CA", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" })) * 60 + Number(d.toLocaleString("en-CA", { timeZone: TZ, minute: "2-digit" })); };
const etTime = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).replace(/\s?([ap])\.?m\.?/i, (_, x) => ` ${x.toUpperCase()}M`);
/** 9:00 AM Toronto on a given ET date, as an ISO instant (handles EST/EDT). */
const nineET = (date: string) => { for (const off of ["-05:00", "-04:00"]) { const t = Date.parse(`${date}T09:00:00${off}`); if (etMins(t) === 540) return new Date(t).toISOString(); } return new Date(Date.parse(`${date}T14:00:00Z`)).toISOString(); };
const utm = (path: string) => `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=beehiiv&utm_medium=email&utm_campaign=daily`;
const lastName = (n: string) => String(n).split(" ").slice(-1)[0];
const ORDER = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D", "F"];
const PROFANE = /\b(f+u+c*k+\w*|sh[i1]t\w*|b[i1]tch\w*|c[u*]nt|d[i1]ck\w*|p[u*]ssy|ass(hole)?|bastard|retard\w*|f[a@]g\w*|n[i1]gg\w*|whore|slut|wtf|stfu|lmf?ao)\b/i;
const decode = (s: string) => String(s ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const cleanShow = (s: string) => String(s ?? "").split(/\s+[|–—-]\s+/)[0].trim();
const cleanTitle = (s: string) => String(s ?? "").split(/\s+\|\s+/)[0].replace(/\s*\.{3}$/, "…").trim();

export type Daily = {
  date: string; title: string; subtitle: string; headline: string; sub: string;
  last: null | { opp: string; home: boolean; wl: string; us: number; them: number; href: string; gradeHref: string;
    rows: { grade: string; name: string; line: string }[] };
  tonight: null | { opp: string; home: boolean; time: string; tv?: string; out: string[]; doubtful: string[]; calls: string[] };
  next: null | { day: string; time: string; opp: string; home: boolean };
  ahmed: { text: string; url: string; when: string }[];
  vibe: null | { score: number; label: string; summary: string; was: number | null; hot?: string; cold?: string; fresh: boolean };
  news: { title: string; by: string; url: string }[];
  week: null | { w: number; l: number; games: { day: string; opp: string; home: boolean; wl: string; us: number; them: number }[] };
  pods: { show: string; title: string; href: string }[];
  raptordle: number;
};

/* ---------- Ahmed's own words, from yesterday ---------- */
// One read a morning of @ahmedawad's public posts and replies from yesterday (Toronto time). Read only:
// nothing is ever posted from his account. Raptors posts only, no swearing, replies only when they stand
// on their own. Billed as vibe_owner, which counts with the vibe budget, not the feed's.
export async function ahmedYesterday(db: any, date: string): Promise<Daily["ahmed"]> {
  if ((await setting(db, "daily_ahmed", "on")) === "off") return [];
  const day = (d: string, h = 0) => { for (const off of ["-05:00", "-04:00"]) { const t = Date.parse(`${d}T0${h}:00:00${off}`); if (etDate(t) === d && etMins(t) === h * 60) return new Date(t).toISOString(); } return `${d}T05:00:00Z`; };
  const yesterday = etDate(Date.parse(`${date}T12:00:00Z`) - 86400000);
  const body = await xGet(`/2/users/${AHMED.id}/tweets`, {
    start_time: day(yesterday), end_time: day(date), max_results: "100", exclude: "retweets",
    "tweet.fields": "created_at,public_metrics,referenced_tweets,in_reply_to_user_id",
  }).catch(() => null);
  const posts: any[] = body?.data ?? [];
  await log(db, "vibe_owner", posts.length, posts.length * READ);
  const { test } = await raptorsMatcher(db);
  return posts
    .map((p) => {
      const reply = (p.referenced_tweets ?? []).some((r: any) => r.type === "replied_to");
      // Replies open with the @names they answer; X hides those, so do we. The rest is his text, unchanged.
      const text = decode(String(p.text ?? "")).replace(/^(@\w+\s+)+/, "").replace(/\s*https:\/\/t\.co\/\w+\s*$/g, "").trim();
      return { p, reply, text };
    })
    .filter(({ reply, text }) => text && test(text) && !PROFANE.test(text) && !/@\w/.test(text) && (!reply || text.length >= 60))
    .sort((a, b) => Number(a.reply) - Number(b.reply) || (b.p.public_metrics?.like_count ?? 0) - (a.p.public_metrics?.like_count ?? 0))
    .slice(0, 2)
    .sort((a, b) => String(a.p.created_at).localeCompare(String(b.p.created_at)))
    .map(({ p, text }) => ({ text, url: `https://x.com/${AHMED.handle}/status/${p.id}`, when: new Date(p.created_at).toLocaleDateString("en-CA", { timeZone: TZ, month: "short", day: "numeric" }) }));
}

/* ---------- the issue ---------- */
export async function buildDaily(db: any, opts: { now?: number; skipAhmed?: boolean } = {}): Promise<Daily> {
  const now = opts.now ?? Date.now();
  const date = etDate(now), yesterday = etDate(now - 86400000);
  const weekday = new Date(now).toLocaleDateString("en-CA", { timeZone: TZ, weekday: "short" });
  const since26 = new Date(now - 26 * 3600000).toISOString();
  const { data: lastG } = await db.from("v_team_games").select("season_id").order("game_date", { ascending: false }).limit(1);
  const [{ data: g }, { data: vibes }, next, injuries, slates, { data: wire }, { data: names }, { data: eps }, ahmed] = await Promise.all([
    db.from("games").select("game_id, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts").order("game_date", { ascending: false }).limit(1).maybeSingle(),
    db.from("v_vibes").select("check_date, score, label, summary, hot, cold, updated_at").order("check_date", { ascending: false }).limit(2),
    getNextGame().catch(() => null),
    getInjuries().catch(() => []),
    getPickSlates(db, now).catch(() => ({ next: null, last: null })),
    db.from("v_feed").select("id, text, created_at, handle, name, score, quoted_id").in("handle", [...BEAT, ...SOLO]).gte("created_at", since26).order("created_at", { ascending: false }).limit(200),
    db.from("v_player_gamelog").select("full_name").eq("season_id", (lastG as any[])?.[0]?.season_id ?? "").limit(2000),
    db.from("v_pod_episodes").select("title, show, link").gte("published_at", since26).order("published_at", { ascending: false }).limit(6),
    opts.skipAhmed ? Promise.resolve([]) : ahmedYesterday(db, date).catch(() => []),
  ]);

  /* last night */
  let last: Daily["last"] = null;
  if (g && g.wl && g.game_date === yesterday) {
    const { data: rows } = await gradesRpc(db, "game_grades", { p_game: g.game_id }).catch(() => ({ data: null } as any));
    const graded = ((rows as any[]) ?? []).filter((r) => ORDER.includes(r.lab)).sort((a, b) => ORDER.indexOf(a.lab) - ORDER.indexOf(b.lab));
    const line = (r: any) => r.lab === "F" || r.lab === "D"
      ? `${r.pts} pts on ${r.fgm}-of-${r.fga}${r.tov >= 3 ? ` · ${r.tov} turnovers` : ""}`
      : `${r.pts} pts · ${r.reb} reb · ${r.ast} ast`;
    const top = graded.slice(0, 3);
    const low = graded.length > 3 && ["D", "F"].includes(graded[graded.length - 1].lab) ? [graded[graded.length - 1]] : [];
    last = {
      opp: teamName(g.opponent_abbr), home: g.is_home, wl: g.wl, us: g.team_pts, them: g.opp_pts,
      href: utm(gameHref(g)), gradeHref: utm(`/grades/${g.game_id}`),
      rows: [...top, ...low].map((r) => ({ grade: r.lab, name: r.full_name, line: line(r) })),
    };
    (last as any).scorer = ((rows as any[]) ?? []).sort((a, b) => b.pts - a.pts)[0] ?? null;
  }

  /* tonight / next */
  let tonight: Daily["tonight"] = null, nextUp: Daily["next"] = null;
  if (next) {
    if (etDate(next.tipISO) === date) {
      const st = (s: string) => s.toLowerCase();
      const slate = slates.next && slates.next.game_date === date ? slates.next : null;
      tonight = {
        opp: teamName(next.opponentAbbr) || next.opponent, home: next.isHome, time: etTime(next.tipISO), tv: next.tv,
        out: injuries.filter((i) => st(i.status) === "out").map((i) => i.name),
        doubtful: injuries.filter((i) => /questionable|doubtful|day-to-day/.test(st(i.status))).map((i) => (st(i.status) === "questionable" ? i.name : `${i.name} (${st(i.status)})`)),
        calls: (slate?.picks ?? []).map((p) => p.text || `${p.label}: ${p.lab}`).filter(Boolean).slice(0, 3),
      };
    } else if (Date.parse(next.tipISO) - now < 6 * 86400000) {
      nextUp = { day: new Date(next.tipISO).toLocaleDateString("en-CA", { timeZone: TZ, weekday: "long" }), time: etTime(next.tipISO), opp: teamName(next.opponentAbbr) || next.opponent, home: next.isHome };
    }
  }

  /* vibe */
  const v = (vibes as any[]) ?? [];
  const vibe: Daily["vibe"] = v.length ? {
    score: Number(v[0].score), label: String(v[0].label ?? ""), summary: String(v[0].summary ?? ""),
    was: v.length > 1 ? Number(v[1].score) : null, hot: v[0].hot?.name, cold: v[0].cold?.name, fresh: v[0].check_date === date,
  } : null;

  /* news: the reporters we track, quoted and linked; Google News fills in when they're quiet */
  const roster = [...new Set(((names as any[]) ?? []).map((r) => String(r.full_name)))];
  const posts: NewsPost[] = ((wire as any[]) ?? []).filter((p) => !p.quoted_id);
  const story = findNews(posts, roster, now, 24, Boolean(tonight));
  const news: Daily["news"] = [];
  if (story) news.push({ title: shortHeadline(story.headline), by: story.lead.name, url: postUrl(story.lead) });
  for (const n of otherNotes(posts, roster, story, now)) {
    if (news.length >= 3) break;
    news.push({ title: shortHeadline(firstSentence(n.post.text)), by: n.post.name, url: postUrl(n.post) });
  }
  if (news.length < 2) {
    for (const h of await getHeadlines(6).catch(() => [])) {
      if (news.length >= 3) break;
      if (!news.some((x) => x.title === h.title)) news.push({ title: h.title, by: h.source, url: h.url });
    }
  }

  /* Monday: last week, folded in from the old Monday email */
  let week: Daily["week"] = null;
  if (weekday === "Mon") {
    const w = await buildIssue(db).catch(() => null);
    if (w?.record) week = { w: w.record.w, l: w.record.l, games: w.games.map((x) => ({ day: x.day, opp: x.opp, home: x.home, wl: x.wl, us: x.us, them: x.them })) };
  }

  const pods = ((eps as any[]) ?? []).filter((e, i, all) => all.findIndex((x) => cleanShow(x.show) === cleanShow(e.show)) === i).slice(0, 2)
    .map((e) => ({ show: cleanShow(e.show), title: cleanTitle(e.title), href: e.link ?? utm("/pods") }));
  const raptordle = Math.floor((Date.parse(date) - Date.parse(LAUNCH)) / 86400000) + 1;

  /* the headline: plain facts, no spin */
  const vs = (home: boolean, opp: string) => `${home ? "vs" : "at"} ${opp}`;
  let headline: string, sub: string;
  const sc = (last as any)?.scorer;
  if (last) {
    const margin = Math.abs(last.us - last.them);
    headline = sc && sc.pts >= 20
      ? `${lastName(sc.full_name)} scored ${sc.pts}. The Raptors ${last.wl === "W" ? `won by ${margin}` : `lost by ${margin}`}.`
      : `The Raptors ${last.wl === "W" ? "won" : "lost"} ${last.us}–${last.them} ${vs(last.home, last.opp)}.`;
    sub = `${last.us}–${last.them} ${vs(last.home, last.opp)}.${tonight ? ` Tonight: ${vs(tonight.home, tonight.opp)}, ${tonight.time}.` : nextUp ? ` Next: ${nextUp.day}, ${vs(nextUp.home, nextUp.opp)}.` : ""}`;
  } else if (tonight) {
    headline = `Game day: ${vs(tonight.home, tonight.opp)} at ${tonight.time}.`;
    sub = tonight.out.length ? `Out: ${tonight.out.map(lastName).join(", ")}.` : "Here's what to know before tip-off.";
  } else if (story) {
    headline = shortHeadline(story.headline, 80);
    sub = nextUp ? `No game today. Next: ${nextUp.day}, ${vs(nextUp.home, nextUp.opp)}, ${nextUp.time}.` : "No game today.";
  } else {
    headline = vibe ? `Vibe score: ${vibe.score}. ${vibe.label}.` : "Your Raptors catch-up.";
    sub = nextUp ? `No game today. Next: ${nextUp.day}, ${vs(nextUp.home, nextUp.opp)}, ${nextUp.time}.` : "No game today.";
  }
  const dateline = new Date(now).toLocaleDateString("en-CA", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" });
  return { date, title: headline, subtitle: `${dateline}: ${sub}`, headline, sub, last, tonight, next: nextUp, ahmed, vibe, news, week, pods, raptordle };
}

/* ---------- rendering ---------- */
// Email-safe: tables and inline styles. beehiiv wraps this in its own header and footer.
const A = (href: string, inner: string, style = "") => `<a href="${esc(href)}" style="color:${C.ink};text-decoration:none;${style}">${inner}</a>`;
const lab = (t: string) => `<div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${C.gold};margin:0 0 12px">${esc(t)}</div>`;
const box = (inner: string) => `<tr><td style="padding:0 14px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:14px"><tr><td style="padding:18px 18px 16px;font-family:${FONT};color:${C.ink};font-size:15px;line-height:1.45">${inner}</td></tr></table></td></tr>`;
const btn = (href: string, t: string, alt = false) => `<a href="${esc(href)}" style="display:inline-block;margin:12px 8px 0 0;padding:11px 20px;border-radius:999px;font-weight:800;font-size:14px;text-decoration:none;${alt ? `color:${C.ink};border:1px solid ${C.line}` : `color:#0b0a0f;background:${C.gold}`}">${esc(t)}</a>`;
const item = (href: string, title: string, by: string, n: number) => `<div style="padding:${n ? "11px" : "0"} 0 11px;${n ? `border-top:1px solid ${C.line};` : ""}">${A(href, `<div style="font-size:15px;font-weight:700;line-height:1.35">${esc(title)}</div><div style="font-size:13px;color:${C.dim};margin-top:3px">${esc(by)}</div>`)}</div>`;
const dim = (t: string) => `<span style="color:${C.dim}">${t}</span>`;

export function renderDaily(d: Daily) {
  const rows: string[] = [];
  const vs = (home: boolean, opp: string) => `${home ? "vs" : "at"} ${esc(opp)}`;
  rows.push(`<tr><td style="padding:22px 24px 18px;font-family:${FONT}"><div style="font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.gold}">The 9 AM Raptors catch-up</div><div style="font-size:28px;line-height:1.15;font-weight:800;color:${C.ink};margin:10px 0 0">${esc(d.headline)}</div><div style="font-size:16px;line-height:1.45;color:${C.dim};margin-top:8px">${esc(d.sub)}</div></td></tr>`);

  if (d.last) {
    const L = d.last;
    rows.push(box(lab("Last night") +
      `<div style="font-size:18px;font-weight:800;margin-bottom:8px"><span style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:7px;text-align:center;color:#fff;font-size:13px;background:${L.wl === "W" ? C.win : C.loss};margin-right:8px">${esc(L.wl)}</span>${L.us}–${L.them} ${vs(L.home, L.opp)}</div>` +
      L.rows.map((r, n) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${n ? `border-top:1px solid ${C.line};` : ""}"><tr><td width="48" style="padding:9px 0;font-size:22px;font-weight:800;color:${["D", "F"].includes(r.grade) ? C.loss : C.gold}">${esc(r.grade)}</td><td style="padding:9px 0"><div style="font-size:15px;font-weight:700">${esc(r.name)}</div><div style="font-size:13px;color:${C.dim}">${esc(r.line)}</div></td></tr></table>`).join("") +
      btn(L.gradeHref, "See every grade") + btn(L.href, "The game page", true)));
  }

  if (d.tonight) {
    const T = d.tonight;
    rows.push(box(lab("Tonight") +
      `<div style="font-size:17px;font-weight:800">${vs(T.home, T.opp)} · ${esc(T.time)} ET</div>${T.tv ? `<div style="font-size:13px;color:${C.dim};margin-top:3px">${esc(T.tv)}</div>` : ""}` +
      (T.out.length ? `<div style="margin-top:10px"><b>Out:</b> ${esc(T.out.join(", "))}.${T.doubtful.length ? ` <b>Questionable:</b> ${esc(T.doubtful.join(", "))}.` : ""}</div>` : T.doubtful.length ? `<div style="margin-top:10px"><b>Questionable:</b> ${esc(T.doubtful.join(", "))}.</div>` : "") +
      (T.calls.length ? `<div style="margin-top:10px">The Lab's calls: ${esc(T.calls.join("; "))}. Do you agree?</div>` : "") +
      btn(utm("/play"), "Make your picks")));
  }

  if (d.ahmed.length) {
    rows.push(box(`<div style="margin-bottom:10px">${A("https://x.com/ahmedawad", `<b>From Ahmed</b> ${dim("@ahmedawad")}`)}</div>` +
      d.ahmed.map((p) => `<div style="border-left:3px solid ${C.purple};padding:2px 0 2px 12px;margin:0 0 12px"><div style="font-size:15px;line-height:1.45;white-space:pre-line">${esc(p.text)}</div><div style="font-size:12px;margin-top:4px">${A(p.url, `@ahmedawad on X · ${esc(p.when)}`, `color:${C.dim}`)}</div></div>`).join("")));
  }

  if (d.vibe) {
    const V = d.vibe, diff = V.was != null ? V.score - V.was : null;
    rows.push(box(lab("Vibe score") +
      `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="font-size:44px;font-weight:800;line-height:1;padding-right:14px">${V.score}</td><td><div style="font-size:16px;font-weight:700">${esc(V.label)}</div>${diff != null && diff !== 0 ? `<div style="font-size:13px;color:${C.dim}">${diff > 0 ? "Up" : "Down"} ${Math.abs(diff)} from ${V.was}</div>` : ""}</td></tr></table>` +
      (V.summary ? `<div style="margin-top:10px">${esc(V.summary)}</div>` : "") +
      ([V.hot ? `Hot: ${V.hot}` : "", V.cold ? `Cold: ${V.cold}` : ""].filter(Boolean).length ? `<div style="margin-top:10px;font-size:13px;color:${C.dim}">${esc([V.hot ? `Hot: ${V.hot}` : "", V.cold ? `Cold: ${V.cold}` : ""].filter(Boolean).join(" · "))}</div>` : "")));
  }

  if (d.news.length) rows.push(box(lab("News") + d.news.map((n, i) => item(n.url, n.title, n.by, i)).join("")));

  if (d.week) {
    rows.push(box(lab(`Last week: ${d.week.w}–${d.week.l}`) + d.week.games.map((g, n) => `<div style="padding:7px 0;${n ? `border-top:1px solid ${C.line};` : ""}font-size:15px"><b style="color:${g.wl === "W" ? C.win : C.loss}">${esc(g.wl)}</b> ${g.us}–${g.them} ${vs(g.home, g.opp)} ${dim(esc(g.day))}</div>`).join("")));
  }

  if (d.pods.length) rows.push(box(lab("Listen") + d.pods.map((p, i) => item(p.href, p.title, p.show, i)).join("")));

  rows.push(box(lab("Play today") + `<div>Raptordle #${d.raptordle} is up. Eight guesses to find today's Raptor.</div>` +
    btn(utm("/raptordle"), "Play Raptordle") + btn(utm("/higher-lower"), "Higher or Lower", true) + btn(utm("/champs"), "Beat the '19 Champs", true)));

  rows.push(`<tr><td style="padding:4px 24px 18px;font-family:${FONT};font-size:12px;color:${C.dim};text-align:center">Spot an error? Just reply. · ${A(utm("/"), "purpledinos.ca", `color:${C.dim}`)}</td></tr>`);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};border-radius:16px"><tr><td style="padding:6px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join("\n")}</table></td></tr></table>`;
}

/** The issue on its own page, the way it reads in the email (for previews). */
export const renderPage = (d: Daily) => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title)}</title></head><body style="margin:0;background:#e9e6ef;padding:20px 8px"><div style="max-width:600px;margin:0 auto">${renderDaily(d)}</div></body></html>`;

/* ---------- the job ---------- */
// Every fan run (2 min). From 8:40 ET, once a day: build the issue and hand it to beehiiv for 9:00.
export async function runDaily(db: any, opts: { force?: boolean } = {}) {
  const mode = await setting(db, "daily_mode", "off");
  if (mode === "off" && !opts.force) return [];
  const date = etDate(Date.now()), mins = etMins();
  if (!opts.force) {
    if (mins < 520 || mins > 600) return []; // 8:40 to 10:00
    if ((await setting(db, "daily_for", "")) === date) return [];
    // Wait for this morning's vibe read until 8:50.
    const { data: v } = await db.from("vibe_checks").select("check_date").eq("check_date", date).maybeSingle();
    if (!v && mins < 530) return [];
  }
  if (!beehiivReady()) return ["daily: no BEEHIIV_API_KEY yet"];
  await setSetting(db, "daily_for", date); // claim the day first so two runs can't both send
  const d = await buildDaily(db);
  const live = mode === "live" && !opts.force;
  const sendAt = live ? (mins < 538 ? nineET(date) : new Date(Date.now() + 2 * 60000).toISOString()) : undefined;
  const post = await createPost({ title: d.title, subtitle: d.subtitle, html: renderDaily(d), status: live ? "confirmed" : "draft", sendAt })
    .catch(async (e: any) => { await notify("The daily email didn't reach beehiiv", `${date}: ${String(e?.message ?? e).slice(0, 600)}\n\nNothing was sent today. Retry with /api/admin/daily?token=…&draft=1 (draft) once fixed.`, "daily"); throw e; });
  await setSetting(db, "daily_last_post", post.id);
  return [`daily (${live ? "scheduled" : "draft"}): ${post.id} · ${d.title.slice(0, 60)}`];
}
