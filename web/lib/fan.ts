/* eslint-disable @typescript-eslint/no-explicit-any */
// Fan Diagnosis. Someone tweets "@PurpleDinosTO diagnose me", we read their recent Raptors
// posts (X's search filters to Raptors posts first, so we only pay for those), measure a few
// signals, have Claude write the diagnosis, check every claim, and reply with a share card.
//
// Cost control, in order: one diagnosis per person per 30 days (cached), a daily cap with a
// first-come waitlist, a separate monthly X budget, and a hard cap of 60 posts read each.
import { xGet, xPost, xUploadImage, xDelete } from "./x";
import { raptorsMatcher, setting, setSetting } from "./feed";
import { rosterTagger } from "./highlights";
import { ARCHETYPES, COMPS, LURKER, archetypeById, compById, type FanResult } from "./fanData";
import { SITE } from "./slug";
import { logClaude } from "@/lib/aiUsage";

const TZ = "America/Toronto";
const READ = 0.005, USER_READ = 0.01, POST = 0.015;
const MAX_POSTS = 50, THIN = 5, CACHE_DAYS = 30;
const ME = "PurpleDinosTO";
const FALLBACK_MODEL = "claude-sonnet-5-5";

const etParts = (iso: string | number) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), time: `${p.hour}:${p.minute}` };
};
const etToday = () => etParts(Date.now()).date;
const etDayStartISO = () => new Date(`${etToday()}T00:00:00-05:00`).toISOString();
const monthStartISO = () => { const d = new Date(); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0); return d.toISOString(); };
const clamp = (n: any, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));
const words = (s: string) => String(s ?? "").trim().split(/\s+/).filter(Boolean).length;
const norm = (s: string) => String(s ?? "").toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
const decode = (s: string) => String(s ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const validHandle = (h: string) => /^[A-Za-z0-9_]{1,15}$/.test(h);
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

const logX = (db: any, kind: string, units: number, cost: number) => (units || cost ? db.from("x_usage").insert({ kind, units, cost }) : null);
export async function fanSpend(db: any) {
  const { data } = await db.from("x_usage").select("cost").like("kind", "fan_%").gte("at", monthStartISO());
  return ((data as any[]) ?? []).reduce((s, r) => s + Number(r.cost ?? 0), 0);
}
async function fanBudget(db: any) { return Number(await setting(db, "fan_budget_month", "30")) || 30; }

/* ---------------- intent ---------------- */
// Leading "@a @b" is the reply chain, not something the person typed.
const body = (t: string) => decode(t).replace(/^(\s*@\w{1,15})+\s*/, "").trim();
const SELF = /\b(diagnose|diag|scan|read|roast|analy[sz]e|rate|test|do)\s+(me|myself|mine|my\s+(feed|account|tweets|timeline|fandom|page))\b|\b(my|me a|give me|run|get|want|do)\s+(a\s+|my\s+)?(fan\s+)?diagnosis\b|^\W*(diagnosis|diagnose)\W*(me|please|pls|plz)?\W*$|\bwhat\s+(kind|type|sort)\s+of\s+(raptors?\s+)?fan\s+am\s+i\b|\bfan\s+(card|test|type|diagnosis)\b/i;
const FRIEND = /\b(diagnose|diag|scan|read|roast|analy[sz]e|rate|do)\s+@(\w{1,15})/i;
const DELETE = /\b(delete|remove|erase|take\s+down|undo)\b[^.]{0,40}\b(diagnosis|card|result|me|mine|it)\b/i;
const WIRE = /\b(add me to (the|your) (wire|feed|list)|(join|apply (to|for)|get me on) the wire|wire me)\b/i;
const ASK = /^\s*(lab|ask the lab)\s*[:,-]?\s+\S/i;
export function classify(text: string): "self" | "friend" | "delete" | "wire" | "ask" | null {
  const b = body(text);
  if (WIRE.test(b)) return "wire";
  if (ASK.test(b)) return "ask";
  if (DELETE.test(b) && /\b(diagnos|card|result|delete me|remove me)/i.test(b)) return "delete";
  const f = b.match(FRIEND);
  if (f && f[2].toLowerCase() !== ME.toLowerCase() && !/^me$/i.test(f[2])) return "friend";
  if (SELF.test(b)) return "self";
  return null;
}

/* ---------------- reading their posts ---------------- */
export async function searchTheirPosts(db: any, handle: string) {
  const { clause } = await raptorsMatcher(db);
  const query = `from:${handle} ${clause} -is:retweet`;
  const fields = { "tweet.fields": "created_at,public_metrics,referenced_tweets,note_tweet,lang" };
  let mode = await setting(db, "fan_search", "all");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const params: Record<string, string> = { query, max_results: String(MAX_POSTS), ...fields };
      if (mode === "all") params.start_time = new Date(Date.now() - 90 * 86400000).toISOString();
      // Pages until we have MAX_POSTS (X sometimes returns short pages with a next_token).
      const posts: any[] = [];
      for (let page = 0; page < 4 && posts.length < MAX_POSTS; page++) {
        const path = mode === "all" ? "/2/tweets/search/all" : "/2/tweets/search/recent";
        const q = { ...params, max_results: String(Math.max(10, MAX_POSTS - posts.length)) };
        let res: any = null;
        for (let tries = 0; tries < 4 && !res; tries++) {
          try { res = await xGet(path, q); }
          catch (e: any) { if (/\b429\b/.test(String(e?.message)) && tries < 3) await new Promise((r) => setTimeout(r, 2000 * (tries + 1))); else throw e; }
        }
        posts.push(...((res.data as any[]) ?? []));
        if (!res.meta?.next_token) break;
        params.next_token = res.meta.next_token;
        if (mode === "all") await new Promise((r) => setTimeout(r, 1100)); // full-archive search allows 1 request a second
      }
      return { posts: posts.slice(0, MAX_POSTS), days: mode === "all" ? 90 : 7 };
    } catch (e: any) {
      // Full-archive search isn't on every plan: fall back to the last 7 days, once, for good.
      if (mode === "all" && /\b(400|401|403|404)\b/.test(String(e?.message))) { mode = "recent"; await setSetting(db, "fan_search", "recent"); continue; }
      throw e;
    }
  }
  return { posts: [], days: 7 };
}

