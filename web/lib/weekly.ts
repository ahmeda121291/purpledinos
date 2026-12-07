/* eslint-disable @typescript-eslint/no-explicit-any */
// The Week in Purple: one email every Monday morning. Double opt-in, one-click unsubscribe.
// Built only from our own tables and ESPN's schedule, so there are no numbers to invent.
import { randomBytes } from "node:crypto";
import { setting, setSetting } from "./feed";
import { gradesRpc } from "./gradesRpc";
import { sendEmail, SUPPORT } from "./notify";
import { archetypeById } from "./fanData";
import { lastWeekBoard } from "./raptordle";
import { gameHref } from "./gameHref";
import { teamName } from "./teams";

const SITE = "https://www.purpledinos.ca"; // canonical host: links skip the apex redirect
const TZ = "America/Toronto";
const etDate = (t: string | number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
const esc = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const EMAIL = /^[^\s@<>()",;]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/i;

export async function subscribe(db: any, raw: string, source = "site") {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, error: "That email doesn't look right." };
  const { count } = await db.from("subscribers").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 3600000).toISOString());
  if ((count ?? 0) > 60) return { ok: false, error: "Lots of signups right now. Try again in a bit." };
  const { data: have } = await db.from("subscribers").select("id, token, confirmed, unsubscribed, created_at").eq("email", email).maybeSingle();
  if (have?.confirmed && !have.unsubscribed) return { ok: true, already: true };
  const token = have?.token ?? randomBytes(18).toString("base64url");
  if (have) await db.from("subscribers").update({ unsubscribed: false, source }).eq("id", have.id);
  else await db.from("subscribers").insert({ email, token, source, confirmed: false, unsubscribed: false });
  const link = `${SITE}/api/email/confirm?t=${token}`;
  const r = await sendEmail(email, "Confirm: The Week in Purple 🦖",
    `One click and you're in.\n\n${link}\n\nAfter every game: a link to grade the players and post your report card. Every Monday: the week in two minutes. If you didn't ask for this, ignore it and you won't hear from us.\n\nPurple Dinos · Toronto · ${SITE}`,
    `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1b1626"><h2 style="margin:0 0 12px">One click and you're in 🦖</h2><p>After every game: a link to grade the players and post your report card. Every Monday: the week in two minutes.</p><p><a href="${link}" style="display:inline-block;background:#6b3fd4;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700">Confirm my email</a></p><p style="font-size:13px;color:#666">Button not working? Tap or paste this link:<br><a href="${link}" style="color:#6b3fd4;word-break:break-all">${link}</a></p><p style="color:#666;font-size:13px">If you didn't ask for this, ignore it and you won't hear from us.<br>Purple Dinos · Toronto · <a href="${SITE}">purpledinos.ca</a></p></div>`);
  return r.ok ? { ok: true } : { ok: true, pending: true }; // saved either way; confirmation goes out once email is live
}

export async function confirm(db: any, token: string) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return false;
  const { data } = await db.from("subscribers").update({ confirmed: true, unsubscribed: false, confirmed_at: new Date().toISOString() }).eq("token", token).select("id");
  return Boolean(data?.length);
}
export async function unsubscribe(db: any, token: string, only?: "grades" | "weekly") {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return false;
  const patch = only === "grades" ? { game_grades: false } : only === "weekly" ? { weekly: false } : { unsubscribed: true };
  const { data } = await db.from("subscribers").update(patch).eq("token", token).select("id");
  return Boolean(data?.length);
}

/* ---------- the issue ---------- */
type Game = { date: string; day: string; opp: string; home: boolean; wl: string; us: number; them: number; href: string; top?: { name: string; grade: string } };
type Upcoming = { day: string; time: string; opp: string; home: boolean; href: string };
export type Issue = {
  subject: string; headline: string; weekOf: string;
  record: { w: number; l: number } | null; season: { w: number; l: number } | null;
  games: Game[]; vibe: { score: number; label: string; was: number | null } | null; upcoming: Upcoming[];
  fans: { handle: string; type: string; href: string }[]; asks: { q: string; a: string }[];
  pods: { show: string; title: string; href: string }[];
  board: { rank: number; who: string; points: number; solved: number; played: number }[] | null;
};

