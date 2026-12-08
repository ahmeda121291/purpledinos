/* eslint-disable @typescript-eslint/no-explicit-any */
// Game previews. The facts come from our database and ESPN; Claude only writes the
// words around them, and any sentence with a number that isn't in the facts is cut.
// Every preview makes three checkable calls, and the morning after we grade them.
import { getNextGame } from "./feeds";
import { currentSeason } from "./nba";
import { logClaude } from "@/lib/aiUsage";

const TZ = "America/Toronto";
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
const MODEL = "claude-sonnet-5-5";
const etDate = (iso: string | number) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const r1 = (x: number) => Math.round(x * 10) / 10;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const line = (x: number) => Math.floor(x) + 0.5;
// ESPN's short codes -> the NBA codes our games table uses.
const ESPN_TO_NBA: Record<string, string> = { GS: "GSW", NY: "NYK", SA: "SAS", NO: "NOP", UTAH: "UTA", WSH: "WAS", PHX: "PHX", BKN: "BKN" };
const toNba = (a: string) => ESPN_TO_NBA[a] ?? a;
const getJ = async (url: string) => (await fetch(url, { cache: "no-store" })).json() as Promise<any>;

/* ---------------- facts ---------------- */
export async function buildFacts(db: any) {
  const next = await getNextGame();
  if (!next) return null;
  const tip = Date.parse(next.tipISO);
  if (tip - Date.now() > 30 * 3600000 || tip < Date.now() - 3600000) return null; // only the next ~day
  const date = etDate(tip);
  const oppEspn = next.opponentAbbr, oppNba = toNba(oppEspn);

  // ESPN pregame summary: form, series, injuries, records, matchup predictor.
  const board = await getJ(`${ESPN}/scoreboard?dates=${date.replace(/-/g, "")}`);
  const ev = ((board?.events as any[]) ?? []).find((e) => String(e.shortName).includes("TOR"));
  const sum = ev ? await getJ(`${ESPN}/summary?event=${ev.id}`) : {};
  const comps: any[] = sum?.header?.competitions?.[0]?.competitors ?? [];
  const torC = comps.find((c) => c.team?.abbreviation === "TOR"), oppC = comps.find((c) => c.team?.abbreviation !== "TOR");
  const record = (c: any) => c?.record?.find((r: any) => r.type === "total")?.summary ?? c?.record?.[0]?.summary ?? null;
  const pred = sum?.predictor;
  const torWin = pred ? Number(String(pred.homeTeam?.id) === String(torC?.team?.id) ? pred.homeTeam?.gameProjection : pred.awayTeam?.gameProjection) : null;
  const last5 = ((sum?.lastFiveGames as any[]) ?? []).map((t) => ({
    team: t.team?.abbreviation,
    games: ((t.events as any[]) ?? []).map((g) => ({ result: g.gameResult, score: g.score, where: g.atVs, opp: g.opponent?.abbreviation, date: etDate(g.gameDate) })),
  }));
  const series = sum?.seasonseries?.[0];
  const seriesGames = ((series?.events as any[]) ?? []).filter((e) => e.statusType?.completed).map((e) => {
    const t = e.competitors.find((c: any) => c.team?.abbreviation === "TOR"), o = e.competitors.find((c: any) => c.team?.abbreviation !== "TOR");
    return { date: etDate(e.date), raptors: Number(t?.score), opponent: Number(o?.score), result: t?.winner ? "W" : "L" };
  });
  const injuries = ((sum?.injuries as any[]) ?? []).map((t) => ({
    team: t.team?.abbreviation,
    players: ((t.injuries as any[]) ?? []).map((i) => ({ name: i.athlete?.displayName, status: i.status ?? i.type?.description ?? "" })),
  }));
  const torOut = new Set((injuries.find((t) => t.team === "TOR")?.players ?? []).filter((p: any) => /out/i.test(p.status)).map((p: any) => p.name));

  // Opponent season numbers (ESPN) + points allowed from their schedule.
  const oppId = oppC?.team?.id;
  const st = oppId ? await getJ(`${ESPN}/teams/${oppId}/statistics`) : {};
  const flat: Record<string, number> = {};
  for (const c of (st?.results?.stats?.categories as any[]) ?? []) for (const s of c.stats ?? []) flat[s.name] = Number(s.value ?? s.displayValue);
  const sched = oppId ? await getJ(`${ESPN}/teams/${oppId}/schedule`) : {};
  const allowed: number[] = [];
  for (const e of (sched?.events as any[]) ?? []) {
    const cs = e.competitions?.[0];
    if (!cs?.status?.type?.completed) continue;
    const me = cs.competitors.find((c: any) => String(c.team?.id) === String(oppId)), them = cs.competitors.find((c: any) => String(c.team?.id) !== String(oppId));
    if (me && them) allowed.push(Number(them.score?.value ?? them.score));
  }
  const opp = {
    name: next.opponent, abbr: oppNba, record: record(oppC),
    ppg: r1(flat.avgPoints), allowed_ppg: r1(avg(allowed)), fg3a: r1(flat.avgThreePointFieldGoalsAttempted), fg3m: r1(flat.avgThreePointFieldGoalsMade), fg3_pct: r1(flat.threePointFieldGoalPct ?? flat.threePointPct),
    oreb: r1(flat.avgOffensiveRebounds), reb: r1(flat.avgRebounds), tov: r1(flat.avgTurnovers), stl: r1(flat.avgSteals), fta: r1(flat.avgFreeThrowsAttempted), ast: r1(flat.avgAssists),
  };

  // Raptors season numbers from our own box scores.
  const season = currentSeason();
  const { data: gms } = await db.from("games").select("game_id, game_date, wl, team_pts, opp_pts").eq("season_id", season).eq("season_type", "Regular Season");
  const ids = ((gms as any[]) ?? []).map((g) => g.game_id);
  const { data: tb } = ids.length ? await db.from("team_game_box").select("game_id, team_side, traditional").in("game_id", ids) : { data: [] };
  const side = (s: string, k: string) => ((tb as any[]) ?? []).filter((r) => r.team_side === s).map((r) => Number(r.traditional?.[k] ?? 0));
  const tor = {
    record: record(torC) ?? `${((gms as any[]) ?? []).filter((g) => g.wl === "W").length}-${((gms as any[]) ?? []).filter((g) => g.wl === "L").length}`,
    ppg: r1(avg(side("TOR", "PTS"))), allowed_ppg: r1(avg(side("OPP", "PTS"))), fg3m: r1(avg(side("TOR", "FG3M"))), fg3a: r1(avg(side("TOR", "FG3A"))),
    tov: r1(avg(side("TOR", "TOV"))), reb: r1(avg(side("TOR", "REB"))),
    opp_fg3a_allowed: r1(avg(side("OPP", "FG3A"))), opp_fg3m_allowed: r1(avg(side("OPP", "FG3M"))), opp_oreb_allowed: r1(avg(side("OPP", "OREB"))), opp_fta_allowed: r1(avg(side("OPP", "FTA"))),
  };
  // The team's mood, so the voice matches the vibe.
  const recent = ((gms as any[]) ?? []).filter((g) => g.wl).sort((a, b) => b.game_date.localeCompare(a.game_date));
  let streak = 0; for (const g of recent) { if (g.wl === recent[0]?.wl) streak++; else break; }
  const l10w = recent.slice(0, 10).filter((g) => g.wl === "W").length;
  const lastG = recent[0];
  const mood = !lastG ? "mixed"
    : lastG.wl === "L" && streak >= 3 ? "skid"
    : lastG.wl === "W" && (streak >= 3 || l10w >= 7) ? "rolling"
    : l10w <= 3 && lastG.wl === "W" ? "glimmer"
    : l10w <= 3 ? "slump" : "mixed";
  const vibe = { mood, streak: `${streak}${lastG?.wl ?? ""}`, last10: `${l10w}-${Math.min(10, recent.length) - l10w}`, last_game: lastG ? { result: lastG.wl, score: `${lastG.team_pts}-${lastG.opp_pts}`, margin: Number(lastG.team_pts) - Number(lastG.opp_pts) } : null };
  const { data: pulse } = await db.rpc("season_pulse");
  const form = Object.fromEntries(((pulse as any[]) ?? []).map((p) => [p.span, { record: `${p.wins}-${p.games - p.wins}`, net: p.net, ortg: p.ortg, drtg: p.drtg, ts_pct: p.ts_pct, tov_pct: p.tov_pct }]));

  // League per-game averages, to say what "a lot" means.
  const { data: lf } = await db.from("v_league_factors").select("*").eq("season_id", season).maybeSingle();
  const tg = lf ? Number(lf.mins) / 48 : 0;
  const lg = lf && tg ? { fg3m: r1(Number(lf.fg3) / tg), oreb: r1(Number(lf.orb) / tg), tov: r1(Number(lf.tov) / tg), stl: r1(Number(lf.stl) / tg), fta: r1(Number(lf.fta) / tg), pts: r1(Number(lf.pts) / tg) } : null;

  // Pressure points: their strength x our weakness. The "one number" is chosen from these.
  const pressure = lg ? [
    { id: "threes", label: "Their threes vs our perimeter D", them: opp.fg3m, us: tor.opp_fg3m_allowed, league: lg.fg3m, unit: "made threes per game" },
    { id: "glass", label: "Their offensive glass vs our boards", them: opp.oreb, us: tor.opp_oreb_allowed, league: lg.oreb, unit: "offensive rebounds per game" },
    { id: "hands", label: "Their steals vs our turnovers", them: opp.stl, us: tor.tov, league: lg.stl, unit: "steals vs turnovers per game", leagueUs: lg.tov },
    { id: "line", label: "Their free throws vs our fouling", them: opp.fta, us: tor.opp_fta_allowed, league: lg.fta, unit: "free-throw attempts per game" },
  ].map((p: any) => ({ ...p, edge: r1(((p.them / p.league - 1) + (p.us / (p.leagueUs ?? p.league) - 1)) * 100) })).sort((a, b) => b.edge - a.edge) : [];

  // Player form: season vs last five, healthy rotation only.
  const { data: pg } = await db.from("v_player_games").select("full_name, game_date, minutes, pts, reb, ast, ts_pct").eq("season_id", season).order("game_date", { ascending: false }).limit(800);
  const byP = new Map<string, any[]>();
  for (const r of (pg as any[]) ?? []) byP.set(r.full_name, [...(byP.get(r.full_name) ?? []), r]);
  const players = [...byP.entries()].filter(([n, rows]) => rows.length >= 4 && !torOut.has(n)).map(([n, rows]) => ({
    name: n, games: rows.length, min: r1(avg(rows.map((r) => Number(r.minutes)))), pts: r1(avg(rows.map((r) => r.pts))), reb: r1(avg(rows.map((r) => r.reb))), ast: r1(avg(rows.map((r) => r.ast))),
    last5_pts: r1(avg(rows.slice(0, 5).map((r) => r.pts))), last5_ts: r1(avg(rows.slice(0, 5).map((r) => Number(r.ts_pct ?? 0)))),
  })).sort((a, b) => b.min - a.min).slice(0, 7);

  // History vs this team since 1995.
  const { data: hist } = await db.from("games").select("game_id, game_date, is_home, wl, team_pts, opp_pts, season_type").eq("opponent_abbr", oppNba).order("game_date", { ascending: false });
  const reg = ((hist as any[]) ?? []).filter((g) => g.season_type === "Regular Season");
  const home = reg.filter((g) => g.is_home);
  const lastMeet = (hist as any[])?.[0];
  const { data: best } = await db.from("v_player_games").select("full_name, game_date, pts, reb, ast, game_score").eq("opponent_abbr", oppNba).order("game_score", { ascending: false }).limit(1).maybeSingle();
  const history = {
    all_time: `${reg.filter((g) => g.wl === "W").length}-${reg.filter((g) => g.wl === "L").length}`,
    at_home: `${home.filter((g) => g.wl === "W").length}-${home.filter((g) => g.wl === "L").length}`,
    last_meeting: lastMeet ? { date: lastMeet.game_date, result: lastMeet.wl, score: `${lastMeet.team_pts}-${lastMeet.opp_pts}`, where: lastMeet.is_home ? "home" : "away" } : null,
    best_raptor_game: best ? { player: best.full_name, date: best.game_date, line: `${best.pts} pts, ${best.reb} reb, ${best.ast} ast` } : null,
  };

  // Milestones a player could hit tonight.
  const reach: Record<string, number> = { points: 35, rebounds: 14, assists: 12, steals: 3, blocks: 3, threes: 5 };
  const { data: watch } = await db.rpc("record_watch", { p_limit: 12 });
  const milestones = ((watch as any[]) ?? []).filter((w) => w.gap <= (reach[w.category] ?? 0) && !torOut.has(w.full_name)).slice(0, 3)
    .map((w) => ({ player: w.full_name, needs: w.gap, stat: w.category, to_pass: w.next_name, for_rank: w.rank_now - 1 }));

  // What the beat writers are saying (last 36h, Raptors posts, opponent mentions first).
  const { data: posts } = await db.from("v_feed").select("id, handle, name, text, score, created_at").gte("created_at", new Date(Date.now() - 36 * 3600000).toISOString()).order("score", { ascending: false }).limit(40);
  const oppWords = new RegExp(`${next.opponent}|${oppNba}|${oppEspn}`, "i");
  const room = ((posts as any[]) ?? []).sort((a, b) => Number(oppWords.test(b.text)) - Number(oppWords.test(a.text))).slice(0, 5)
    .map((p) => ({ id: p.id, handle: p.handle, name: p.name, text: String(p.text).slice(0, 260) }));

  // Calls the Lab can make, each one checkable from the box score.
  const candidates = [
    ...players.slice(0, 4).map((p) => ({ id: `pts:${p.name}`, kind: "player_pts", player: p.name, line: line(p.pts), label: `${p.name} points`, ref: p.pts })),
    { id: "team_3pm", kind: "team_3pm", line: line(tor.fg3m), label: "Raptors made threes", ref: tor.fg3m },
    { id: "team_tov", kind: "team_tov", line: line(tor.tov), label: "Raptors turnovers", ref: tor.tov },
    { id: "opp_pts", kind: "opp_pts", line: line(opp.ppg), label: `${next.opponent} points`, ref: opp.ppg },
    { id: "result", kind: "result", line: null, label: "Raptors win" },
    { id: "reb", kind: "reb", line: null, label: "Raptors win the rebound battle" },
  ];

  const facts = {
    vibe,
    game: { date, tip: next.tipISO, opponent: next.opponent, opponent_abbr: oppNba, home: next.isHome, venue: next.venue ?? null, tv: next.tv ?? null },
    espn_win_probability_raptors: torWin, raptors: { ...tor, form }, opponent: opp, league_per_game: lg, pressure, last5, season_series: { summary: series?.summary ?? null, games: seriesGames },
    injuries, players, history, milestones, room, candidates,
  };
  return { date, next, facts, candidates };
}