const LEGENDS: [RegExp, string][] = [
  [/\b(vince|vinsanity|half man)\b/i, "Vince Carter"], [/\bkawhi\b/i, "Kawhi Leonard"], [/\blowry\b|\bkle\b/i, "Kyle Lowry"],
  [/\bderozan\b|\bdemar\b/i, "DeMar DeRozan"], [/\bbosh\b/i, "Chris Bosh"], [/\bsiakam\b|\bspicy p\b/i, "Pascal Siakam"],
  [/\bvanvleet\b|\bfvv\b|\bfred\b/i, "Fred VanVleet"], [/\banunoby\b|\bOG\b/, "OG Anunoby"], [/\bmasai\b|\bujiri\b/i, "Masai Ujiri"],
  [/\bbobby webster\b/i, "Bobby Webster"], [/\bdarko\b/i, "Darko Rajaković"], [/\bnick nurse\b|\bnurse\b/i, "Nick Nurse"],
  [/\bbargnani\b/i, "Andrea Bargnani"], [/\bgasol\b/i, "Marc Gasol"], [/\bibaka\b/i, "Serge Ibaka"], [/\bvalanciunas\b|\bJV\b/, "Jonas Valančiūnas"],
  [/\bdrake\b/i, "Drake"],
];
const BUCKETS: Record<string, RegExp> = {
  doom: /\b(it'?s over|cooked|done|embarrassing|pathetic|unwatchable|blow it up|fire|trash|washed|pain|again\?|ugh|sick of|tired of|hopeless|awful|brutal)\b/i,
  hope: /\b(let'?s go+|we'?re (so )?back|love (this|him|it)|proud|believe|beautiful|cooking|him\b|special|so good|excited|future)\b/i,
  stats: /\b(ts%?|true shooting|efg|net rating|on\/off|per 100|per-?36|usage|plus[- ]minus|\+\/-|ortg|drtg|bpm|epm|lebron|darko model|percentile|splits?)\b/i,
  refs: /\b(refs?|referees?|officiat\w*|whistle|foul(ed|s)?|free throws?|ft disparity|rigged|flop\w*|tech(nical)?)\b/i,
  trade: /\b(trade[sd]?|deadline|package|for (a|two) (first|seconds?)|swap|rumou?rs?|would you do)\b/i,
  tank: /\b(tank\w*|lottery|lotto|draft|pick|prospect|mock|odds)\b/i,
  front_office: /\b(front office|masai|webster|cap space|contract|extension|timeline|rebuild|process|ownership|mlse)\b/i,
  nostalgia: /\b(2019|ring|championship|title|purple|we the north|back in|remember when|the shot|bounce)\b/i,
  coach: /\b(darko|coach\w*|rotation|minutes|lineup|starting|timeout)\b/i,
};

export async function buildSignals(db: any, posts: any[], days: number) {
  const tag = await rosterTagger(db).catch(() => null);
  const first = posts.length ? posts[posts.length - 1].created_at : null;
  const dates = posts.map((p) => etParts(p.created_at).date);
  const minDate = dates.sort()[0];
  const { data: games } = minDate ? await db.from("games").select("game_date, wl, opponent_abbr").gte("game_date", new Date(Date.parse(minDate) - 86400000).toISOString().slice(0, 10)) : { data: [] };
  const byDate = new Map(((games as any[]) ?? []).map((g) => [g.game_date, g]));
  const prevDay = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);

  const players = new Map<string, number>();
  const buckets: Record<string, number> = Object.fromEntries(Object.keys(BUCKETS).map((k) => [k, 0]));
  const emoji = new Map<string, number>();
  let inGame = 0, afterL = 0, afterW = 0, late = 0, caps = 0, excl = 0, replies = 0, likes = 0;
  const swingNights = new Map<string, { d: number; h: number }>();
  const lines: string[] = [];
  for (const p of posts) {
    const text = decode(p.note_tweet?.text ?? p.text);
    const { date, hour, time } = etParts(p.created_at);
    const g = byDate.get(date), gPrev = byDate.get(prevDay(date));
    const night = g && hour >= 18 ? g : !g && gPrev && hour < 3 ? gPrev : null;
    const after = night ?? (gPrev && hour < 12 ? gPrev : null);
    if (night) inGame++;
    if (after?.wl === "L") afterL++; if (after?.wl === "W") afterW++;
    if (hour < 5) late++;
    const letters = text.replace(/https?:\/\/\S+/g, "").replace(/@\w+/g, "").replace(/[^A-Za-z]/g, "");
    if (letters.length >= 8 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.6) caps++;
    excl += (text.match(/!/g) ?? []).length;
    if ((p.referenced_tweets ?? []).some((r: any) => r.type === "replied_to")) replies++;
    likes += Number(p.public_metrics?.like_count ?? 0);
    for (const e of text.match(/\p{Extended_Pictographic}/gu) ?? []) emoji.set(e, (emoji.get(e) ?? 0) + 1);
    const named = new Set<string>([...(tag ? tag(text, true) : []), ...LEGENDS.filter(([re]) => re.test(text)).map(([, n]) => n)]);
    for (const n of named) players.set(n, (players.get(n) ?? 0) + 1);
    const hits: string[] = [];
    for (const [k, re] of Object.entries(BUCKETS)) if (re.test(text)) { buckets[k]++; hits.push(k); }
    if (night) { const s = swingNights.get(date) ?? { d: 0, h: 0 }; if (hits.includes("doom")) s.d++; if (hits.includes("hope")) s.h++; swingNights.set(date, s); }
    lines.push(`[${p.id}] ${date} ${time} ET${night ? ` · game night ${night.wl ?? "live"} vs ${night.opponent_abbr}` : ""} · ${p.public_metrics?.like_count ?? 0} likes${hits.length ? ` · ${hits.join(",")}` : ""}\n${text.slice(0, 300)}`);
  }
  const n = posts.length || 1;
  const pct = (x: number) => Math.round((x / n) * 100);
  const signals = {
    raptors_posts: posts.length, window_days: days, first_post: first ? etParts(first).date : null,
    per_week: Math.round((posts.length / Math.max(1, days / 7)) * 10) / 10,
    game_night_pct: pct(inGame), after_loss_posts: afterL, after_win_posts: afterW, late_night_pct: pct(late),
    all_caps_pct: pct(caps), exclamations_per_post: Math.round((excl / n) * 10) / 10, reply_pct: pct(replies),
    avg_likes: Math.round(likes / n),
    mood_swing_nights: [...swingNights.values()].filter((s) => s.d && s.h).length,
    top_players: [...players].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, posts]) => ({ name, posts })),
    themes: Object.fromEntries(Object.entries(buckets).filter(([, v]) => v).sort((a, b) => b[1] - a[1])),
    top_emoji: [...emoji].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([e, c]) => `${e}×${c}`),
  };
  return { signals, lines };
}

