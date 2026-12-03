/* eslint-disable @typescript-eslint/no-explicit-any */
// The Week in Purple: one email every Monday morning. Double opt-in, one-click unsubscribe.
// Built only from our own tables and ESPN's schedule, so there are no numbers to invent.
import { randomBytes } from "node:crypto";
import { setting, setSetting } from "./feed";
import { gradesRpc } from "./gradesRpc";
import { sendEmail, SUPPORT } from "./notify";
import { archetypeById } from "./fanData";
import { lastWeekBoard } from "./raptordle";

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
export async function buildIssue(db: any) {
  const since = etDate(Date.now() - 7 * 86400000);
  const [{ data: games }, { data: vibes }, { data: fans }, { data: asks }, { data: eps }, sched] = await Promise.all([
    db.from("games").select("game_date, opponent_abbr, is_home, wl, team_pts, opp_pts").gte("game_date", since).order("game_date"),
    db.from("v_vibes").select("check_date, score, label").order("check_date", { ascending: false }).limit(7),
    db.from("v_fan").select("handle, display_handle, result, status").eq("status", "done").order("finished_at", { ascending: false }).limit(3),
    db.from("v_lab_answers").select("id, question, answer").order("answered_at", { ascending: false }).limit(2),
    db.from("v_pod_episodes").select("title, show, link").gte("published_at", new Date(Date.now() - 7 * 86400000).toISOString()).order("published_at", { ascending: false }).limit(4),
    fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})),
  ]);
  const g = (games as any[]) ?? [];
  const w = g.filter((x) => x.wl === "W").length, l = g.length - w;
  const upcoming = (((sched as any).events as any[]) ?? []).filter((e) => { const t = Date.parse(e.date); return t > Date.now() && t < Date.now() + 7 * 86400000; }).map((e) => {
    const c = e.competitions?.[0]; const opp = c?.competitors?.find((x: any) => x.team?.abbreviation !== "TOR");
    return { when: new Date(e.date).toLocaleString("en-CA", { timeZone: TZ, weekday: "short", hour: "numeric", minute: "2-digit" }), opp: opp?.team?.displayName ?? "TBD", home: c?.competitors?.find((x: any) => x.team?.abbreviation === "TOR")?.homeAway === "home" };
  });
  const v = (vibes as any[]) ?? [];
  const sections: { title: string; lines: { text: string; href?: string }[] }[] = [];
  if (g.length) sections.push({ title: `Last week: ${w}–${l}`, lines: g.map((x) => ({ text: `${new Date(x.game_date + "T12:00:00").toLocaleDateString("en-CA", { weekday: "short" })} ${x.is_home ? "vs" : "at"} ${x.opponent_abbr}: ${x.wl} ${x.team_pts}–${x.opp_pts}`, href: `${SITE}/grades` })) });
  if (v.length) sections.push({ title: "The vibe check", lines: [{ text: `${v[0].score}/100: ${v[0].label}${v.length > 1 ? ` (${v[v.length - 1].score} a week ago)` : ""}`, href: SITE }] });
  if (upcoming.length) sections.push({ title: "This week", lines: upcoming.map((u) => ({ text: `${u.when} ET ${u.home ? "vs" : "at"} ${u.opp}`, href: `${SITE}/preview` })) });
  if ((fans as any[])?.length) sections.push({ title: "Fresh off the couch", lines: (fans as any[]).map((f) => ({ text: `@${f.display_handle ?? f.handle}: ${archetypeById(f.result?.archetype)?.name ?? "diagnosed"}`, href: `${SITE}/fan/${f.handle}` })) });
  if ((asks as any[])?.length) sections.push({ title: "Asked the Lab", lines: (asks as any[]).map((a) => ({ text: `${a.question} → ${a.answer?.headline}`, href: `${SITE}/ask` })) });
  if ((eps as any[])?.length) sections.push({ title: "On the pods", lines: (eps as any[]).map((e) => ({ text: `${e.show}: ${e.title}`, href: e.link ?? `${SITE}/pods` })) });
  const rd = await lastWeekBoard(db).catch(() => null);
  if (rd) sections.push({ title: "Raptordle leaders", lines: [...rd.rows.map((r) => ({ text: `${r.rank}. ${r.tag ? `@${r.tag}` : r.name}: ${r.points} pts (${r.solved}/${r.played} solved)` })), { text: "Play today's Raptordle →", href: `${SITE}/raptordle?utm_source=email&utm_medium=weekly` }] });
  sections.push({ title: "Play along", lines: [{ text: "Today's Raptordle", href: `${SITE}/raptordle?utm_source=email&utm_medium=weekly` }, { text: "Beat the Lab's picks", href: `${SITE}/play` }, { text: "Get your fan diagnosis", href: `${SITE}/fan` }, { text: "Free cards for your posts", href: `${SITE}/pack` }] });
  const subject = g.length ? `The Week in Purple: ${w}–${l} week${v.length ? `, vibes at ${v[0].score}` : ""} 🦖` : "The Week in Purple 🦖";
  return { subject, sections };
}

export function render(issue: { subject: string; sections: any[] }, unsubUrl: string, weeklyOnlyUrl?: string) {
  const text = `${issue.subject}\n\n${issue.sections.map((s) => `${s.title.toUpperCase()}\n${s.lines.map((l: any) => `- ${l.text}${l.href ? ` (${l.href})` : ""}`).join("\n")}`).join("\n\n")}\n\nSpot an error? Reply or write ${SUPPORT}.\nUnsubscribe: ${unsubUrl}\nPurple Dinos · Toronto, Ontario · ${SITE}`;
  const html = `<div style="background:#0d0b12;padding:28px 0"><div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;background:#16121f;color:#f3eee6;border-radius:18px;padding:28px">
<div style="font-size:12px;letter-spacing:2px;color:#d9b878;text-transform:uppercase">The Week in Purple</div>
<h1 style="font-size:26px;margin:8px 0 18px">${esc(issue.subject.replace(/^The Week in Purple: ?/, "").replace(" 🦖", "") || "Your Raptors week")}</h1>
${issue.sections.map((s) => `<h2 style="font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:#d9b878;margin:22px 0 8px">${esc(s.title)}</h2>${s.lines.map((l: any) => `<p style="margin:6px 0;font-size:15px;line-height:1.4">${l.href ? `<a href="${esc(l.href)}" style="color:#f3eee6">${esc(l.text)}</a>` : esc(l.text)}</p>`).join("")}`).join("")}
<p style="margin-top:28px;font-size:12px;color:#9a93a8">Spot an error? Just reply, or write <a href="mailto:${SUPPORT}" style="color:#9a93a8">${SUPPORT}</a>.<br>Purple Dinos · Toronto, Ontario · <a href="${SITE}" style="color:#9a93a8">purpledinos.ca</a> · ${weeklyOnlyUrl ? `<a href="${esc(weeklyOnlyUrl)}" style="color:#9a93a8">Stop the Monday email</a> · ` : ""}<a href="${esc(unsubUrl)}" style="color:#9a93a8">Unsubscribe from everything</a></p>
</div></div>`;
  return { text, html };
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
  const { teamName } = await import("./teams");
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
