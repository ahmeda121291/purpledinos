/* eslint-disable @typescript-eslint/no-explicit-any */
// The daily Vibe Check: how Raptors Twitter feels, scored 0-100 and described in a
// Toronto voice. Once a day (8:30 ET, before the 9 AM daily email, when last night's reaction has settled) we sample
// ~60 of the most-engaged public fan posts from the last 24 hours (X sorts by relevance,
// and we only pay for those 60) plus our writers' posts, which we already have for free.
import { xGet } from "./x";
import { setSetting, setting } from "./feed";
import { logClaude } from "@/lib/aiUsage";

const TZ = "America/Toronto";
const READ = 0.005, SAMPLE = 60;
const FALLBACK_MODEL = "claude-sonnet-5-5";
const et = (t: number | string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), min: Number(p.minute) };
};
const decode = (s: string) => String(s ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const words = (s: string) => String(s ?? "").trim().split(/\s+/).filter(Boolean).length;
const PROFANE = /\b(f+u+c*k+\w*|sh[i1]t\w*|b[i1]tch\w*|c[u*]nt|d[i1]ck\w*|p[u*]ssy|ass(hole)?|bastard|retard\w*|f[a@]g\w*|n[i1]gg\w*|whore|slut)\b/i;
const tidy = (s: any, max: number) => {
  const t = decode(String(s ?? "")).replace(/@\w+/g, "").replace(/#\w+/g, "").replace(/\s+/g, " ").trim();
  if (!t || PROFANE.test(t)) return "";
  return words(t) <= max ? t : t.split(" ").slice(0, max).join(" ").replace(/[,;:\-–—]+$/, "") + "…";
};

export async function sampleFans(db: any, sinceMs = Date.now() - 24 * 3600000) {
  const res = await xGet("/2/tweets/search/recent", {
    // Opinions, not news: no links, no retweets, no team account, English.
    query: `(raptors OR #Raptors OR #WeTheNorth OR "we the north") -is:retweet -has:links -from:Raptors -from:PurpleDinosTO lang:en`,
    sort_order: "relevancy", max_results: String(SAMPLE),
    start_time: new Date(sinceMs).toISOString(),
    "tweet.fields": "created_at,public_metrics,note_tweet",
  });
  const posts = (res.data as any[]) ?? [];
  await db.from("x_usage").insert({ kind: "vibe_posts", units: posts.length, cost: posts.length * READ });
  return posts.map((p) => ({ t: decode(p.note_tweet?.text ?? p.text).replace(/@\w+/g, "@x").slice(0, 280), likes: Number(p.public_metrics?.like_count ?? 0), at: p.created_at }));
}

async function context(db: any) {
  const { data: games } = await db.from("games").select("game_date, wl, team_pts, opp_pts, opponent_abbr, is_home").order("game_date", { ascending: false }).limit(10);
  const g = (games as any[]) ?? [];
  let streak = 0; for (const x of g) { if (x.wl === g[0]?.wl) streak++; else break; }
  const { data: season } = await db.from("seasons").select("season_id, wins, losses").order("season_id", { ascending: false }).limit(1).maybeSingle();
  const { data: prev } = await db.from("vibe_checks").select("check_date, score, label").order("check_date", { ascending: false }).limit(3);
  const { data: box } = g[0] ? await db.from("v_player_games").select("full_name, pts, reb, ast, game_date").eq("game_date", g[0].game_date).order("pts", { ascending: false }).limit(5) : { data: [] };
  return {
    last_game_box: ((box as any[]) ?? []).map((b) => `${b.full_name} ${b.pts} pts, ${b.reb} reb, ${b.ast} ast`),
    record: season ? `${season.wins}-${season.losses}` : null,
    last_game: g[0] ? { date: g[0].game_date, result: g[0].wl, score: `${g[0].team_pts}-${g[0].opp_pts}`, vs: g[0].opponent_abbr, home: g[0].is_home } : null,
    streak: g[0] ? `${streak}${g[0].wl}` : null,
    last10: `${g.filter((x) => x.wl === "W").length}-${g.filter((x) => x.wl === "L").length}`,
    recent_vibe_checks: prev ?? [],
  };
}

const VOICE = `You are the Purple Dinos Vibe Check: once a day you read the room on Raptors Twitter and say how the fanbase feels.
Voice: a smart, plain-spoken Toronto sports writer. Clear, confident, dry wit at most. Write like a good beat writer's tweet, not a fan account doing a bit: no slang (no "ahlie", "styll", "bare", "fam", "say less", "mandem", "moving mad", "wallahi", "lowkey"), no misspellings for effect, no ALL CAPS, no exclamation marks, no hype words like "insane" or "cooking". Understatement beats drama.

Score 0-100 for the fanbase's mood right now: 0 = rock bottom, lottery tabs open; 50 = shrugging; 100 = planning the parade route on Bay Street. Score the POSTS, not the record: a losing team's fans can be giddy about a young player, a winning team's fans can be fed up. Use CONTEXT for why. If RECENT_VIBE_CHECKS exist, a big swing should have a reason.

Write:
- label: 2-4 plain words for the mood (e.g. "Quietly hopeful", "Frustrated", "Believers again", "Bracing for impact", "Cautiously optimistic", "Fed up").
- emoji: one emoji that captures it.
- summary: 2 sentences, max 40 words total, what the fanbase is feeling and why.
- themes: exactly 3, each {title: max 5 words, take: max 18 words}, the main conversations, described in your words.
- hot: the Raptor getting the most love {name, why: max 10 words}. cold: the Raptor (or coach/front office) taking the most heat {name, why: max 10 words}. null if there isn't a clear one.
- words: 3 plain single words that sum up the timeline.
Facts: stats and results must come from CONTEXT or be repeated across several posts. Don't name opposing players unless CONTEXT does. When unsure of a fact, describe the feeling instead.
Rules: never quote or name ordinary fans, never use handles, paraphrase only. No profanity. Players, coaches and executives can be named. Canadian spelling.
Publish by calling write_vibes exactly once.`;

const TOOL = {
  name: "write_vibes", description: "Publish today's Vibe Check.",
  input_schema: {
    type: "object",
    properties: {
      score: { type: "number" }, label: { type: "string" }, emoji: { type: "string" }, summary: { type: "string" },
      themes: { type: "array", items: { type: "object", properties: { title: { type: "string" }, take: { type: "string" } }, required: ["title", "take"] } },
      hot: { type: ["object", "null"], properties: { name: { type: "string" }, why: { type: "string" } } },
      cold: { type: ["object", "null"], properties: { name: { type: "string" }, why: { type: "string" } } },
      words: { type: "array", items: { type: "string" } },
    },
    required: ["score", "label", "emoji", "summary", "themes", "words"],
  },
};

async function callClaude(model: string, user: string) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model, max_tokens: 8000, system: VOICE, tools: [TOOL], tool_choice: { type: "auto" }, messages: [{ role: "user", content: user }] }),
  });
  const b: any = await res.json().catch(() => ({}));
  await logClaude("vibe_check", b);
  if (!res.ok) { const e: any = new Error(`Claude ${res.status}: ${JSON.stringify(b).slice(0, 200)}`); e.status = res.status; throw e; }
  const call = (b.content ?? []).find((c: any) => c.type === "tool_use");
  if (call?.input) return call.input;
  const text = (b.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text ?? "").join("");
  const i = text.indexOf("{"), j = text.lastIndexOf("}");
  if (i < 0 || j <= i) throw new Error("no vibes");
  return JSON.parse(text.slice(i, j + 1));
}