/* ---------------- Claude ---------------- */
const SHARED_RULES = `Rules:
- About the fandom and the takes, never the person. Nothing about looks, age, gender, race, religion, body, job, money, relationships, family, health or mental health. Never imply a real condition ("stressed" is fine, clinical words are not).
- Be specific. Point at what they actually did: posting at 1 a.m. after a loss, tweeting about one player eleven times, all-caps in the fourth quarter. Horoscope lines ("you're passionate!") are a failure.
- Numbers: only use numbers that appear in SIGNALS or in their posts, and keep the post's meaning: a number about the Leafs, the arena, another team or a different season never becomes a Raptors stat. Records, streaks and standings are risky; when in doubt, describe the behaviour instead of the number.
- receipts: 0-3 short excerpts copied character-for-character from POSTS (max 15 words each), the most telling ones. Never pick a post with profanity, slurs, insults aimed at a person, or anything personal. note: a deadpan 3-10 word annotation.
- headline: max 14 words. The line they'll screenshot. Present tense, punchy, no hashtags, no pun on their name.
- diagnosis: 2-3 sentences, plain, grounded in the evidence.
- archetype: the single best fit by evidence, by id. Prefer the most specific type the posts support; Group Chat General and Box Score Goblin are fallbacks for when nothing more distinctive fits. trait: optional secondary flavour, max 6 words, e.g. "with Tank Commander tendencies".
- their_guy: the Raptor (current or past) they post about most, with a one-line why (max 14 words). null if there's no clear one.
- comp: the Raptors comparison whose personality matches how they fan, by id, plus a line (max 20 words) tying it to their posting.
- superpower: what they bring to Raptors Twitter that nobody else does, max 14 words, grounded in their posts.
- game_night: how they watch a game, as seen in their posts, one sentence, max 22 words.
- signature: their signature move as a fan, max 10 words, e.g. "The 1 a.m. lineup proposal".
- meters 0-100, grounded in SIGNALS: doom (0 eternal optimist, 100 full doom), spreadsheet (0 pure vibes, 100 spreadsheet), heat (0 zen, 100 ref rage), loyalty (0 fair-weather, 100 lifer).
- prescription: a playful Rx, max 16 words. e.g. "Two Scottie dunks, one muted group chat, no box scores until Tuesday."
- No profanity. Canadian spelling. If their posts contain hate or harassment, quote nothing and keep it to basketball.
Publish by calling write_diagnosis exactly once.`;

// Cool is the default: a scouting report on them as a fan that they'd be proud to post.
// Roast only when they asked for one ("roast me").
const VOICE_COOL = `You are the Purple Dinos Lab writing a Fan Diagnosis on a Toronto Raptors fan, using only their own posts.
Write it like a sharp, warm scouting report on them as a fan: specific, confident, a little playful, and flattering. The test: would this person screenshot it and post it, proud of it? Celebrate what makes their fandom distinctive. Light teasing is fine when it is obviously affectionate; no digs, no punchlines at their expense. If it could describe anyone, you failed.
Comps: pick the comp whose best qualities match them. Bargnani and Hedo are never used in this mode.

${SHARED_RULES}`;

const VOICE_ROAST = `You are the Purple Dinos Lab running a Fan Diagnosis on a Toronto Raptors fan who asked to be roasted, using only their own posts.
You write like the funniest, sharpest person in a Raptors group chat: specific, affectionate, a little savage. It is a roast with love. The test: would this person screenshot it and post it themselves, proudly? If they'd feel attacked, you failed. If it could describe anyone, you also failed.
Roast the fandom and the takes, never the person. Bargnani, Hedo and Oakley are roast tier: only when clearly earned, and gently.

${SHARED_RULES}`;

export type Tone = "cool" | "roast";
export const toneOf = (text: string): Tone => (/\broast\b/i.test(body(text)) ? "roast" : "cool");

