/* eslint-disable @typescript-eslint/no-explicit-any */
// In-game posts: a halftime card (first-half Lab grades, who's on pace, the stat deciding it)
// and an end-of-3rd Vibe Check (how Raptors Twitter feels going into the 4th).
// Runs every 2 minutes from the fan cron; ESPN is only asked while a Raptors game could be live.
import { getNextGame } from "./feeds";
import { readLine } from "./espn";
import { labScore, labLetter, type Line } from "./labGrade";
import { publish } from "./poster";
import { sampleFans } from "./vibes";
import { setting, setSetting } from "./feed";
import { teamName } from "./teams";
import { logClaude } from "@/lib/aiUsage";

const SCOREBOARD = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=";
const SUMMARY = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=";
const ABBR: Record<string, string> = { GS: "GSW", NY: "NYK", SA: "SAS", NO: "NOP", UTAH: "UTA", WSH: "WAS", PHO: "PHX" };
const TAG = " #WeTheNorth";
const MODEL = "claude-sonnet-5-5";

const clockSecs = (c: any) => { const [m, s] = String(c ?? "0:0").split(":").map(Number); return (m || 0) * 60 + (s || 0); };
const lastName = (n: string) => String(n).split(" ").slice(1).join(" ") || n;

export async function liveGame() {
  const next = await getNextGame();
  if (!next) return null;
  const tip = Date.parse(next.tipISO);
  if (Date.now() < tip - 5 * 60000 || Date.now() > tip + 4 * 3600000) return null;
  const ymd = new Date(tip).toLocaleDateString("en-CA", { timeZone: "America/Toronto" }).replace(/-/g, "");
  const sb: any = await (await fetch(SCOREBOARD + ymd, { cache: "no-store" })).json();
  const ev = ((sb?.events as any[]) ?? []).find((e) => (e?.competitions?.[0]?.competitors ?? []).some((c: any) => c?.team?.abbreviation === "TOR"));
  if (!ev) return null;
  const comp = ev.competitions[0];
  const st = comp.status ?? ev.status ?? {};
  return { ev, comp, tip, period: Number(st.period ?? 0), clock: clockSecs(st.displayClock), state: String(st.type?.name ?? ""), done: Boolean(st.type?.completed) };
}

// Score through n periods from the linescores, so "after three" is exact even if we look early in the 4th.
function scoreThrough(comp: any, n: number) {
  const side = (us: boolean) => comp.competitors.find((c: any) => (c.team?.abbreviation === "TOR") === us);
  const sum = (c: any) => ((c?.linescores as any[]) ?? []).slice(0, n).reduce((a, l) => a + Number(l.value ?? l.displayValue ?? 0), 0);
  const tor = side(true), opp = side(false);
  return { tor: sum(tor), opp: sum(opp), oppAbbr: ABBR[opp?.team?.abbreviation] ?? opp?.team?.abbreviation, isHome: tor?.homeAway === "home" };
}

export async function box(eventId: string) {
  const sum: any = await (await fetch(SUMMARY + eventId, { cache: "no-store" })).json();
  const sides = (sum?.boxscore?.players as any[]) ?? [];
  const pick = (us: boolean) => sides.find((s) => (s?.team?.abbreviation === "TOR") === us);
  const read = (s: any) => {
    const st = s?.statistics?.[0] ?? {}; const keys: string[] = st.keys ?? [];
    const players = ((st.athletes as any[]) ?? []).filter((a) => !a.didNotPlay && a.stats?.length)
      .map((a) => ({ name: String(a.athlete?.displayName ?? ""), ...(readLine(keys, a.stats) as Line) }));
    return { players, tot: readLine(keys, st.totals ?? []) as Line };
  };
  return { tor: read(pick(true)), opp: read(pick(false)) };
}

// The one stat doing the most for whoever's ahead (rough points of impact).
function decidingStat(tor: Line, opp: Line, oppName: string, torLeads: boolean | null) {
  const c = [
    { pts: 3 * (tor.fg3m - opp.fg3m), text: `Threes: Raptors ${tor.fg3m}-of-${tor.fg3a}, ${oppName} ${opp.fg3m}-of-${opp.fg3a}` },
    { pts: 1.1 * (opp.tov - tor.tov), text: `Turnovers: Raptors ${tor.tov}, ${oppName} ${opp.tov}` },
    { pts: 1.1 * (tor.oreb - opp.oreb), text: `Offensive boards: Raptors ${tor.oreb}, ${oppName} ${opp.oreb}` },
    { pts: tor.ftm - opp.ftm, text: `Free throws: Raptors ${tor.ftm}-of-${tor.fta}, ${oppName} ${opp.ftm}-of-${opp.fta}` },
  ];
  const sorted = [...c].sort((a, b) => (torLeads === null ? Math.abs(b.pts) - Math.abs(a.pts) : torLeads ? b.pts - a.pts : a.pts - b.pts));
  return sorted[0].text;
}

