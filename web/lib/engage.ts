/* eslint-disable @typescript-eslint/no-explicit-any */
// Engage board: finds Raptors posts worth replying to or quoting, drafts options from real game
// numbers, and logs what a human posted. NOTHING HERE POSTS TO X. The board hands the text to
// X's own compose screen; a person edits it and presses post from @PurpleDinosTO.
// House rule (amended 2026-12-02): hand-posted replies/quotes to team, league and media accounts only,
// under daily caps; the bot never replies to or quotes anyone who hasn't engaged with us first.
import { feedMode, setting, type FeedMode } from "./feed";
import { box } from "./ingame";
import { lintDraft } from "./engageLint";

const TZ = "America/Toronto";
const SCHEDULE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule";
const MODEL = "claude-sonnet-5-5";

export type DayType = "game" | "morning" | "off";
export const CAPS: Record<DayType, { reply: number; quote: number; perAccount: number }> = {
  game: { reply: 8, quote: 2, perAccount: 2 },
  morning: { reply: 3, quote: 1, perAccount: 1 },
  off: { reply: 3, quote: 0, perAccount: 1 },
};
const dayType = (m: FeedMode): DayType => (m === "live" || m === "postgame" || m === "gameday" ? "game" : m === "morning" ? "morning" : "off");

export const torontoDayStart = () => {
  const ymd = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
  // Toronto is UTC-5 in winter and UTC-4 in summer; take the offset X would use for "today".
  const off = new Date().toLocaleString("en-US", { timeZone: TZ, timeZoneName: "shortOffset" }).match(/GMT([+-]\d+)/)?.[1] ?? "-5";
  return new Date(`${ymd}T00:00:00${off.startsWith("-") ? "-" : "+"}${String(Math.abs(Number(off))).padStart(2, "0")}:00`).toISOString();
};

/* ---------- the current window ---------- */
async function schedule() {
  const res = await fetch(SCHEDULE, { next: { revalidate: 120 } });
  const j: any = res.ok ? await res.json() : {};
  return ((j?.events as any[]) ?? []).filter((e) => e?.date);
}

export async function currentWindow() {
  const mode = await feedMode().catch(() => "offday" as FeedMode);
  const events = await schedule().catch(() => []);
  const now = Date.now();
  const next = events.filter((e) => Date.parse(e.date) > now).sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0];
  const tipIn = next ? (Date.parse(next.date) - now) / 60000 : null;
  const LABEL: Record<FeedMode, [string, string]> = {
    live: ["In-game", "One reply at most, only for a real moment. Wait for the Final if nothing stands out."],
    postgame: ["Post-game", "Highest-value window. Reply to the team's final post first, then presser quotes from reporters."],
    morning: ["Morning after", "Reply to recaps and columns with the one number they missed."],
    gameday: tipIn != null && tipIn <= 90
      ? ["Pre-game: lineups", "Quote the starting lineup or injury news with one matchup number."]
      : ["Game day", "Quiet until lineups, about 60 to 90 minutes before tip. Save your caps for tonight."],
    offday: ["Off day", "Reply only when we have a real number to add."],
    quiet: ["Quiet stretch", "No games nearby. Reply only when we have a real number to add."],
  };
  const [label, advice] = LABEL[mode];
  return { mode, day: dayType(mode), label, advice, caps: CAPS[dayType(mode)] };
}

/* ---------- candidates ---------- */
export type Candidate = {
  id: string; source: "feed" | "highlights"; handle: string; text: string; created_at: string;
  replies: number; likes: number; reposts: number; quotes: number; rank: number; ageMin: number;
};