// One whole emoji, including joined sequences like 😮‍💨.
const firstGrapheme = (s: any) => { const it = new Intl.Segmenter("en", { granularity: "grapheme" }).segment(String(s ?? "").trim())[Symbol.iterator]().next(); return it.done ? "" : it.value.segment; };
// Drop any sentence with a number that isn't in the material.
// Numbers written as words count too ("fifteen straight losses" gets the same check as "15").
const WORDNUM: Record<string, number> = { eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };
const numsIn = (x: string) => [...(x.match(/\d+(?:\.\d+)?/g) ?? []), ...((x.toLowerCase().match(/\b(eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\b/g) ?? []).map((w) => String(WORDNUM[w])))];
const numbersOk = (text: string, ok: Set<string>) => numsIn(text).every((n) => ok.has(String(Number(n))));
const keep = (text: string, ok: Set<string>) => text.split(/(?<=[.!?…])\s+/).filter((x) => numbersOk(x, ok)).join(" ").trim();

// Two readings: the morning read (8:30, last 24 hours, in time for the 9 AM daily email) and a post-game read about 40 minutes
// after the Final, from posts since tip-off, so a big win or a bad loss moves the score that night.
async function dueReading(db: any, now: ReturnType<typeof et>) {
  const { data: today } = await db.from("vibe_checks").select("reading, updated_at").eq("check_date", now.date).maybeSingle();
  const { data: fin } = await db.from("x_posts").select("dedupe_key, posted_at").eq("post_type", "final").eq("status", "posted").order("posted_at", { ascending: false }).limit(1).maybeSingle();
  const finAge = fin?.posted_at ? Date.now() - Date.parse(fin.posted_at) : Infinity;
  if (fin && finAge >= 40 * 60000 && finAge < 4 * 3600000 && (await setting(db, "vibes_postgame_for", "")) !== fin.dedupe_key)
    return { reading: "postgame", since: Date.parse(fin.posted_at) - 3.5 * 3600000, key: fin.dedupe_key };
  const morningDone = today && Date.parse(today.updated_at) >= Date.parse(`${now.date}T08:30:00-05:00`);
  if (now.hour * 60 + now.min >= 510 && !morningDone) return { reading: "morning", since: Date.now() - 24 * 3600000, key: "" };
  return null;
}

export async function runVibes(db: any, opts: { force?: boolean } = {}) {
  const now = et(Date.now());
  let due: { reading: string; since: number; key: string } | null = { reading: "morning", since: Date.now() - 24 * 3600000, key: "" };
  if (!opts.force) {
    if ((await setting(db, "vibe_mode", "live")) !== "live") return [];
    due = await dueReading(db, now);
    if (!due) return [];
    if (due.key) await setSetting(db, "vibes_postgame_for", due.key); // claim it so two runs can't both read
  }
  // A post-game read keeps the number it replaces, so the swing can be shown.
  let prior: number | null = null;
  if (due.reading === "postgame") {
    const { data: last } = await db.from("vibe_checks").select("score, reading, prior_score, check_date").order("check_date", { ascending: false }).limit(1).maybeSingle();
    prior = last ? (last.reading === "postgame" && last.check_date === now.date ? last.prior_score : last.score) : null;
  }
  const [fans, ctx, { data: writers }] = await Promise.all([
    sampleFans(db, due.since),
    context(db),
    db.from("v_feed").select("text, score").eq("raptors", true).gte("created_at", new Date(due.since).toISOString()).order("score", { ascending: false }).limit(25),
  ]);
  const w = ((writers as any[]) ?? []).map((x) => ({ t: decode(x.text).replace(/@\w+/g, "@x").slice(0, 280) }));
  if (fans.length + w.length < 8) return [`vibes: only ${fans.length + w.length} posts, skipped`];
  const when = due.reading === "postgame" ? "POST-GAME READ: these posts are from tip-off to now. Score how fans feel right after this game; a result like this should move the needle." : "MORNING READ: the last 24 hours.";
  const user = `${when}\n\nCONTEXT:\n${JSON.stringify(ctx)}\n\nFAN POSTS (most engaged first):\n${fans.map((p) => `- (${p.likes} likes) ${p.t}`).join("\n")}\n\nBEAT WRITERS:\n${w.map((p) => `- ${p.t}`).join("\n")}\n\nRead the room and publish today's Vibe Check with write_vibes.`;
  const preferred = await setting(db, "fan_model", "claude-fable-5-2");
  let raw: any, model = preferred;
  const complete = (r: any) => r && Number.isFinite(Number(r.score)) && r.label && r.summary && (r.themes?.length ?? 0) >= 2 && (r.words?.length ?? 0) >= 2;
  try { raw = await callClaude(preferred, user); } catch { raw = null; }
  // Missing or cut-off answer: the reliable model gets one go.
  if (!complete(raw) && preferred !== FALLBACK_MODEL) { model = FALLBACK_MODEL; raw = await callClaude(FALLBACK_MODEL, user); }
  if (!complete(raw)) return ["vibes: incomplete answer, kept yesterday's"];

  const ok = new Set<string>(); for (const m of user.match(/\d+(?:\.\d+)?/g) ?? []) ok.add(String(Number(m)));
  for (let i = 0; i <= 10; i++) ok.add(String(i));
  const pair = (x: any) => (x?.name && !PROFANE.test(x.name) ? { name: String(x.name).slice(0, 40), why: keep(tidy(x.why, 12), ok) } : null);
  const row = {
    check_date: now.date,
    score: Math.max(0, Math.min(100, Math.round(Number(raw.score) || 50))),
    label: tidy(raw.label, 5) || "Shrugging",
    emoji: firstGrapheme(raw.emoji) || "🦖",
    summary: keep(tidy(raw.summary, 45), ok),
    themes: ((raw.themes as any[]) ?? []).slice(0, 3).map((t) => ({ title: tidy(t.title, 6), take: keep(tidy(t.take, 22), ok) })).filter((t) => t.title && t.take),
    hot: pair(raw.hot), cold: pair(raw.cold),
    words: ((raw.words as any[]) ?? []).map((x) => tidy(x, 1).replace(/[^\p{L}'-]/gu, "")).filter(Boolean).slice(0, 3),
    sample: { fans: fans.length, writers: w.length },
    context: ctx, model, reading: due.reading, updated_at: new Date().toISOString(), prior_score: prior,
  };
  await db.from("vibe_checks").upsert(row);
  return [`vibes (${due.reading}): ${row.score} · ${row.label} ${row.emoji} (${fans.length}+${w.length} posts)`];
}