async function claimAndPost(db: any, origin: string, key: string, type: string, caption: string, payload: any, log: string[], test = false) {
  const { data: modeRow } = await db.from("app_settings").select("value").eq("key", "posting_mode").maybeSingle();
  const live = !test && modeRow?.value === "live";
  const kind = key.split(":")[0], id = key.split(":")[1];
  const { data: row, error } = await db.from("x_posts").insert({
    post_type: type, payload, caption, image_url: `${origin}/api/ingame/${kind}/${id}?v=${Date.now()}`,
    status: live ? "queued" : "preview", dedupe_key: key, scheduled_for: new Date().toISOString(),
  }).select("id, caption, image_url, post_type, payload, attempts").single();
  if (error) { log.push(`${type}: ${error.message.includes("duplicate") ? "already done" : error.message}`); return; }
  if (live) await publish(db, row, log, { allowLink: false }); else log.push(`${type}: added to preview`);
}

async function halftime(db: any, origin: string, g: any, log: string[], test = false) {
  const key = `half:${test ? "test" : ""}${g.ev.id}`;
  const { data: had } = await db.from("x_posts").select("id").eq("dedupe_key", key).maybeSingle();
  if (had) return;
  const s = scoreThrough(g.comp, 2);
  const b = await box(g.ev.id);
  if (!b.tor.players.length) return void log.push("halftime: no box yet");
  const oppName = teamName(s.oppAbbr).split(" ").pop() ?? s.oppAbbr;
  const graded = b.tor.players.filter((p) => p.minutes >= 5)
    .map((p) => { const sc = labScore(p); return { name: p.name, min: p.minutes, pts: p.pts, reb: p.reb, ast: p.ast, fgm: p.fgm, fga: p.fga, pm: p.plus_minus, score: sc, grade: labLetter(sc, p.minutes, 5) }; })
    .sort((a, b2) => Number(b2.score) - Number(a.score));
  const leader = [...b.tor.players].sort((a, b2) => b2.pts - a.pts)[0];
  const torLeads = s.tor === s.opp ? null : s.tor > s.opp;
  const stat = decidingStat(b.tor.tot, b.opp.tot, oppName, torLeads);
  const state = torLeads === null ? `Raptors and ${oppName} tied ${s.tor}-${s.opp}` : torLeads ? `Raptors up ${s.tor - s.opp} on the ${oppName}, ${s.tor}-${s.opp}` : `Raptors down ${s.opp - s.tor} to the ${oppName}, ${s.tor}-${s.opp}`;
  const caption = `HALFTIME 🦖 ${state}. ${lastName(leader.name)} has ${leader.pts}, on pace for ${leader.pts * 2}.${TAG}`;
  const payload = { score: s, oppName, opponent: teamName(s.oppAbbr), top: graded.slice(0, 3), leader: { name: leader.name, pts: leader.pts }, stat, eventId: g.ev.id };
  await claimAndPost(db, origin, key, "halftime", caption, payload, log, test);
}

const Q3_VOICE = `You read how Raptors Twitter feels during a live game, going into the 4th quarter.
Voice: a smart, plain-spoken Toronto sports writer. No slang, no ALL CAPS, no exclamation marks, no hype words. Understatement beats drama.
Score 0-100 for the fans' mood right now (0 = turning it off, 50 = nervous shrug, 100 = celebrating). Score the POSTS, not just the score: a lead can feel shaky, a deficit can feel hopeful.
Return label (2-4 plain words), emoji (one), line (one sentence, max 18 words, what fans feel and why). Facts only from GAME. Never quote or name fans. No profanity.
Publish by calling write_vibe exactly once.`;