/* ---------------- writing ---------------- */
const VOICE = `You write game previews for Purple Dinos, an independent Toronto Raptors fan site ("Made in the 6ix", "here since the purple days"). You are a lifelong fan who reads box scores: loyal, funny, honest. Short sentences. No clichés ("buckle up", "statement game", "all eyes on"). No betting language, odds or spreads.

Match the team's mood (FACTS.vibe.mood). The headline and dek must FEEL like that mood:
- rolling: swagger and fun. They're good right now; enjoy it.
- glimmer: one good night after a rough stretch. Cautious hope, self-aware, don't oversell it.
- slump: honest frustration with gallows humour. Don't sugarcoat, don't give up on them.
- skid: they keep losing. Name it. Dry, a little pained, still showing up.
- mixed: wry and curious.
Headline: max 9 words, reads like a sharp fan tweet, not a wire story. Never the "Team hosts Team with X out" formula. Examples of the register (do not copy): "One blowout doesn't fix November." / "Denver again. We remember the last one." / "Stop the bleeding, fellas." / "Scottie's cooking. Feed him."

Hard rules:
- Every number you write must appear in FACTS. Never estimate, round differently, or invent a stat, streak, record or quote.
- Don't quote the writers in "room"; paraphrase in your own words and credit them by name.
- The one number must be one of FACTS.pressure (use its id) and "big" must be a number from that entry.
- Picks: choose exactly 3 different ids from FACTS.candidates. "call" is "over" or "under" for lines, "yes" or "no" for result/reb. Make real calls, not safe ones, and keep the "why" consistent with the call.
Always publish by calling the write_preview tool exactly once; don't reply in plain text.`;