export async function candidates(db: any, mode: FeedMode) {
  const hours = mode === "live" || mode === "postgame" ? 4 : 14;
  const since = new Date(Date.now() - hours * 3600000).toISOString();
  const [{ data: writers }, { data: feed }, { data: hl }, { data: done }] = await Promise.all([
    db.from("feed_accounts").select("user_id").eq("lane", "writers").eq("active", true),
    db.from("feed_posts").select("id, author_id, handle, text, created_at, metrics").eq("raptors", true).eq("hidden", false).gte("created_at", since).limit(200),
    db.from("highlights").select("id, handle, text, created_at, metrics").eq("hidden", false).is("dup_of", null).gte("created_at", since).limit(200),
    db.from("engage_log").select("post_id").gte("posted_at", new Date(Date.now() - 3 * 86400000).toISOString()),
  ]);
  // Media and podcast writers only (the Community lane is fans; they stay off this board).
  const ok = new Set(((writers as any[]) ?? []).map((w) => w.user_id));
  const used = new Set(((done as any[]) ?? []).map((d) => d.post_id));
  const now = Date.now();
  const mk = (p: any, source: Candidate["source"]): Candidate => {
    const m = p.metrics ?? {};
    const ageMin = Math.max(1, (now - Date.parse(p.created_at)) / 60000);
    const likes = Number(m.like_count ?? 0), reposts = Number(m.retweet_count ?? 0), quotes = Number(m.quote_count ?? 0), replies = Number(m.reply_count ?? 0);
    // Engagement per hour, decayed: replies near the top of a fresh, busy thread get seen.
    const rank = (likes + 2 * reposts + 3 * quotes + replies + 1) / Math.pow(ageMin / 60 + 1, 1.3);
    return { id: p.id, source, handle: p.handle ?? "", text: p.text ?? "", created_at: p.created_at, replies, likes, reposts, quotes, rank, ageMin: Math.round(ageMin) };
  };
  const all = [
    ...((feed as any[]) ?? []).filter((p) => ok.has(p.author_id) && p.handle).map((p) => mk(p, "feed")),
    ...((hl as any[]) ?? []).filter((p) => p.handle && p.text).map((p) => mk(p, "highlights")),
  ].filter((c) => !used.has(c.id));
  return all.sort((a, b) => b.rank - a.rank).slice(0, 15);
}

export async function todayLog(db: any) {
  const { data } = await db.from("engage_log").select("post_id, handle, kind, text, posted_at").gte("posted_at", torontoDayStart()).order("posted_at", { ascending: false });
  const rows = (data as any[]) ?? [];
  const perAccount: Record<string, number> = {};
  for (const r of rows) if (r.handle) perAccount[r.handle.toLowerCase()] = (perAccount[r.handle.toLowerCase()] ?? 0) + 1;
  return { rows, replies: rows.filter((r) => r.kind === "reply").length, quotes: rows.filter((r) => r.kind === "quote").length, perAccount };
}

/* ---------- facts: the numbers a draft may use ---------- */
export async function gameFacts() {
  const events = await schedule();
  const now = Date.now();
  const ev = events.filter((e) => Date.parse(e.date) < now && now - Date.parse(e.date) < 96 * 3600000).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0];
  const next = events.filter((e) => Date.parse(e.date) > now).sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0];
  const nextGame = next ? {
    opponent: next.competitions?.[0]?.competitors?.find((c: any) => c?.team?.abbreviation !== "TOR")?.team?.displayName,
    tip_toronto: new Date(next.date).toLocaleString("en-CA", { timeZone: TZ, weekday: "short", hour: "numeric", minute: "2-digit" }),
  } : null;
  if (!ev) return { last_game: null, next_game: nextGame };
  const comp = ev.competitions?.[0] ?? {};
  const side = (us: boolean) => ((comp.competitors as any[]) ?? []).find((c) => (c?.team?.abbreviation === "TOR") === us);
  const tor = side(true), opp = side(false);
  const quarters = (c: any) => ((c?.linescores as any[]) ?? []).map((l) => Number(l.value ?? l.displayValue ?? 0));
  const b = await box(String(ev.id)).catch(() => null);
  const line = (p: any) => ({ name: p.name, min: p.minutes, pts: p.pts, reb: p.reb, ast: p.ast, stl: p.stl, blk: p.blk, tov: p.tov, fg: `${p.fgm}-${p.fga}`, three: `${p.fg3m}-${p.fg3a}`, ft: `${p.ftm}-${p.fta}`, plus_minus: p.plus_minus });
  const tot = (t: any) => t ? { fg: `${t.fgm}-${t.fga}`, three: `${t.fg3m}-${t.fg3a}`, ft: `${t.ftm}-${t.fta}`, reb: t.reb, oreb: t.oreb, ast: t.ast, tov: t.tov, stl: t.stl, blk: t.blk } : null;
  return {
    last_game: {
      date: new Date(ev.date).toLocaleDateString("en-CA", { timeZone: TZ }),
      status: comp.status?.type?.description ?? ev.status?.type?.description ?? "",
      opponent: opp?.team?.displayName,
      score: { raptors: Number(tor?.score?.value ?? tor?.score ?? 0), opponent: Number(opp?.score?.value ?? opp?.score ?? 0) },
      by_quarter: { raptors: quarters(tor), opponent: quarters(opp) },
      raptors_players: b ? [...b.tor.players].sort((x, y) => y.minutes - x.minutes).slice(0, 10).map(line) : [],
      opponent_top: b ? [...b.opp.players].sort((x, y) => y.pts - x.pts).slice(0, 3).map(line) : [],
      team_totals: b ? { raptors: tot(b.tor.tot), opponent: tot(b.opp.tot) } : null,
    },
    next_game: nextGame,
  };
}