async function q3Vibe(db: any, origin: string, g: any, log: string[], test = false) {
  const key = `q3vibe:${test ? "test" : ""}${g.ev.id}`;
  const { data: had } = await db.from("x_posts").select("id").eq("dedupe_key", key).maybeSingle();
  if (had) return;
  // Claim first: this one spends X reads and a model call, so two runs must never both do it.
  if (!test) {
    if ((await setting(db, "q3vibe_for", "")) === String(g.ev.id)) return;
    await setSetting(db, "q3vibe_for", String(g.ev.id));
  }
  const s = scoreThrough(g.comp, 3);
  const oppName = teamName(s.oppAbbr).split(" ").pop() ?? s.oppAbbr;
  const b = await box(g.ev.id).catch(() => null);
  const top = b ? [...b.tor.players].sort((a, b2) => b2.pts - a.pts).slice(0, 3).map((p) => `${p.name} ${p.pts} pts`) : [];
  const fans = await sampleFans(db, g.tip);
  if (fans.length < 8) return void log.push(`q3 vibe: only ${fans.length} posts`);
  const { data: morning } = await db.from("vibe_checks").select("score").order("check_date", { ascending: false }).limit(1).maybeSingle();
  const game = { after_three: `Raptors ${s.tor}, ${oppName} ${s.opp}`, top_raptors: top };
  const key2 = process.env.ANTHROPIC_API_KEY;
  if (!key2) return void log.push("q3 vibe: no model key");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key2, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: await setting(db, "ingame_model", MODEL), max_tokens: 2000, system: Q3_VOICE,
      tools: [{ name: "write_vibe", description: "Publish the read.", input_schema: { type: "object", properties: { score: { type: "number" }, label: { type: "string" }, emoji: { type: "string" }, line: { type: "string" } }, required: ["score", "label", "emoji", "line"] } }],
      tool_choice: { type: "auto" },
      messages: [{ role: "user", content: `GAME:\n${JSON.stringify(game)}\n\nFAN POSTS SINCE TIP-OFF (most engaged first):\n${fans.map((p) => `- (${p.likes} likes) ${p.t}`).join("\n")}` }],
    }),
  });
  const j: any = await res.json().catch(() => ({}));
  await logClaude("ingame_vibe", j);
  const v = (j.content ?? []).find((c: any) => c.type === "tool_use")?.input;
  if (!v?.label) return void log.push(`q3 vibe: model ${res.status} ${JSON.stringify(j).slice(0, 160)}`);
  const score = Math.max(0, Math.min(100, Math.round(Number(v.score) || 50)));
  // A sentence with a number that isn't in the game data gets dropped.
  const ok = new Set(JSON.stringify(game).match(/\d+/g) ?? []);
  const line = String(v.line ?? "").replace(/[@#]\w+/g, "").trim();
  const safeLine = (line.match(/\d+/g) ?? []).every((n) => ok.has(n)) ? line : "";
  const label = String(v.label).replace(/[@#]\w+/g, "").trim().slice(0, 40);
  const emoji = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(String(v.emoji ?? "🦖"))][0]?.segment ?? "🦖";
  const margin = s.tor - s.opp;
  const state = margin === 0 ? `tied at ${s.tor}` : margin > 0 ? `up ${margin}` : `down ${-margin}`;
  const caption = `Vibe check after three: ${score}/100, ${label.toLowerCase()} ${emoji} Raptors ${state} going into the 4th.${TAG}`;
  const payload = { score: s, oppName, opponent: teamName(s.oppAbbr), vibe: { score, label, emoji, line: safeLine, morning: morning?.score ?? null, posts: fans.length }, eventId: g.ev.id };
  await claimAndPost(db, origin, key, "q3vibe", caption, payload, log, test);
}

export async function runInGame(db: any, origin: string) {
  if ((await setting(db, "ingame_mode", "live")) !== "live") return [];
  const g = await liveGame().catch(() => null);
  if (!g || g.done) return [];
  const log: string[] = [];
  const atHalf = g.state === "STATUS_HALFTIME" || (g.period === 3 && g.clock >= 600);
  const afterThree = (g.period === 3 && g.state === "STATUS_END_PERIOD") || (g.period === 4 && g.clock >= 540);
  if (atHalf) await halftime(db, origin, g, log).catch((e) => log.push(`halftime failed: ${String(e?.message ?? e).slice(0, 120)}`));
  // End-of-3rd Vibe Check posts were dropped in the Dec 2026 cadence (halftime only). The card still builds in testInGame.
  void afterThree;
  return log;
}

// Ops: build both cards from a finished game (never posts; keys are prefixed "test").
export async function testInGame(db: any, origin: string, eventId: string, ymd: string) {
  const sb: any = await (await fetch(SCOREBOARD + ymd, { cache: "no-store" })).json();
  const ev = ((sb?.events as any[]) ?? []).find((e) => String(e.id) === eventId);
  if (!ev) return ["test: event not found"];
  const g = { ev, comp: ev.competitions[0], tip: Date.parse(ev.date) };
  await db.from("x_posts").delete().in("dedupe_key", [`half:test${eventId}`, `q3vibe:test${eventId}`]);
  const log: string[] = [];
  await halftime(db, origin, g, log, true).catch((e) => log.push(`halftime failed: ${e?.message}`));
  await q3Vibe(db, origin, g, log, true).catch((e) => log.push(`q3 failed: ${e?.message}`));
  const { data } = await db.from("x_posts").select("dedupe_key, caption, image_url").in("dedupe_key", [`half:test${eventId}`, `q3vibe:test${eventId}`]);
  return { log, rows: data };
}