// Structured output via a forced tool call: the reply always arrives as parsed JSON.
const TOOL = {
  name: "write_preview",
  description: "Publish the game preview.",
  input_schema: {
    type: "object",
    properties: {
      headline: { type: "string", description: "Max 9 words, mood-matched, like a sharp fan tweet." },
      dek: { type: "string" },
      one_number: { type: "object", properties: { pressure_id: { type: "string" }, big: { type: "string" }, label: { type: "string", description: "Max 6 words, e.g. \"Free throws we hand out\"" }, why: { type: "string" } }, required: ["pressure_id", "big", "label", "why"] },
      sections: { type: "array", items: { type: "object", properties: { title: { type: "string" }, body: { type: "string" } }, required: ["title", "body"] } },
      room: { type: "string" },
      picks: { type: "array", items: { type: "object", properties: { id: { type: "string" }, call: { type: "string", enum: ["over", "under", "yes", "no"] }, text: { type: "string" }, why: { type: "string" } }, required: ["id", "call", "text", "why"] } },
    },
    required: ["headline", "dek", "one_number", "sections", "room", "picks"],
  },
};

async function callClaude(facts: any) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL, max_tokens: 6000, system: VOICE, tools: [TOOL], tool_choice: { type: "auto" },
      messages: [{ role: "user", content: `FACTS:\n${JSON.stringify(facts)}\n\nWrite the preview for the next game and publish it with write_preview. Sections, in order: "Where they're at" (2-3 sentences), "The matchup" (2-3 sentences), "History says" (2 sentences). "room" is 1-2 sentences, or empty if FACTS.room is empty.` }],
    }),
  });
  const body: any = await res.json();
  await logClaude("preview", body);
  if (!res.ok) throw new Error(`Claude ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  const call = (body.content ?? []).find((c: any) => c.type === "tool_use");
  if (call?.input) return call.input;
  // Fallback: a JSON object in plain text.
  const text = (body.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text ?? "").join("");
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error(`no tool output (stop: ${body.stop_reason}): ${text.slice(0, 160)}`);
  return JSON.parse(text.slice(a, b + 1));
}

// Keep only sentences whose numbers all appear in the facts.
function numbersIn(facts: any) {
  const set = new Set<string>();
  for (const m of JSON.stringify(facts).match(/-?\d+(?:\.\d+)?/g) ?? []) { const n = Number(m); set.add(String(n)); set.add(String(Math.abs(n))); }
  for (let i = 0; i <= 5; i++) set.add(String(i)); // "two", "3 straight" etc. are safe at this size
  return set;
}
function scrub(text: string, ok: Set<string>) {
  const sentences = String(text ?? "").split(/(?<=[.!?])\s+/);
  return sentences.filter((s) => (s.match(/\d+(?:\.\d+)?/g) ?? []).every((n) => ok.has(String(Number(n))))).join(" ").trim();
}

// The model sometimes sends nested tool fields as JSON strings. Parse them back into objects/arrays.
function normalize(raw: any) {
  const out: any = { ...(raw ?? {}) };
  for (const k of ["one_number", "sections", "picks"]) {
    if (typeof out[k] === "string") { try { out[k] = JSON.parse(out[k]); } catch { out[k] = k === "one_number" ? null : []; } }
  }
  if (out.one_number && typeof out.one_number !== "object") out.one_number = null;
  if (!Array.isArray(out.sections)) out.sections = [];
  if (!Array.isArray(out.picks)) out.picks = [];
  return out;
}

export async function writePreview(db: any, built: { date: string; next: any; facts: any; candidates: any[] }) {
  const { date, next, facts, candidates } = built;
  const raw = normalize(await callClaude(facts));
  const ok = numbersIn(facts);
  const pressure = facts.pressure ?? [];
  const pid = pressure.find((p: any) => p.id === raw?.one_number?.pressure_id) ?? pressure[0];
  // "big" must be a short plain number that appears in the facts. Typed check first: if one_number ever
  // arrives as a string, .big is String.prototype.big and stringifies to "function big() { [native code] }".
  const rb = raw?.one_number?.big;
  const bigOk = (typeof rb === "string" || typeof rb === "number") && /\d/.test(String(rb)) && String(rb).length <= 8
    && ok.has(String(Number(String(rb).replace(/[^\d.-]/g, ""))));
  const content = {
    headline: scrub(raw.headline, ok) || `Raptors vs ${next.opponent}`,
    dek: scrub(raw.dek, ok),
    one_number: pid ? { id: pid.id, big: bigOk ? String(raw.one_number.big) : String(pid.them), label: (String(raw.one_number?.label ?? "").split(/\s+/).length <= 7 && raw.one_number?.label) || pid.label, why: scrub(raw.one_number?.why, ok), them: pid.them, us: pid.us, league: pid.league, unit: pid.unit } : null,
    sections: ((raw.sections as any[]) ?? []).slice(0, 3).map((s) => ({ title: String(s.title ?? "").slice(0, 40), body: scrub(s.body, ok) })).filter((s) => s.body),
    room: scrub(raw.room, ok),
  };
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const seen = new Set<string>();
  let picks = ((raw.picks as any[]) ?? []).filter((p) => byId.has(p.id) && !seen.has(p.id) && seen.add(p.id)).slice(0, 3).map((p) => {
    const c: any = byId.get(p.id);
    const call = c.line == null ? (p.call === "no" ? "no" : "yes") : (p.call === "under" ? "under" : "over");
    return { ...c, call, text: String(p.text ?? "").slice(0, 80) || `${c.label} ${call}${c.line != null ? ` ${c.line}` : ""}`, why: scrub(p.why, ok) };
  });
  if (picks.length < 3) for (const c of candidates) { if (picks.length >= 3) break; if (!picks.some((p) => p.id === c.id)) picks.push({ ...c, call: c.line == null ? "yes" : "over", text: `${c.label} ${c.line == null ? "" : `over ${c.line}`}`.trim(), why: "" }); }
  await db.from("game_previews").upsert({
    game_date: date, opponent: next.opponent, opponent_abbr: facts.game.opponent_abbr, is_home: next.isHome, tip: next.tipISO,
    facts, content, picks, model: MODEL, error: null, updated_at: new Date().toISOString(),
  });
  return content;
}

/* ---------------- grading ---------------- */
export async function gradePreviews(db: any) {
  const out: string[] = [];
  const { data: pending } = await db.from("game_previews").select("game_date, picks").is("graded", null).not("content", "is", null).lt("game_date", etDate(Date.now() + 1));
  for (const pv of (pending as any[]) ?? []) {
    const { data: g } = await db.from("games").select("game_id, wl").eq("game_date", pv.game_date).maybeSingle();
    if (!g) continue;
    const { data: box } = await db.from("v_player_games").select("full_name, pts").eq("game_id", g.game_id);
    if (!box?.length) continue;
    const { data: tb } = await db.from("team_game_box").select("team_side, traditional").eq("game_id", g.game_id);
    const t = (s: string, k: string) => Number(((tb as any[]) ?? []).find((r) => r.team_side === s)?.traditional?.[k] ?? NaN);
    const results = ((pv.picks as any[]) ?? []).map((p) => {
      let actual: number | string | null = null, hit: boolean | null = null;
      if (p.kind === "player_pts") { const row = (box as any[]).find((b) => b.full_name === p.player); actual = row ? row.pts : null; }
      if (p.kind === "team_3pm") actual = t("TOR", "FG3M");
      if (p.kind === "team_tov") actual = t("TOR", "TOV");
      if (p.kind === "opp_pts") actual = t("OPP", "PTS");
      if (actual != null && !Number.isNaN(actual) && p.line != null) hit = p.call === "over" ? Number(actual) > p.line : Number(actual) < p.line;
      if (p.kind === "result") { actual = g.wl; hit = (g.wl === "W") === (p.call === "yes"); }
      if (p.kind === "reb") { const us = t("TOR", "REB"), them = t("OPP", "REB"); if (!Number.isNaN(us) && !Number.isNaN(them)) { actual = `${us}-${them}`; hit = (us > them) === (p.call === "yes"); } }
      return { id: p.id, actual, hit }; // hit null = void (player sat)
    });
    const counted = results.filter((r) => r.hit !== null);
    await db.from("game_previews").update({ graded: { results, hits: counted.filter((r) => r.hit).length, total: counted.length, at: new Date().toISOString() } }).eq("game_date", pv.game_date);
    out.push(`graded ${pv.game_date}: ${counted.filter((r) => r.hit).length}/${counted.length}`);
  }
  return out;
}

export async function runPreview(db: any, opts: { force?: boolean } = {}) {
  const out: string[] = [];
  out.push(...(await gradePreviews(db)));
  const built = await buildFacts(db);
  if (!built) return out;
  const { data: have } = await db.from("game_previews").select("content, updated_at").eq("game_date", built.date).maybeSingle();
  if (have?.content && !opts.force) return out;
  try {
    await writePreview(db, built);
    out.push(`preview written for ${built.date} vs ${built.next.opponent}`);
  } catch (e: any) {
    await db.from("game_previews").upsert({ game_date: built.date, opponent: built.next.opponent, opponent_abbr: built.facts.game.opponent_abbr, is_home: built.next.isHome, tip: built.next.tipISO, facts: built.facts, error: String(e?.message ?? e).slice(0, 500), updated_at: new Date().toISOString() });
    out.push(`preview failed: ${String(e?.message ?? e).slice(0, 200)}`);
  }
  return out;
}