/* ---------- recent form: what a "stretch" actually looks like ---------- */
export async function recentForm(db: any, postText: string) {
  const { currentSeason } = await import("./nba");
  const { data } = await db.from("v_player_games").select("game_date, wl, full_name, minutes, pts, reb, ast, fgm, fga, fg3m, fg3a, ftm, fta")
    .eq("season_id", currentSeason()).order("game_date", { ascending: false }).limit(400);
  const rows = (data as any[]) ?? [];
  const dates = [...new Set(rows.map((r) => r.game_date))].slice(0, 8);
  const recent = rows.filter((r) => dates.includes(r.game_date) && Number(r.minutes) > 0);
  const lo = postText.toLowerCase();
  const names = [...new Set(recent.map((r) => r.full_name as string))];
  const named = names.filter((n) => lo.includes(n.toLowerCase()) || n.split(" ").slice(1).some((p) => p.length > 3 && lo.includes(p.toLowerCase())) || lo.includes(n.split(" ")[0].toLowerCase()) && n.split(" ")[0].length > 4);
  const pick = named.slice(0, 3); // only players the post is about
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const team = dates.map((d) => rows.find((r) => r.game_date === d)?.wl).filter(Boolean);
  return pick.map((n) => {
    const g = recent.filter((r) => r.full_name === n);
    const sum = (k: string) => g.reduce((a, r) => a + Number(r[k] ?? 0), 0);
    return {
      player: n, games: g.length, team_record_in_span: `${team.filter((w) => w === "W").length}-${team.filter((w) => w === "L").length}`,
      ppg: r1(sum("pts") / g.length), rpg: r1(sum("reb") / g.length), apg: r1(sum("ast") / g.length),
      fg: `${sum("fgm")}-${sum("fga")}`, three: `${sum("fg3m")}-${sum("fg3a")}`, ft: `${sum("ftm")}-${sum("fta")}`,
    };
  });
}

