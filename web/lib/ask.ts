/* eslint-disable @typescript-eslint/no-explicit-any */
// Ask the Lab: "@PurpleDinosTO lab: last Raptor with 40 and 10?" gets a reply with an answer
// card built from every Raptors box score since 1995-96. The model can only call three fixed
// lookups (no free-form SQL), and every number in the answer must come back from them.
import { setting } from "./feed";
import { replyPlain } from "./fan";
import { xPost, xUploadImage } from "./x";
import { SITE } from "./slug";
import { logClaude } from "@/lib/aiUsage";

const MODEL = "claude-sonnet-5-5";
const STATS = ["pts", "reb", "ast", "stl", "blk", "fg3m", "tov"] as const;
const TEAM: Record<string, string> = { hawks: "ATL", celtics: "BOS", nets: "BKN", hornets: "CHA", bulls: "CHI", cavaliers: "CLE", cavs: "CLE", mavericks: "DAL", mavs: "DAL", nuggets: "DEN", pistons: "DET", warriors: "GSW", rockets: "HOU", pacers: "IND", clippers: "LAC", lakers: "LAL", grizzlies: "MEM", heat: "MIA", bucks: "MIL", timberwolves: "MIN", wolves: "MIN", pelicans: "NOP", knicks: "NYK", thunder: "OKC", magic: "ORL", "76ers": "PHI", sixers: "PHI", suns: "PHX", "trail blazers": "POR", blazers: "POR", kings: "SAC", spurs: "SAS", jazz: "UTA", wizards: "WAS", sonics: "SEA", supersonics: "SEA" };
const opp = (o?: string) => { if (!o) return null; const k = o.trim().toLowerCase(); return TEAM[k] ?? (/^[a-z]{2,3}$/i.test(k) ? k.toUpperCase() : null); };

export async function queueQuestion(db: any, q: { handle: string; mention_id: string; text: string }) {
  if ((await setting(db, "ask_mode", "live")) !== "live") return;
  const question = q.text.replace(/^\s*(lab|ask the lab)\s*[:,-]?\s*/i, "").trim().slice(0, 280);
  if (question.length < 6) return;
  const day = new Date(Date.now() - 86400000).toISOString();
  const [{ count: mine }, { count: all }] = await Promise.all([
    db.from("lab_questions").select("id", { count: "exact", head: true }).eq("handle", q.handle).gte("created_at", day),
    db.from("lab_questions").select("id", { count: "exact", head: true }).gte("created_at", day),
  ]);
  const cap = Number(await setting(db, "ask_daily_cap", "40")) || 40;
  const status = (mine ?? 0) >= 3 || (all ?? 0) >= cap ? "skipped" : "queued";
  await db.from("lab_questions").insert({ handle: q.handle, mention_id: q.mention_id, question, status });
}

/* ---------- the three lookups ---------- */
const COLS = "full_name, game_date, season_id, season_type, opponent_abbr, is_home, wl, team_pts, opp_pts, pts, reb, ast, stl, blk, fg3m, tov, minutes";
async function findPlayerGames(db: any, a: any) {
  let q = db.from("v_player_games").select(COLS, { count: "exact" }).eq("season_type", a.season_type === "Playoffs" ? "Playoffs" : "Regular Season");
  if (a.player) q = q.ilike("full_name", `%${String(a.player).replace(/[%_]/g, "").slice(0, 40)}%`);
  for (const s of STATS) { if (a.min?.[s] != null) q = q.gte(s, Number(a.min[s])); if (a.max?.[s] != null) q = q.lte(s, Number(a.max[s])); }
  const o = opp(a.opponent); if (o) q = q.eq("opponent_abbr", o);
  if (a.season) q = q.eq("season_id", String(a.season));
  if (a.wl === "W" || a.wl === "L") q = q.eq("wl", a.wl);
  const order = String(a.order ?? "recent");
  q = order === "oldest" ? q.order("game_date", { ascending: true }) : STATS.includes(order as any) ? q.order(order, { ascending: false }).order("game_date", { ascending: false }) : q.order("game_date", { ascending: false });
  const { data, count, error } = await q.limit(Math.min(10, Math.max(1, Number(a.limit) || 5)));
  if (error) return { error: error.message };
  return { count, rows: (data ?? []).map((r: any) => ({ player: r.full_name, date: r.game_date, opponent: r.opponent_abbr, home: r.is_home, result: `${r.wl} ${r.team_pts}-${r.opp_pts}`, pts: r.pts, reb: r.reb, ast: r.ast, stl: r.stl, blk: r.blk, fg3m: r.fg3m, tov: r.tov })) };
}
async function findTeamGames(db: any, a: any) {
  let q = db.from("games").select("game_date, season_id, opponent_abbr, is_home, wl, team_pts, opp_pts").eq("season_type", a.season_type === "Playoffs" ? "Playoffs" : "Regular Season");
  const o = opp(a.opponent); if (o) q = q.eq("opponent_abbr", o);
  if (a.season) q = q.eq("season_id", String(a.season));
  if (a.home === true || a.home === false) q = q.eq("is_home", a.home);
  if (a.min_pts != null) q = q.gte("team_pts", Number(a.min_pts));
  if (a.min_opp_pts != null) q = q.gte("opp_pts", Number(a.min_opp_pts));
  const { data, error } = await q.limit(4000);
  if (error) return { error: error.message };
  let rows = ((data as any[]) ?? []).map((g) => ({ ...g, margin: g.team_pts - g.opp_pts }));
  if (a.wl === "W" || a.wl === "L") rows = rows.filter((g) => g.wl === a.wl);
  if (a.min_margin != null) rows = rows.filter((g) => g.margin >= Number(a.min_margin));
  if (a.max_margin != null) rows = rows.filter((g) => g.margin <= Number(a.max_margin));
  const w = rows.filter((g) => g.wl === "W").length, l = rows.filter((g) => g.wl === "L").length;
  const order = String(a.order ?? "recent");
  rows.sort((x, y) => order === "oldest" ? x.game_date.localeCompare(y.game_date) : order === "margin_desc" ? y.margin - x.margin : order === "margin_asc" ? x.margin - y.margin : order === "pts_desc" ? y.team_pts - x.team_pts : y.game_date.localeCompare(x.game_date));
  return { count: rows.length, record: `${w}-${l}`, rows: rows.slice(0, Math.min(10, Number(a.limit) || 5)).map((g) => ({ date: g.game_date, opponent: g.opponent_abbr, home: g.is_home, result: `${g.wl} ${g.team_pts}-${g.opp_pts}`, margin: g.margin })) };
}
async function leaders(db: any, a: any) {
  const { data, error } = await db.rpc("lab_leaders", { p_stat: STATS.includes(a.stat) ? a.stat : "pts", p_season: a.season ?? null, p_season_type: a.season_type === "Playoffs" ? "Playoffs" : "Regular Season", p_mode: ["total", "per_game", "single_game"].includes(a.mode) ? a.mode : "total", p_limit: Math.min(10, Number(a.limit) || 5) });
  if (error) return { error: error.message };
  return { rows: data };
}