const TOOL = {
  name: "write_diagnosis",
  description: "Publish the fan diagnosis.",
  input_schema: {
    type: "object",
    properties: {
      archetype: { type: "string", enum: ARCHETYPES.map((a) => a.id) },
      trait: { type: "string" },
      headline: { type: "string" },
      diagnosis: { type: "string" },
      receipts: { type: "array", items: { type: "object", properties: { quote: { type: "string" }, note: { type: "string" } }, required: ["quote", "note"] } },
      their_guy: { type: ["object", "null"], properties: { name: { type: "string" }, line: { type: "string" } } },
      comp: { type: "object", properties: { id: { type: "string", enum: COMPS.map((c) => c.id) }, line: { type: "string" } }, required: ["id", "line"] },
      meters: { type: "object", properties: { doom: { type: "number" }, spreadsheet: { type: "number" }, heat: { type: "number" }, loyalty: { type: "number" } }, required: ["doom", "spreadsheet", "heat", "loyalty"] },
      prescription: { type: "string" },
      superpower: { type: "string" },
      game_night: { type: "string" },
      signature: { type: "string" },
    },
    required: ["archetype", "headline", "diagnosis", "receipts", "comp", "meters", "prescription"],
  },
};

async function callClaude(model: string, user: string, system: string) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model, max_tokens: 8000, system, tools: [TOOL], tool_choice: { type: "auto" }, messages: [{ role: "user", content: user }] }),
  });
  const b: any = await res.json().catch(() => ({}));
  await logClaude("fan_diagnosis", b);
  if (!res.ok) { const err: any = new Error(`Claude ${res.status}: ${JSON.stringify(b).slice(0, 240)}`); err.status = res.status; throw err; }
  const call = (b.content ?? []).find((c: any) => c.type === "tool_use");
  let input = call?.input;
  if (!input) {
    const text = (b.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text ?? "").join("");
    const i = text.indexOf("{"), j = text.lastIndexOf("}");
    if (i < 0 || j <= i) throw new Error(`no diagnosis (stop: ${b.stop_reason})`);
    input = JSON.parse(text.slice(i, j + 1));
  }
  return { input, usage: b.usage ?? null, model };
}

async function writeWithClaude(db: any, profile: any, signals: any, lines: string[], tone: Tone = "cool") {
  const system = tone === "roast" ? VOICE_ROAST : VOICE_COOL;
  let user = `ARCHETYPES:\n${JSON.stringify(ARCHETYPES.map(({ id, name, tells }) => ({ id, name, tells })))}\n\nCOMPS:\n${JSON.stringify(COMPS.map(({ id, name, line, fits }) => ({ id, name, line, fits })))}\n\nFAN:\n${JSON.stringify({ handle: profile.handle, name: profile.name, bio: profile.bio })}\n\nSIGNALS:\n${JSON.stringify(signals)}\n\nPOSTS (their Raptors posts, newest first):\n${lines.join("\n\n")}\n\nRun the diagnosis and publish it with write_diagnosis.`;
  // Keep the comps varied: the last 40 picks are shown so near-ties go to someone fresh.
  const { data: recent } = await db.from("fan_diagnoses").select("result").in("status", ["done"]).eq("hidden", false).order("finished_at", { ascending: false }).limit(40);
  const used = new Map<string, number>();
  const archUsed = new Map<string, number>();
  for (const r of (recent as any[]) ?? []) {
    const c = r.result?.comp?.id; if (c) used.set(c, (used.get(c) ?? 0) + 1);
    const a = r.result?.archetype; if (a) archUsed.set(a, (archUsed.get(a) ?? 0) + 1);
  }
  if (archUsed.size) user += `\n\nRECENT_ARCHETYPES (handed out lately): ${JSON.stringify(Object.fromEntries(archUsed))}. Never pick a type just because it's rare, but on a genuine near-tie, take the less-used one, and avoid any type already handed out 4+ times unless nothing else fits.`;
  if (used.size) user += `\n\nRECENT_COMPS (how often each comp was handed out lately): ${JSON.stringify(Object.fromEntries(used))}. Accuracy first, but when two comps fit about equally, pick the one used less, and avoid any comp already handed out 3+ times unless nothing else fits. Every comp in the list is fair game.`;
  const preferred = await setting(db, "fan_model", "claude-fable-5-2");
  try { return await callClaude(preferred, user, system); }
  catch (e: any) {
    // Model unavailable on this key, overloaded, or refused: the reliable model takes over.
    if (preferred !== FALLBACK_MODEL && (e.status === 400 || e.status === 403 || e.status === 404 || e.status === 429 || e.status >= 500 || /no diagnosis/.test(e.message))) return await callClaude(FALLBACK_MODEL, user, system);
    throw e;
  }
}