/* ---------- drafting ---------- */
const PROMPT_V = 2; // bump to stop serving drafts cached under an older prompt
const VOICE = `You draft replies and quote posts for @PurpleDinosTO, a Toronto Raptors fan account. One person reads your drafts, edits them and posts by hand.

THE ONLY GOAL: the original poster (usually a beat writer or podcaster who watched every minute) reads the reply and WANTS to answer it. Many other fans should want to pile in too.

The poster already knows the box score. A reply that recites stats he has seen ("39 on 17-32, still a loss") gives him nothing to answer and gets ignored. Stats are allowed only as the one piece of evidence behind a take, never as the point of the reply.

Before writing, find the poster's actual claim or feeling (e.g. "this is the best stretch since playoff Kawhi"). Every draft must engage THAT claim. Then use one of these moves, each draft a different one:
- push_back: disagree with a specific, defensible counter he would feel the need to defend against. Name the counterexample.
- go_further: accept the claim and raise the stakes in a way that is debatable ("I'd go further: ...").
- the_comparison: name a specific other stretch, player or moment he would have an opinion on (a Raptors memory works well: DeMar's 2018 run, Lowry in 2016, Kawhi's 2019 East finals, Siakam's 2022 stretch). Use names and seasons, not stats you were not given.
- the_tension: pull on the part of the post he left open (here: great play but no wins) and say what you think it means.
- his_call: ask for his judgment on a genuinely contested, specific choice only someone who covers the team could answer. Never a question with an obvious answer, never a yes/no he would shrug at.

Rules:
- Use ONLY numbers that appear in FACTS or in the POST. Years and seasons are fine. Never invent a stat. Most good replies need no number at all.
- Talk like a fan replying to someone you read every day, not like an analyst. First person is good. Short beats long.
- Take a side. No hedging. No generic reactions ("brutal", "wild", "unreal", "great point", "so true", "love this").
- Never summarise or praise the post. Never restate what he said back to him.
- No emoji, hashtags, links, @mentions, exclamation marks, ALL CAPS or long dashes. No "not just X, it's Y". No "Thoughts?".
- Nothing about injuries' medical details, players' personal lives, or the poster as a person.
- Vary length: at least one draft under 15 words.
Write exactly three drafts with three different moves. Mark each kind "reply" or "quote" ("quote" only if it reads on its own without the thread).
Return them by calling write_drafts once.`;

export async function draftFor(db: any, c: { id: string; source: string; handle: string; text: string }) {
  const { data: had } = await db.from("engage_drafts").select("drafts, facts").eq("post_id", c.id).maybeSingle();
  if (had?.drafts?.length && had.facts?.v === PROMPT_V) return had.drafts as any[];
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("no model key");
  const facts: any = { v: PROMPT_V, ...(await gameFacts().catch(() => ({ last_game: null, next_game: null }))), recent_form: await recentForm(db, c.text).catch(() => []) };
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: await setting(db, "engage_model", MODEL), max_tokens: 8000, system: VOICE,
      tools: [{
        name: "write_drafts", description: "Return the three drafts.", strict: true,
        input_schema: { type: "object", additionalProperties: false, required: ["drafts"], properties: { drafts: { type: "array", items: { type: "object", additionalProperties: false, required: ["format", "kind", "text"], properties: { format: { type: "string" }, kind: { type: "string", enum: ["reply", "quote"] }, text: { type: "string" } } } } } },
      }],
      // Forced tool_choice ("tool"/"any") returns 400 on current models; auto + the system prompt's instruction instead.
      tool_choice: { type: "auto" },
      output_config: { effort: "low" },
      messages: [{ role: "user", content: `POST by @${c.handle}:\n${c.text}\n\nFACTS (Toronto time, from the box score):\n${JSON.stringify(facts)}` }],
    }),
  });
  const j: any = await res.json().catch(() => ({}));
  const raw = ((j.content ?? []).find((x: any) => x.type === "tool_use")?.input?.drafts as any[]) ?? [];
  if (!raw.length) {
    console.error("engage draft failed", res.status, JSON.stringify(j).slice(0, 500));
    throw new Error(`model ${res.status}: ${String(j?.error?.message ?? j?.stop_reason ?? "no drafts").slice(0, 120)}`);
  }
  // A number that isn't in the facts or the post means a made-up stat: drop that draft.
  const okNums = new Set([...(JSON.stringify(facts).match(/\d+/g) ?? []), ...(c.text.match(/\d+/g) ?? [])]);
  const drafts = raw
    .map((d) => ({ format: String(d.format ?? ""), kind: d.kind === "quote" ? "quote" : "reply", text: String(d.text ?? "").trim() }))
    .filter((d) => (d.text.match(/\d+/g) ?? []).every((n) => okNums.has(n) || /^(19[5-9]\d|20[0-4]\d)$/.test(n))) // years are fine
    .filter((d) => lintDraft(d.text).block.length === 0)
    .slice(0, 3);
  await db.from("engage_drafts").upsert({ post_id: c.id, source: c.source, drafts, facts });
  return drafts;
}

export async function logPosted(db: any, row: { post_id: string; handle: string; kind: "reply" | "quote"; text: string }) {
  return db.from("engage_log").insert(row);
}