const statProps = Object.fromEntries(STATS.map((s) => [s, { type: "number" }]));
const TOOLS = [
  { name: "find_player_games", description: "Raptors player box scores since 1995-96 (Raptors players only). Filter by player (name or part), minimum/maximum stats, opponent, season ('2026-27' style), result. Returns the total count of matching games and up to 10 rows.",
    input_schema: { type: "object", properties: { player: { type: "string" }, min: { type: "object", properties: statProps }, max: { type: "object", properties: statProps }, opponent: { type: "string", description: "team nickname or 3-letter code" }, season: { type: "string" }, season_type: { type: "string", enum: ["Regular Season", "Playoffs"] }, wl: { type: "string", enum: ["W", "L"] }, order: { type: "string", enum: ["recent", "oldest", ...STATS] }, limit: { type: "number" } } } },
  { name: "find_team_games", description: "Raptors team results since 1995-96. Filter by opponent, season, home/away, result, points, margin. Returns count, W-L record of the matches, and up to 10 rows.",
    input_schema: { type: "object", properties: { opponent: { type: "string" }, season: { type: "string" }, season_type: { type: "string", enum: ["Regular Season", "Playoffs"] }, home: { type: "boolean" }, wl: { type: "string", enum: ["W", "L"] }, min_pts: { type: "number" }, min_opp_pts: { type: "number" }, min_margin: { type: "number" }, max_margin: { type: "number" }, order: { type: "string", enum: ["recent", "oldest", "margin_desc", "margin_asc", "pts_desc"] }, limit: { type: "number" } } } },
  { name: "leaders", description: "Raptors franchise leaders in one stat: career totals with the Raptors, per-game averages (20+ games), or best single games. Optional season.",
    input_schema: { type: "object", properties: { stat: { type: "string", enum: [...STATS] }, mode: { type: "string", enum: ["total", "per_game", "single_game"] }, season: { type: "string" }, season_type: { type: "string", enum: ["Regular Season", "Playoffs"] }, limit: { type: "number" } }, required: ["stat"] } },
  { name: "answer", description: "Give the final answer. Call exactly once, last.",
    input_schema: { type: "object", properties: {
      can_answer: { type: "boolean", description: "false if the data can't answer it (e.g. play-by-play, contracts, other teams' players, opinions)" },
      headline: { type: "string", description: "the answer in max 14 words, punchy" },
      detail: { type: "string", description: "one or two sentences of context, max 40 words" },
      rows: { type: "array", items: { type: "object", properties: { label: { type: "string" }, value: { type: "string" }, note: { type: "string" } }, required: ["label", "value"] }, description: "up to 4 supporting rows for the card" },
    }, required: ["can_answer", "headline"] } },
];
const SYSTEM = `You are the Purple Dinos Lab, answering a Raptors fan's stats question on X. You can only use the lookups provided, which cover Toronto Raptors box scores and results since 1995-96 (regular season and playoffs). Look things up before answering; never answer from memory. Every number you write must appear in a lookup result. If the question needs data you don't have (other teams' players, play-by-play, clutch splits, salaries, opinions), call answer with can_answer=false. Every lookup defaults to the regular season; only say "playoffs" if you ran a lookup with season_type Playoffs. Be exact about what you checked, e.g. "regular season, since 1995-96". Voice: crisp, a little fun, Canadian spelling, no hashtags.`;