const HOUSE = new Set(["purpledinosto"]); // our own test runs aren't news
const utm = (path: string) => `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=email&utm_medium=weekly`;
// "Raptors Daily | Daily Toronto Raptors Podcast" → "Raptors Daily"; titles lose the repeated "| show tagline" tail.
const cleanShow = (s: string) => String(s ?? "").split(/\s+[|–—-]\s+/)[0].trim();
const cleanTitle = (s: string) => String(s ?? "").split(/\s+\|\s+/)[0].replace(/\s*\.{3}$/, "…").trim();

export async function buildIssue(db: any): Promise<Issue> {
  const since = etDate(Date.now() - 7 * 86400000);
  const [{ data: games }, { data: vibes }, { data: fans }, { data: asks }, { data: eps }, sched, { data: latest }] = await Promise.all([
    db.from("games").select("game_id, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts").gte("game_date", since).order("game_date"),
    db.from("v_vibes").select("check_date, score, label").order("check_date", { ascending: false }).limit(7),
    db.from("v_fan").select("handle, display_handle, result, status").eq("status", "done").gte("finished_at", new Date(Date.now() - 7 * 86400000).toISOString()).order("finished_at", { ascending: false }).limit(6),
    db.from("v_lab_answers").select("id, question, answer").order("answered_at", { ascending: false }).limit(2),
    db.from("v_pod_episodes").select("title, show, link").gte("published_at", new Date(Date.now() - 7 * 86400000).toISOString()).order("published_at", { ascending: false }).limit(3),
    fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
    db.from("games").select("season_id").eq("season_type", "Regular Season").order("game_date", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const g = ((games as any[]) ?? []).filter((x) => x.wl);
  const w = g.filter((x) => x.wl === "W").length, l = g.length - w;
  let season: Issue["season"] = null;
  if (latest?.season_id) {
    const { data: all } = await db.from("games").select("wl").eq("season_id", latest.season_id).eq("season_type", "Regular Season").not("wl", "is", null);
    const sw = ((all as any[]) ?? []).filter((x) => x.wl === "W").length;
    if (all?.length) season = { w: sw, l: all.length - sw };
  }
  const order = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D", "F"];
  const out: Game[] = await Promise.all(g.map(async (x) => {
    const { data: rows } = await gradesRpc(db, "game_grades", { p_game: x.game_id }).catch(() => ({ data: null } as any));
    const best = ((rows as any[]) ?? []).filter((r) => order.includes(r.lab)).sort((a, b) => order.indexOf(a.lab) - order.indexOf(b.lab))[0];
    return {
      date: new Date(x.game_date + "T12:00:00").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" }),
      day: new Date(x.game_date + "T12:00:00").toLocaleDateString("en-CA", { weekday: "short" }),
      opp: teamName(x.opponent_abbr), home: x.is_home, wl: x.wl, us: x.team_pts, them: x.opp_pts,
      href: utm(gameHref(x)), top: best ? { name: best.full_name, grade: best.lab } : undefined,
    };
  }));
  const upcoming: Upcoming[] = (((sched as any).events as any[]) ?? []).filter((e) => { const t = Date.parse(e.date); return t > Date.now() && t < Date.now() + 7 * 86400000; }).map((e) => {
    const c = e.competitions?.[0]; const opp = c?.competitors?.find((x: any) => x.team?.abbreviation !== "TOR");
    const d = new Date(e.date);
    return {
      day: d.toLocaleDateString("en-CA", { timeZone: TZ, weekday: "short" }),
      time: d.toLocaleTimeString("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" }),
      opp: opp?.team?.displayName ?? "TBD",
      home: c?.competitors?.find((x: any) => x.team?.abbreviation === "TOR")?.homeAway === "home",
      href: utm(`/preview/${etDate(d.getTime())}`),
    };
  });
  const v = (vibes as any[]) ?? [];
  const vibe = v.length ? { score: Number(v[0].score), label: String(v[0].label ?? ""), was: v.length > 1 ? Number(v[v.length - 1].score) : null } : null;
  const rd = await lastWeekBoard(db).catch(() => null);
  const record = g.length ? { w, l } : null;
  const headline = record ? (g.length === 0 ? "A quiet week" : w === g.length ? `${w}–0. A clean week.` : l === g.length ? `0–${l}. A rough week.` : `${w}–${l}. A split week.`) : "Your Raptors week";
  const subject = record ? `The Week in Purple: ${w}–${l} week${vibe ? `, vibes at ${vibe.score}` : ""} 🦖` : "The Week in Purple 🦖";
  return {
    subject, headline,
    weekOf: new Date().toLocaleDateString("en-CA", { timeZone: TZ, month: "long", day: "numeric", year: "numeric" }),
    record, season, games: out, vibe, upcoming,
    fans: ((fans as any[]) ?? []).filter((f) => !HOUSE.has(String(f.handle).toLowerCase())).slice(0, 3).map((f) => ({ handle: f.display_handle ?? f.handle, type: archetypeById(f.result?.archetype)?.name ?? "Diagnosed", href: utm(`/fan/${f.handle}`) })),
    asks: ((asks as any[]) ?? []).filter((a) => a.answer?.headline).slice(0, 1).map((a) => ({ q: a.question, a: a.answer.headline })),
    pods: ((eps as any[]) ?? []).map((e) => ({ show: cleanShow(e.show), title: cleanTitle(e.title), href: e.link ?? utm("/pods") })),
    board: rd ? rd.rows.map((r) => ({ rank: r.rank, who: r.tag ? `@${r.tag}` : r.name, points: r.points, solved: r.solved, played: r.played })) : null,
  };
}

/* ---------- the look ----------
   Email-safe: tables and inline styles only (Gmail drops <style> in some apps and ignores flex),
   no underlines, no images to block. Colours match the site: ink, purple, bone, gold. */
const C = { bg: "#0d0b12", card: "#16121f", line: "#2a2436", ink: "#f3eee6", dim: "#9a93a8", gold: "#d9b878", purple: "#6b3fd4", win: "#3fae6b", loss: "#d0554f" };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const a = (href: string, inner: string, style = "") => `<a href="${esc(href)}" style="color:${C.ink};text-decoration:none;${style}">${inner}</a>`;
const label = (t: string) => `<div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${C.gold};margin:0 0 12px">${esc(t)}</div>`;
const card = (inner: string) => `<tr><td style="padding:0 16px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:16px"><tr><td style="padding:20px 20px 18px">${inner}</td></tr></table></td></tr>`;
const more = (href: string, t: string) => `<div style="margin-top:12px;font-size:14px;font-weight:700">${a(href, `${esc(t)} →`, `color:${C.gold}`)}</div>`;
const button = (href: string, t: string) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto"><tr><td style="background:${C.gold};border-radius:999px"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:800;color:#0b0a0f;text-decoration:none">${esc(t)}</a></td></tr></table>`;

export function render(issue: Issue, unsubUrl: string, weeklyOnlyUrl?: string) {
  const i = issue;
  /* plain-text twin */
  const tx: string[] = [i.subject, ""];
  if (i.games.length) tx.push(`LAST WEEK: ${i.record!.w}–${i.record!.l}${i.season ? ` (${i.season.w}–${i.season.l} on the season)` : ""}`, ...i.games.map((g) => `- ${g.day} ${g.home ? "vs" : "at"} ${g.opp}: ${g.wl} ${g.us}–${g.them}${g.top ? `. Top Lab grade: ${g.top.name} ${g.top.grade}` : ""} (${g.href})`), "");
  if (i.vibe) tx.push(`THE VIBE CHECK: ${i.vibe.score}/100, ${i.vibe.label}${i.vibe.was != null ? ` (${i.vibe.was} a week ago)` : ""}`, "");
  if (i.upcoming.length) tx.push("THIS WEEK", ...i.upcoming.map((u) => `- ${u.day} ${u.time} ET ${u.home ? "vs" : "at"} ${u.opp}`), "");
  if (i.asks.length) tx.push("ASKED THE LAB", ...i.asks.map((q) => `- ${q.q}\n  ${q.a}`), "");
  if (i.pods.length) tx.push("ON THE PODS", ...i.pods.map((p) => `- ${p.show}: ${p.title} (${p.href})`), "");
  if (i.fans.length) tx.push("FRESH OFF THE COUCH", ...i.fans.map((f) => `- @${f.handle}: ${f.type}`), "");
  if (i.board) tx.push("RAPTORDLE LEADERS", ...i.board.map((r) => `${r.rank}. ${r.who}: ${r.points} pts (${r.solved}/${r.played})`), "");
  tx.push(`Play today's Raptordle: ${utm("/raptordle")}`, "", `Spot an error? Reply or write ${SUPPORT}.`, `Unsubscribe: ${unsubUrl}`, `Purple Dinos · Toronto, Ontario · ${SITE}`);

  const body: string[] = [];
  /* hero */
  const sub = [i.record ? "last week" : "", i.season ? `${i.season.w}–${i.season.l} on the season` : ""].filter(Boolean).join(" · ");
  const next = i.upcoming[0];
  body.push(`<tr><td style="padding:26px 28px 22px">
<div style="font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.gold}">The Week in Purple</div>
${i.record ? `<div style="font-size:64px;line-height:1;font-weight:800;color:${C.ink};margin:14px 0 6px;letter-spacing:-1px">${i.record.w}–${i.record.l}</div><div style="font-size:15px;color:${C.dim}">${esc(sub)}</div>`
    : `<div style="font-size:30px;font-weight:800;margin:12px 0 0">${esc(i.headline)}</div>`}
${next ? `<div style="margin-top:18px;padding-top:16px;border-top:1px solid ${C.line};font-size:15px;color:${C.ink}"><span style="color:${C.dim}">Next up</span>&nbsp; ${a(next.href, `<b>${esc(next.day)} ${esc(next.time)}</b> ${next.home ? "vs" : "at"} ${esc(next.opp)}`)}</div>` : ""}
</td></tr>`);
  /* last week */
  if (i.games.length) body.push(card(label("Last week") + i.games.map((g, n) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${n ? `border-top:1px solid ${C.line};` : ""}"><tr>
<td width="40" style="padding:12px 0;vertical-align:top"><div style="width:30px;height:30px;line-height:30px;border-radius:8px;text-align:center;font-weight:800;font-size:14px;color:#fff;background:${g.wl === "W" ? C.win : C.loss}">${esc(g.wl)}</div></td>
<td style="padding:12px 8px;vertical-align:top">${a(g.href, `<div style="font-size:16px;font-weight:700">${g.home ? "vs" : "at"} ${esc(g.opp)}</div><div style="font-size:13px;color:${C.dim};margin-top:2px">${esc(g.date)}</div>${g.top ? `<div style="font-size:13px;color:${C.dim};margin-top:2px">Top Lab grade: ${esc(g.top.name)} <b style="color:${C.gold}">${esc(g.top.grade)}</b></div>` : ""}`)}</td>
<td align="right" style="padding:12px 0;vertical-align:top;white-space:nowrap">${a(g.href, `<span style="font-size:18px;font-weight:800">${g.us}–${g.them}</span>`)}</td></tr></table>`).join("") + more(utm("/grades"), "Grade the players")));
  /* vibe check */
  if (i.vibe) {
    const s = Math.max(0, Math.min(100, i.vibe.score)), d = i.vibe.was != null ? s - i.vibe.was : null;
    body.push(card(label("The vibe check") + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:bottom"><span style="font-size:44px;font-weight:800;line-height:1">${s}</span><span style="font-size:16px;color:${C.dim}"> /100</span></td>${d != null && d !== 0 ? `<td align="right" style="vertical-align:bottom;font-size:14px;font-weight:700;color:${d < 0 ? C.loss : C.win}">${d < 0 ? "▼" : "▲"} ${Math.abs(d)} from last week</td>` : ""}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0 10px;border-radius:999px;overflow:hidden"><tr>${s > 0 ? `<td width="${s}%" style="height:10px;background:${C.purple};font-size:0;line-height:0">&nbsp;</td>` : ""}${s < 100 ? `<td style="height:10px;background:${C.line};font-size:0;line-height:0">&nbsp;</td>` : ""}</tr></table>
<div style="font-size:15px;color:${C.ink}">${esc(i.vibe.label)}</div>`));
  }
  /* this week */
  if (i.upcoming.length) body.push(card(label("This week") + i.upcoming.map((u, n) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${n ? `border-top:1px solid ${C.line};` : ""}"><tr>
<td width="62" style="padding:11px 0;vertical-align:top"><div style="font-size:13px;font-weight:800;color:${C.gold};text-transform:uppercase">${esc(u.day)}</div><div style="font-size:12px;color:${C.dim};margin-top:2px;white-space:nowrap">${esc(u.time)}</div></td>
<td style="padding:11px 8px;vertical-align:middle">${a(u.href, `<span style="font-size:16px;font-weight:700">${u.home ? "vs" : "at"} ${esc(u.opp)}</span>`)}</td>
<td align="right" style="padding:11px 0;vertical-align:middle"><span style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.dim};border:1px solid ${C.line};border-radius:999px;padding:3px 8px">${u.home ? "Home" : "Away"}</span></td></tr></table>`).join("") + `<div style="font-size:12px;color:${C.dim};margin-top:8px">Times are Eastern.</div>`));
  /* the lab */
  if (i.asks.length) body.push(card(label("Asked the Lab") + i.asks.map((q) => `<div style="font-size:15px;color:${C.dim};font-style:italic;margin-bottom:8px">“${esc(q.q)}”</div><div style="font-size:17px;font-weight:700;line-height:1.4">${esc(q.a)}</div>`).join("") + more(utm("/ask"), "Ask your own")));
  /* pods */
  if (i.pods.length) body.push(card(label("On the pods") + i.pods.map((p, n) => `<div style="padding:${n ? "12px" : "0"} 0 12px;${n ? `border-top:1px solid ${C.line};` : ""}"><div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.dim};margin-bottom:4px">${esc(p.show)}</div>${a(p.href, `<span style="font-size:16px;font-weight:600;line-height:1.35">${esc(p.title)}</span>`)}</div>`).join("") + more(utm("/pods"), "All episodes")));
  /* fans */
  if (i.fans.length) body.push(card(label("Fresh off the couch") + i.fans.map((f) => `<div style="padding:6px 0;font-size:15px">${a(f.href, `<b>@${esc(f.handle)}</b> <span style="color:${C.dim}">is a</span> ${esc(f.type)}`)}</div>`).join("") + more(utm("/fan"), "What kind of fan are you?")));
  /* raptordle */
  body.push(card(label(i.board ? "Raptordle leaders" : "Raptordle") + (i.board ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px">${i.board.map((r) => `<tr><td width="28" style="padding:6px 0;font-weight:800;color:${r.rank === 1 ? C.gold : C.dim}">${r.rank}</td><td style="padding:6px 0;font-size:15px;font-weight:600">${esc(r.who)}</td><td align="right" style="padding:6px 0;font-size:14px;color:${C.dim};white-space:nowrap"><b style="color:${C.ink}">${r.points}</b> pts · ${r.solved}/${r.played}</td></tr>`).join("")}</table>` : `<div style="font-size:15px;color:${C.ink};margin-bottom:16px">One mystery Raptor a day. Eight guesses.</div>`) + button(utm("/raptordle"), "Play today's Raptordle")));
  /* more to do */
  body.push(`<tr><td align="center" style="padding:6px 16px 4px;font-size:14px;font-weight:600">${[a(utm("/play"), "Beat the Lab's picks", `color:${C.gold}`), a(utm("/fan"), "Your fan type", `color:${C.gold}`), a(utm("/pack"), "Free cards", `color:${C.gold}`)].join(`<span style="color:${C.line}">&nbsp; | &nbsp;</span>`)}</td></tr>`);

  const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head><body style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden">${esc([i.record ? `${i.record.w}–${i.record.l} last week` : "", i.vibe ? `vibes at ${i.vibe.score}` : "", next ? `next up ${next.home ? "vs" : "at"} ${next.opp}` : ""].filter(Boolean).join(", "))}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:20px 0 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${FONT};color:${C.ink}">
<tr><td style="padding:0 28px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:15px;font-weight:800;letter-spacing:.5px">${a(utm("/"), `🦖 Purple Dinos`)}</td><td align="right" style="font-size:12px;color:${C.dim}">${esc(i.weekOf)}</td></tr></table></td></tr>
${body.join("\n")}
<tr><td style="padding:26px 28px 0;font-size:12px;line-height:1.6;color:${C.dim};text-align:center">Spot an error? Just reply, or write <a href="mailto:${SUPPORT}" style="color:${C.dim}">${SUPPORT}</a>.<br>Purple Dinos · Toronto, Ontario · <a href="${SITE}" style="color:${C.dim}">purpledinos.ca</a><br>${weeklyOnlyUrl ? `<a href="${esc(weeklyOnlyUrl)}" style="color:${C.dim}">Stop the Monday email</a> · ` : ""}<a href="${esc(unsubUrl)}" style="color:${C.dim}">Unsubscribe from everything</a></td></tr>
</table></td></tr></table></body></html>`;
  return { text: tx.join("\n"), html };
}

// Mondays from 9am ET, once a week.
export async function runWeekly(db: any, force = false) {
  if (!force) {
    if ((await setting(db, "weekly_mode", "live")) !== "live") return [];
    const now = new Date();
    const day = now.toLocaleDateString("en-CA", { timeZone: TZ, weekday: "short" });
    const hour = Number(now.toLocaleString("en-CA", { timeZone: TZ, hour: "numeric", hour12: false }));
    if (day !== "Mon" || hour < 9) return [];
    if ((await setting(db, "weekly_sent", "")) === etDate(Date.now())) return [];
  }
  if (!process.env.RESEND_API_KEY) return ["weekly: email not set up yet"];
  const { data: subs } = await db.from("subscribers").select("email, token").eq("confirmed", true).eq("unsubscribed", false).eq("weekly", true).limit(5000);
  await setSetting(db, "weekly_sent", etDate(Date.now())); // claim the day first so two runs can't both send
  if (!subs?.length) return ["weekly: no subscribers yet"];
  const issue = await buildIssue(db);
  let sent = 0;
  for (const s of subs as any[]) {
    const unsub = `${SITE}/api/email/unsubscribe?t=${s.token}`;
    const { text, html } = render(issue, unsub, `${unsub}&only=weekly`);
    const r = await sendEmail(s.email, issue.subject, text, html, { reply_to: SUPPORT, headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } });
    if (r.ok) sent++;
    await new Promise((res) => setTimeout(res, 120)); // stay under Resend's rate limit
  }
  return [`weekly: sent ${sent}/${subs.length}`];
}

/* ---------- after every game: the grades link ---------- */
// The morning after a game (8:30 ET), once per game: the Lab's top grades and one button to grade.
export async function runGradesEmail(db: any) {
  if ((await setting(db, "grades_email_mode", "live")) !== "live") return [];
  const now = new Date();
  const hour = Number(now.toLocaleString("en-CA", { timeZone: TZ, hour: "numeric", hour12: false }));
  const mins = hour * 60 + Number(now.toLocaleString("en-CA", { timeZone: TZ, minute: "numeric" }));
  if (mins < 510 || hour >= 20) return [];
  const { data: g } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts").order("game_date", { ascending: false }).limit(1).maybeSingle();
  if (!g || g.game_date !== etDate(Date.now() - 86400000)) return []; // only the morning after
  if ((await setting(db, "grades_email_for", "")) === g.game_date) return [];
  if (!process.env.RESEND_API_KEY) return ["grades email: email not set up yet"];
  await setSetting(db, "grades_email_for", g.game_date); // claim first so two runs can't both send
  const { data: subs } = await db.from("subscribers").select("email, token").eq("confirmed", true).eq("unsubscribed", false).eq("game_grades", true).limit(5000);
  if (!subs?.length) return ["grades email: no subscribers yet"];
  const { data: rows } = await gradesRpc(db, "game_grades", { p_game: g.game_id });
  const order = ["A+", "A", "B+", "B", "C+", "C", "D", "F"];
  const top = ((rows as any[]) ?? []).filter((r) => r.lab && r.lab !== "INC").sort((a, b) => order.indexOf(a.lab) - order.indexOf(b.lab)).slice(0, 3);
  const opp = g.opponent_abbr;
  const vs = `${g.is_home ? "vs" : "at"} ${teamName(opp)}`;
  const subject = `Grade the Raptors: ${g.wl === "W" ? "W" : "L"} ${g.team_pts}–${g.opp_pts} ${vs} 🦖`;
  const link = `${SITE}/grades/${g.game_id}?utm_source=email&utm_medium=grades`;
  const lab = top.map((r) => `${r.full_name} ${r.lab} (${r.pts} pts, ${r.reb} reb, ${r.ast} ast)`);
  let sent = 0;
  for (const s of subs as any[]) {
    const unsub = `${SITE}/api/email/unsubscribe?t=${s.token}`;
    const text = `Raptors ${g.team_pts}–${g.opp_pts} ${vs}.\n\nThe Lab's grades:\n${lab.map((l) => `- ${l}`).join("\n")}\n\nAgree? Grade every Raptor and post your report card: ${link}\n\nStop these game-night emails: ${unsub}&only=grades\nUnsubscribe from everything: ${unsub}\nPurple Dinos · Toronto, Ontario · ${SITE}`;
    const html = `<div style="background:#0d0b12;padding:28px 0"><div style="font-family:Arial,sans-serif;max-width:540px;margin:auto;background:#16121f;color:#f3eee6;border-radius:18px;padding:28px">
<div style="font-size:12px;letter-spacing:2px;color:#d9b878;text-transform:uppercase">Jurassic Park Grades</div>
<h1 style="font-size:26px;margin:8px 0 6px">Raptors ${g.team_pts}–${g.opp_pts} ${esc(vs)}</h1>
<p style="margin:0 0 18px;color:#cfc9bf">The Lab graded them from the numbers. Your turn.</p>
${top.map((r) => `<div style="display:flex;align-items:center;padding:10px 0;border-top:1px solid #2a2436"><span style="display:inline-block;width:52px;font-size:24px;font-weight:800;color:#d9b878">${esc(r.lab)}</span><span style="font-size:16px"><b>${esc(r.full_name)}</b><br><span style="color:#9a93a8;font-size:13px">${r.pts} pts · ${r.reb} reb · ${r.ast} ast</span></span></div>`).join("")}
<p style="margin:22px 0 8px"><a href="${esc(link)}" style="display:inline-block;background:#d9b878;color:#0b0a0f;padding:13px 24px;border-radius:999px;text-decoration:none;font-weight:700">Grade the Raptors →</a></p>
<p style="margin:0;color:#9a93a8;font-size:13px">Grade three or more and you get a report card to post on X. Button not working? <a href="${esc(link)}" style="color:#d9b878">${esc(link.replace(/\?.*$/, ""))}</a></p>
<p style="margin-top:26px;font-size:12px;color:#9a93a8">Purple Dinos · Toronto, Ontario · <a href="${unsub}&only=grades" style="color:#9a93a8">Stop game-night emails</a> · <a href="${unsub}" style="color:#9a93a8">Unsubscribe from everything</a></p>
</div></div>`;
    const r = await sendEmail(s.email, subject, text, html, { reply_to: SUPPORT, headers: { "List-Unsubscribe": `<${unsub}&only=grades>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } });
    if (r.ok) sent++;
    await new Promise((res) => setTimeout(res, 120));
  }
  return [`grades email: sent ${sent}/${subs.length}`];
}