/* ---------------- checking what Claude wrote ---------------- */
const PROFANE = /\b(f+u+c*k+\w*|sh[i1]t\w*|b[i1]tch\w*|c[u*]nt|d[i1]ck\w*|p[u*]ssy|ass(hole)?|bastard|retard\w*|f[a@]g\w*|n[i1]gg\w*|whore|slut|wtf|stfu|lmfao)\b/i;
const PERSONAL = /\b(fat|ugly|bald|virgin|divorce\w*|unemploy\w*|broke|poor|autis\w*|adhd|depress\w*|bipolar|anxiety|therapy|mental(ly)? ill|single mom|wife|husband|girlfriend|boyfriend|kids?)\b/i;
function numbersAllowed(signals: any, lines: string[]) {
  const set = new Set<string>();
  for (const m of `${JSON.stringify(signals)} ${lines.join(" ")}`.match(/\d+(?:\.\d+)?/g) ?? []) set.add(String(Number(m)));
  for (let i = 0; i <= 12; i++) set.add(String(i));
  for (const y of ["1995", "2019", "2020"]) set.add(y);
  return set;
}
// Numbers written as words count too ("fifteen straight losses" gets the same check as "15").
const WORDNUM: Record<string, number> = { eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 };
const numsIn = (x: string) => [...(x.match(/\d+(?:\.\d+)?/g) ?? []), ...((x.toLowerCase().match(/\b(eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\b/g) ?? []).map((w) => String(WORDNUM[w])))];
const clean = (s: string, ok: Set<string>, maxWords: number) => {
  const sentences = decode(String(s ?? "")).replace(/#\w+/g, "").split(/(?<=[.!?])\s+/)
    .filter((x) => !PROFANE.test(x) && !PERSONAL.test(x) && numsIn(x).every((n) => ok.has(String(Number(n)))));
  const out = sentences.join(" ").trim();
  if (words(out) <= maxWords) return out;
  return out.split(/\s+/).slice(0, maxWords).join(" ").replace(/[,;:\-–—]+$/, "") + "…";
};

export function validate(raw: any, signals: any, lines: string[], posts: any[], tone: Tone = "cool"): FanResult {
  const ok = numbersAllowed(signals, lines);
  const arch = ARCHETYPES.find((a) => a.id === raw?.archetype)?.id ?? "group_chat_general";
  const ROAST_TIER = ["bargnani", "hedo"];
  const picked = COMPS.find((c) => c.id === raw?.comp?.id)?.id;
  const compId = picked && !(tone === "cool" && ROAST_TIER.includes(picked)) ? picked : "lowry";
  const texts = posts.map((p) => ({ id: p.id, t: decode(p.note_tweet?.text ?? p.text) }));
  const receipts = ((raw?.receipts as any[]) ?? []).map((r) => {
    const q = String(r?.quote ?? "").replace(/^["“'‘]+|["”'’]+$/g, "").trim();
    const src = q && words(q) <= 18 ? texts.find((x) => norm(x.t).includes(norm(q))) : null;
    if (!src || PROFANE.test(q) || PERSONAL.test(q) || /@\w/.test(q)) return null; // must be verbatim, clean, and not drag anyone else in
    return { quote: q, note: clean(r?.note, ok, 12), id: src.id };
  }).filter(Boolean).slice(0, 3) as FanResult["receipts"];
  const guy = raw?.their_guy?.name && !PROFANE.test(raw.their_guy.name) ? { name: String(raw.their_guy.name).slice(0, 40), line: clean(raw.their_guy.line, ok, 16) } : null;
  const fallbackHead = archetypeById(arch).tagline;
  return {
    archetype: arch,
    trait: raw?.trait && !PROFANE.test(raw.trait) && words(raw.trait) <= 7 ? String(raw.trait).replace(/[.]+$/, "") : undefined,
    headline: clean(raw?.headline, ok, 16) || fallbackHead,
    diagnosis: clean(raw?.diagnosis, ok, 75) || archetypeById(arch).tagline,
    receipts,
    their_guy: guy,
    comp: { id: compId, line: (compId === picked ? clean(raw?.comp?.line, ok, 24) : "") || compById(compId).line },
    meters: { doom: clamp(raw?.meters?.doom), spreadsheet: clamp(raw?.meters?.spreadsheet), heat: clamp(raw?.meters?.heat), loyalty: clamp(raw?.meters?.loyalty) },
    prescription: clean(raw?.prescription, ok, 18) || "One Scottie highlight, twice daily. Avoid the comment section.",
    superpower: clean(raw?.superpower, ok, 16) || undefined,
    game_night: clean(raw?.game_night, ok, 26) || undefined,
    signature: raw?.signature && !PROFANE.test(raw.signature) ? clean(raw.signature, ok, 12).replace(/[.]+$/, "") || undefined : undefined,
    stats: { per_week: signals.per_week, game_night_pct: signals.game_night_pct, late_night_pct: signals.late_night_pct, top_players: (signals.top_players ?? []).slice(0, 3).map((p: any) => p.name) },
    tone,
    evidence: { posts: signals.raptors_posts, days: signals.window_days },
  };
}

// Too few Raptors posts to say anything real: a templated result, no model call.
function thinResult(handle: string, n: number, days: number): FanResult {
  const span = days >= 60 ? "three months" : "a week";
  const heads = n === 0
    ? [`Zero Raptors posts in ${span}. Lost, or deep undercover?`, `Not one Raptors post in ${span}. The Lab respects the mystery.`]
    : [`${n} Raptors post${n === 1 ? "" : "s"} in ${span}. Fair-weather, or emotionally guarded?`, `${n} Raptors post${n === 1 ? "" : "s"} in ${span}. Watches everything, says nothing.`];
  return {
    archetype: LURKER.id, headline: heads[hash(handle) % heads.length],
    diagnosis: "The Lab can't diagnose what it can't see. Either you watch in total silence, or you save it all for the group chat. Both are valid. Neither is data.",
    receipts: [], their_guy: null,
    comp: { id: "kawhi", line: "Says almost nothing in public. Presumably very correct in private." },
    meters: { doom: 50, spreadsheet: 50, heat: 20, loyalty: 50 },
    prescription: "Tweet through the next loss, then tag us again.",
    evidence: { posts: n, days },
  };
}

/* ---------------- one diagnosis ---------------- */
export async function lookupUser(db: any, handle: string) {
  const r = await xGet(`/2/users/by/username/${handle}`, { "user.fields": "name,profile_image_url,description,public_metrics,protected" });
  await logX(db, "fan_users", 1, USER_READ);
  return r.data ?? null;
}
const profileFrom = (u: any) => ({
  x_user_id: u.id, display_handle: u.username, name: u.name ?? u.username, bio: String(u.description ?? "").slice(0, 300),
  followers: Number(u.public_metrics?.followers_count ?? 0), avatar_url: String(u.profile_image_url ?? "").replace("_normal.", "_400x400."),
});

export async function diagnose(db: any, rowId: number, user?: any, tone: Tone = "cool") {
  const { data: row } = await db.from("fan_diagnoses").select("*").eq("id", rowId).single();
  const handle = row.handle;
  let cost = 0;
  const u = user ?? (await lookupUser(db, handle));
  if (!user) cost += USER_READ;
  if (!u) { await db.from("fan_diagnoses").update({ status: "failed", error: "user not found", finished_at: new Date().toISOString(), x_cost: cost }).eq("id", rowId); return "not_found"; }
  const profile = profileFrom(u);
  if (u.protected) {
    await db.from("fan_diagnoses").update({ ...profile, status: "private", finished_at: new Date().toISOString(), x_cost: cost }).eq("id", rowId);
    return "private";
  }
  const { posts, days } = await searchTheirPosts(db, u.username);
  cost += posts.length * READ;
  await logX(db, "fan_posts", posts.length, posts.length * READ);
  let result: FanResult, model: string | null = null, tokens: any = null, signals: any = null;
  if (posts.length < THIN) {
    result = thinResult(handle, posts.length, days);
  } else {
    const built = await buildSignals(db, posts, days);
    signals = built.signals;
    const out = await writeWithClaude(db, { handle: u.username, name: profile.name, bio: profile.bio }, built.signals, built.lines, tone);
    model = out.model; tokens = out.usage;
    result = validate(out.input, built.signals, built.lines, posts, tone);
  }
  await db.from("fan_diagnoses").update({
    ...profile, status: posts.length < THIN ? "thin" : "done", result, signals, posts_read: posts.length,
    x_cost: cost, model, ai_tokens: tokens, error: null, finished_at: new Date().toISOString(),
  }).eq("id", rowId);
  return posts.length < THIN ? "thin" : "done";
}

/* ---------------- replies ---------------- */
export function replyText(r: FanResult) {
  const a = archetypeById(r.archetype);
  return `Diagnosis: ${a.name} ${a.emoji}\n\n${r.headline}`;
}
async function replyWithCard(db: any, row: any) {
  const img = await fetch(`${SITE}/api/fan/card/${row.handle}?v=${row.id}`, { cache: "no-store" });
  if (!img.ok) throw new Error(`card ${img.status}`);
  const media = await xUploadImage(await img.arrayBuffer());
  const posted = await xPost(replyText(row.result), [media], row.mention_id);
  await logX(db, "fan_reply", 1, POST);
  return posted.id as string;
}
export async function replyPlain(db: any, text: string, to: string) {
  const r = await xPost(text, undefined, to);
  await logX(db, "fan_reply", 1, POST);
  return r.id as string;
}

/* ---------------- mentions ---------------- */
async function pollMentions(db: any, out: string[]) {
  const since = await setting(db, "fan_since", "");
  const params: Record<string, string> = {
    query: `@${ME} (diagnose OR diagnosis OR diag OR "what kind of fan" OR "what type of fan" OR "fan card" OR "fan test" OR roast OR scan OR delete OR remove OR wire OR lab) -is:retweet -from:${ME}`,
    max_results: "25", "tweet.fields": "created_at,author_id,text,note_tweet", expansions: "author_id",
    "user.fields": "name,username,profile_image_url,description,public_metrics,protected",
  };
  if (since) params.since_id = since; else params.start_time = new Date(Date.now() - 30 * 60000).toISOString();
  const res = await xGet("/2/tweets/search/recent", params);
  const tweets = (res.data as any[]) ?? [];
  const users = new Map(((res.includes?.users as any[]) ?? []).map((u) => [u.id, u]));
  await logX(db, "fan_mentions", tweets.length, tweets.length * READ + users.size * USER_READ);
  if (res.meta?.newest_id) await setSetting(db, "fan_since", res.meta.newest_id);
  let queued = 0;
  for (const t of tweets.reverse()) {
    const u = users.get(t.author_id);
    if (!u || !validHandle(u.username)) continue;
    const kind = classify(t.note_tweet?.text ?? t.text);
    const handle = u.username.toLowerCase();
    if (!kind) continue;
    const base = { handle, display_handle: u.username, x_user_id: u.id, mention_id: t.id, source: "mention", signals: { user: u, tone: toneOf(t.note_tweet?.text ?? t.text) } };
    if (kind === "delete") { await forget(db, handle); out.push(`forgot @${handle}`); continue; }
    if (kind === "wire") {
      const { applyToWire } = await import("./wire");
      const r = await applyToWire(db, handle, "mention", { mention_id: t.id });
      out.push(`wire application @${handle}: ${r.ok ? r.status : r.error}`);
      continue;
    }
    if (kind === "ask") {
      const { queueQuestion } = await import("./ask");
      await queueQuestion(db, { handle, mention_id: t.id, text: body(t.note_tweet?.text ?? t.text) });
      out.push(`lab question from @${handle}`);
      continue;
    }
    if (kind === "friend") { await db.from("fan_diagnoses").insert({ ...base, status: "friend" }); continue; }
    // One open request per person; extra "diagnose me"s while waiting are ignored.
    const { data: open } = await db.from("fan_diagnoses").select("id").eq("handle", handle).in("status", ["queued", "running"]).limit(1);
    if (open?.length) continue;
    const { error } = await db.from("fan_diagnoses").insert({ ...base, status: "queued" });
    if (!error) queued++;
  }
  if (tweets.length) out.push(`mentions: ${tweets.length} read, ${queued} queued`);
}

export async function forget(db: any, handle: string) {
  const { data } = await db.from("fan_diagnoses").select("id, reply_id, promo_post_id").eq("handle", handle);
  for (const r of (data as any[]) ?? []) for (const id of [r.reply_id, r.promo_post_id]) if (id) await xDelete(id).catch(() => null);
  await db.from("fan_diagnoses").update({ hidden: true }).eq("handle", handle);
}

/* ---------------- the queue ---------------- */
async function usedToday(db: any) {
  const { count } = await db.from("fan_diagnoses").select("id", { count: "exact", head: true })
    .eq("source", "mention").gte("started_at", etDayStartISO()).in("status", ["done", "thin", "running", "private"]).is("signals->>cached", null);
  return count ?? 0;
}

async function claim(db: any, id: number) {
  const { data } = await db.from("fan_diagnoses").update({ status: "running", started_at: new Date().toISOString() }).eq("id", id).eq("status", "queued").select("*");
  return (data as any[])?.[0] ?? null;
}

async function processOne(db: any, row: any, out: string[]) {
  const attempts = Number(row.attempts ?? 0) + 1;
  await db.from("fan_diagnoses").update({ attempts }).eq("id", row.id);
  try {
    // Asked again within 30 days: same result, no reads, still a reply (once a day at most).
    const { data: prev } = await db.from("fan_diagnoses").select("*").eq("handle", row.handle).eq("hidden", false).in("status", ["done", "thin"])
      .gte("finished_at", new Date(Date.now() - CACHE_DAYS * 86400000).toISOString()).neq("id", row.id).order("finished_at", { ascending: false }).limit(5);
    const wantTone: Tone = row.signals?.tone === "roast" ? "roast" : "cool";
    const cached = ((prev as any[]) ?? []).find((p) => (p.result?.tone ?? "roast") === wantTone);
    if (cached) {
      if (cached.replied_at && Date.now() - Date.parse(cached.replied_at) < 24 * 3600000) {
        await db.from("fan_diagnoses").update({ status: "skipped", finished_at: new Date().toISOString(), error: "asked again within 24h" }).eq("id", row.id);
        return;
      }
      await db.from("fan_diagnoses").update({
        status: cached.status, result: cached.result, signals: { cached: cached.id }, name: cached.name, avatar_url: cached.avatar_url, followers: cached.followers,
        display_handle: cached.display_handle, x_user_id: cached.x_user_id, finished_at: new Date().toISOString(),
      }).eq("id", row.id);
      // Hide the older copy so the site shows one card per person.
      await db.from("fan_diagnoses").update({ hidden: true }).eq("id", cached.id);
    } else {
      const status = await diagnose(db, row.id, row.signals?.user, wantTone);
      if (status === "private") {
        if (row.mention_id) await replyPlain(db, "Your account is locked, so the Lab can't see in 🔒 Unlock it for a minute and tag us again.", row.mention_id).catch(() => null);
        out.push(`@${row.handle}: private`);
        return;
      }
      if (status === "not_found") return;
    }
    const { data: fresh } = await db.from("fan_diagnoses").select("*").eq("id", row.id).single();
    if (fresh.mention_id && (await setting(db, "posting_mode", "preview")) === "live") {
      const id = await replyWithCard(db, fresh);
      await db.from("fan_diagnoses").update({ reply_id: id, replied_at: new Date().toISOString() }).eq("id", row.id);
    }
    out.push(`@${row.handle}: ${fresh.status} · ${archetypeById(fresh.result?.archetype).name}${cached ? " (cached)" : ""}`);
  } catch (e: any) {
    const msg = String(e?.message ?? e).slice(0, 400);
    const final = attempts >= 3;
    await db.from("fan_diagnoses").update({ status: final ? "failed" : "queued", error: msg }).eq("id", row.id);
    if (final && row.mention_id) await replyPlain(db, "The Lab's machine jammed on yours 🦖 Give it a day and tag us again.", row.mention_id).catch(() => null);
    out.push(`@${row.handle}: error (${attempts}/3) ${msg.slice(0, 140)}`);
  }
}

async function nudgeFriends(db: any, out: string[]) {
  const { data } = await db.from("fan_diagnoses").select("id, handle, mention_id").eq("status", "friend").order("created_at").limit(5);
  for (const r of (data as any[]) ?? []) {
    const { count } = await db.from("fan_diagnoses").select("id", { count: "exact", head: true }).eq("handle", r.handle).eq("status", "nudged").gte("finished_at", new Date(Date.now() - 86400000).toISOString());
    let reply: string | null = null;
    if (!count) reply = await replyPlain(db, "Self-diagnosis only 🦖 Your friend has to ask the Lab themselves: tag @PurpleDinosTO and say \"diagnose me\".", r.mention_id).catch(() => null);
    await db.from("fan_diagnoses").update({ status: reply ? "nudged" : "skipped", reply_id: reply, finished_at: new Date().toISOString() }).eq("id", r.id);
    if (reply) out.push(`nudged @${r.handle}`);
  }
}

// Over the daily cap: tell people where they are in line, once each.
async function lineReplies(db: any, cap: number, out: string[]) {
  const { data } = await db.from("fan_diagnoses").select("id, handle, mention_id, line_reply_id, created_at").eq("status", "queued").not("mention_id", "is", null).order("created_at");
  const q = (data as any[]) ?? [];
  let sent = 0;
  for (let i = 0; i < q.length && sent < 5; i++) {
    const r = q[i];
    if (r.line_reply_id || Date.now() - Date.parse(r.created_at) < 15 * 60000) continue;
    const id = await replyPlain(db, `The Lab is slammed 🦖 You're #${i + 1} in line. Your diagnosis drops tomorrow, right here.`, r.mention_id).catch(() => null);
    await db.from("fan_diagnoses").update({ line_reply_id: id ?? "failed" }).eq("id", r.id);
    if (id) sent++;
  }
  if (sent) out.push(`line replies: ${sent} (cap ${cap})`);
}

/* ---------------- the Mood Index ---------------- */
// Only people who asked are ever diagnosed or posted about. There is no seeding.
export async function moodIndex(db: any, days = 7) {
  const { data } = await db.from("v_fan").select("handle, result, finished_at").eq("status", "done").gte("finished_at", new Date(Date.now() - days * 86400000).toISOString());
  const rows = (data as any[]) ?? [];
  const n = rows.length;
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.result?.archetype, (counts.get(r.result?.archetype) ?? 0) + 1);
  const avg = (k: string) => (n ? Math.round(rows.reduce((s, r) => s + Number(r.result?.meters?.[k] ?? 0), 0) / n) : 0);
  return {
    n, days,
    mix: [...counts].sort((a, b) => b[1] - a[1]).map(([id, c]) => ({ id, name: archetypeById(id).name, emoji: archetypeById(id).emoji, color: archetypeById(id).color, count: c, pct: Math.round((c / Math.max(1, n)) * 100) })),
    meters: { doom: avg("doom"), spreadsheet: avg("spreadsheet"), heat: avg("heat"), loyalty: avg("loyalty") },
  };
}

async function moodPost(db: any, out: string[]) {
  const t = etParts(Date.now());
  const weekday = new Date().toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" });
  if (weekday !== "Sun" || t.hour < 17 || t.hour > 20) return;
  if ((await setting(db, "fan_mood_last", "")) === t.date) return;
  const m = await moodIndex(db);
  if (m.n < 8) return;
  await setSetting(db, "fan_mood_last", t.date);
  const img = await fetch(`${SITE}/api/fan/mood?v=${t.date}`, { cache: "no-store" });
  if (!img.ok) return;
  const media = await xUploadImage(await img.arrayBuffer());
  const top = m.mix[0];
  const text = `Raptors Twitter Mood Index 🦖\n\n${m.n} fans diagnosed this week. ${top.pct}% came back ${top.name}. Doom level: ${m.meters.doom}/100.\n\nTag us and say "diagnose me" to be counted next week.`;
  await xPost(text, [media]);
  await logX(db, "fan_mood", 1, POST);
  out.push("mood index posted");
}

/* ---------------- the cron ---------------- */
export async function runFan(db: any, budgetMs = 240000) {
  const t0 = Date.now();
  const out: string[] = [];
  if ((await setting(db, "fan_mode", "live")) !== "live") return ["fan: off"];
  const [spent, budget, cap] = await Promise.all([fanSpend(db), fanBudget(db), setting(db, "fan_daily_cap", "25").then(Number)]);
  if (spent >= budget) { out.push(`fan: paused, $${spent.toFixed(2)} of $${budget} spent`); return out; }

  await pollMentions(db, out).catch((e) => out.push(`mentions failed: ${String(e?.message).slice(0, 160)}`));
  await nudgeFriends(db, out).catch(() => null);

  // Anything stuck "running" for 10 minutes (a timed-out run) goes back in line.
  await db.from("fan_diagnoses").update({ status: "queued" }).eq("status", "running").lt("started_at", new Date(Date.now() - 10 * 60000).toISOString());

  let used = await usedToday(db);
  while (Date.now() - t0 < budgetMs - 70000) {
    const { data: next } = await db.from("fan_diagnoses").select("id, handle").eq("status", "queued").order("created_at").limit(1);
    const n = (next as any[])?.[0];
    if (!n) break;
    // Cached repeats are free, so they skip the line; fresh diagnoses respect the daily cap.
    const { count: hasCache } = await db.from("fan_diagnoses").select("id", { count: "exact", head: true }).eq("handle", n.handle).in("status", ["done", "thin"]).eq("hidden", false)
      .gte("finished_at", new Date(Date.now() - CACHE_DAYS * 86400000).toISOString());
    if (!hasCache && used >= cap) { await lineReplies(db, cap, out); break; }
    if ((await fanSpend(db)) >= budget) { out.push("fan: budget reached mid-run"); break; }
    const row = await claim(db, n.id);
    if (!row) continue;
    await processOne(db, row, out);
    if (!hasCache) used++;
  }
  await moodPost(db, out).catch((e) => out.push(`mood failed: ${String(e?.message).slice(0, 120)}`));
  return out;
}

/* ---------------- admin: reruns ---------------- */
export async function adminDiagnose(db: any, handle: string, source: "admin", tone: Tone = "cool") {
  const h = handle.replace(/^@/, "").toLowerCase();
  if (!validHandle(h)) return `@${h}: invalid handle`;
  await db.from("fan_diagnoses").update({ hidden: true }).eq("handle", h).eq("source", source);
  const { data } = await db.from("fan_diagnoses").insert({ handle: h, display_handle: h, source, status: "running", started_at: new Date().toISOString(), attempts: 1 }).select("id").single();
  try {
    const s = await diagnose(db, data.id, undefined, tone);
    const { data: r } = await db.from("fan_diagnoses").select("result").eq("id", data.id).single();
    return `@${h}: ${s}${r?.result ? ` · ${archetypeById(r.result.archetype).name} · ${r.result.headline}` : ""}`;
  } catch (e: any) {
    await db.from("fan_diagnoses").update({ status: "failed", error: String(e?.message ?? e).slice(0, 400) }).eq("id", data.id);
    return `@${h}: failed ${String(e?.message ?? e).slice(0, 200)}`;
  }
}