async function claude(messages: any[]) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 2000, system: SYSTEM, tools: TOOLS, tool_choice: { type: "auto" }, messages }),
  });
  const b: any = await res.json().catch(() => ({}));
  await logClaude("ask_the_lab", b);
  if (!res.ok) throw new Error(`Claude ${res.status}: ${JSON.stringify(b).slice(0, 200)}`);
  return b;
}

export async function answerQuestion(db: any, question: string) {
  const messages: any[] = [{ role: "user", content: `Question from a fan: ${question}` }];
  const log: any[] = [];
  for (let turn = 0; turn < 5; turn++) {
    const b = await claude(messages);
    const calls = (b.content ?? []).filter((c: any) => c.type === "tool_use");
    const final = calls.find((c: any) => c.name === "answer");
    if (final) return { answer: final.input, log };
    if (!calls.length) break;
    messages.push({ role: "assistant", content: b.content });
    const results = [];
    for (const c of calls) {
      const out = c.name === "find_player_games" ? await findPlayerGames(db, c.input) : c.name === "find_team_games" ? await findTeamGames(db, c.input) : c.name === "leaders" ? await leaders(db, c.input) : { error: "unknown tool" };
      log.push({ tool: c.name, input: c.input, out });
      results.push({ type: "tool_result", tool_use_id: c.id, content: JSON.stringify(out).slice(0, 6000) });
    }
    messages.push({ role: "user", content: results });
  }
  return { answer: { can_answer: false, headline: "" }, log };
}

// Every number in the answer has to come back from a lookup (or the question itself).
export function checkAnswer(ans: any, log: any[], question: string) {
  const ok = new Set<string>();
  for (const m of `${JSON.stringify(log.map((l) => l.out))} ${question}`.match(/\d+(?:\.\d+)?/g) ?? []) ok.add(String(Number(m)));
  for (let i = 0; i <= 10; i++) ok.add(String(i));
  ok.add("1995"); ok.add("96");
  const fine = (t: string) => (String(t ?? "").match(/\d+(?:\.\d+)?/g) ?? []).every((n) => ok.has(String(Number(n))));
  if (!ans?.can_answer || !ans.headline || !fine(ans.headline)) return null;
  return {
    headline: String(ans.headline).replace(/#\w+/g, "").slice(0, 120),
    detail: fine(ans.detail) ? String(ans.detail ?? "").slice(0, 280) : "",
    rows: ((ans.rows as any[]) ?? []).filter((r) => fine(r.label) && fine(r.value) && fine(r.note ?? "")).slice(0, 4),
  };
}

export async function runAsk(db: any, budgetMs = 60000) {
  const t0 = Date.now(), out: string[] = [];
  const live = (await setting(db, "posting_mode", "preview")) === "live";
  while (Date.now() - t0 < budgetMs) {
    const { data } = await db.from("lab_questions").select("*").eq("status", "queued").order("created_at").limit(1);
    const q = (data as any[])?.[0];
    if (!q) break;
    const { data: claimed } = await db.from("lab_questions").update({ status: "answering" }).eq("id", q.id).eq("status", "queued").select("id");
    if (!claimed?.length) continue;
    try {
      const { answer, log } = await answerQuestion(db, q.question);
      const checked = checkAnswer(answer, log, q.question);
      if (!checked) {
        await db.from("lab_questions").update({ status: "unanswerable", tool_log: log, answered_at: new Date().toISOString() }).eq("id", q.id);
        if (live && q.mention_id) await replyPlain(db, "The Lab can't answer that one from the box scores 🦖 It knows every Raptors game since 1995: try a player, a stat line or a matchup.", q.mention_id).catch(() => null);
        out.push(`ask #${q.id}: unanswerable`);
        continue;
      }
      await db.from("lab_questions").update({ status: "answered", answer: checked, tool_log: log, answered_at: new Date().toISOString() }).eq("id", q.id);
      if (live && q.mention_id) {
        const img = await fetch(`${SITE}/api/ask/card/${q.id}`, { cache: "no-store" });
        const media = img.ok ? [await xUploadImage(await img.arrayBuffer())] : undefined;
        const p = await xPost(`${checked.headline} 🦖`, media, q.mention_id);
        await db.from("x_usage").insert({ kind: "fan_ask_reply", units: 1, cost: 0.015 });
        await db.from("lab_questions").update({ reply_id: p.id }).eq("id", q.id);
      }
      out.push(`ask #${q.id}: answered`);
    } catch (e: any) {
      await db.from("lab_questions").update({ status: "failed", error: String(e?.message ?? e).slice(0, 300) }).eq("id", q.id);
      out.push(`ask #${q.id}: failed`);
    }
  }
  return out;
}
