/* eslint-disable @typescript-eslint/no-explicit-any */
// Breaking Raptors news for the home page, found in posts we already collect for /feed.
// We never write the news ourselves: the story is a reporter's own words, quoted, credited and
// linked. The only thing we add is a number from our own box scores ("what it means").
//
// A story = a Raptors player named in posts from at least two trusted reporters (or one post from
// the team itself or a national insider), with a news word (surgery, out, traded, signed...),
// in the last 24 hours. Pure functions here; the page passes in the rows.

export type NewsPost = { id: string; text: string; created_at: string; handle: string; name: string; score?: number | null };
export type NewsKind = "injury" | "trade" | "signing" | "release" | "suspension" | "coach";
export type NewsStory = {
  player: string;          // full name as in our box scores
  kind: NewsKind;
  lead: NewsPost;          // first report, quoted word for word
  headline: string;        // the lead post's first sentence, unchanged
  others: { handle: string; name: string; id: string }[];  // also reported by
  firstAt: string;
};

// Reporters whose posts can put a story on top. Beat writers and broadcasters with team access,
// national insiders, and the team's own account. Fans, bloggers and opinion accounts can't.
export const BEAT = ["BlakeMurphyODC", "JLew1050", "michaelgrange", "ekoreen", "raesubban", "vivekmjacob", "william_lou", "WindhorstESPN"];
// One post is enough from these two: the team announcing it, or the league's top insider.
export const SOLO = ["Raptors", "ShamsCharania"];
const SOURCES = new Set([...BEAT, ...SOLO].map((h) => h.toLowerCase()));

const KINDS: [NewsKind, RegExp][] = [
  ["trade", /\b(traded|trading|trade (?:to|for|with)|acquir(?:e|ed|ing)|deal (?:to|with|sending))\b/i],
  ["signing", /\b(sign(?:ed|s|ing)|extension|re-?sign|two-way contract|10-day)\b/i],
  ["release", /\b(waive[ds]?|waiving|released?|cut)\b/i],
  ["suspension", /\b(suspend(?:ed)?|suspension|fined)\b/i],
  ["coach", /\b(fired|hired|head coach|interim coach)\b/i],
  ["injury", /\b(surgery|surgical|MRI|fracture[ds]?|torn|tear|sprain(?:ed)?|strain(?:ed)?|contusion|concussion|out (?:for|indefinitely|tonight|friday|saturday|sunday|monday|tuesday|wednesday|thursday)|will (?:be )?out|ruled out|will not play|won['’]t play|(?:is|are|remain|remains) out|out with|week[- ]to[- ]week|re-?evaluated|sidelined|injur(?:y|ed))\b/i],
  ["injury", /\bOUT\b/],
];
export const KIND_LABEL: Record<NewsKind, string> = {
  injury: "injury news", trade: "trade news", signing: "signing", release: "roster move", suspension: "suspension", coach: "coaching news",
};

const lastName = (full: string) => full.split(" ").slice(-1)[0];
// "Kawhi Leonard" matches "Kawhi", "Leonard" or the full name; short or common last names need the full name.
export function mentions(text: string, full: string) {
  const first = full.split(" ")[0], last = lastName(full);
  const word = (w: string) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text);
  // A first name alone counts only when it isn't someone else's ("Jamal Murray" is not Jamal Shead).
  const firstAlone = first.length >= 5 && new RegExp(`\\b${first}\\b(?!\\s+[A-Z])`).test(text);
  return word(full) || (last.length >= 4 && word(last)) || firstAlone;
}
const kindOf = (text: string): NewsKind | null => KINDS.find(([, re]) => re.test(text))?.[0] ?? null;
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const firstAt = (text: string, full: string) => {
  const i = [full, lastName(full), full.split(" ")[0]].map((w) => text.search(new RegExp(`\\b${esc(w)}\\b`))).filter((x) => x >= 0);
  return i.length ? Math.min(...i) : Infinity;
};
/** The player a post is about: the first Raptor it names. "Barnes OUT; Battle questionable" is a Barnes post. */
export const subject = (text: string, roster: string[]) => roster.filter((r) => mentions(text, r)).sort((a, b) => firstAt(text, a) - firstAt(text, b))[0] ?? null;

/** First sentence of a post, without links, hashtags or a trailing "per ..." source line. Never reworded. */
export function firstSentence(text: string) {
  const clean = text.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  const m = clean.match(/^(.{20,220}?[.!?])(\s|$)/);
  const s = (m ? m[1] : clean).trim();
  return s.length > 220 ? s.slice(0, 217).replace(/\s+\S*$/, "") + "…" : s;
}

/** The headline, shorter: the lead sentence cut at its main clause, still the reporter's own words.
 *  "Kawhi Leonard underwent arthroscopic surgery on his left knee to address..." -> "...surgery on his left knee." */
export function shortHeadline(sentence: string, max = 90) {
  if (sentence.length <= max) return sentence;
  const cuts = [" to address", " to repair", " to remove", " to clean", " after ", " and will ", " and is ", "; ", " — ", " – ", ", "];
  let best = -1;
  for (const c of cuts) {
    const i = sentence.indexOf(c);
    if (i >= 28 && i <= max + 30 && (best < 0 || i < best)) best = i;
  }
  return best > 0 ? sentence.slice(0, best).replace(/[,;:\s]+$/, "") + "." : sentence;
}

/** True when two posts say nearly the same thing (a repost of the headline in other words doesn't count as new). */
export function sameNews(a: string, b: string) {
  const words = (t: string) => new Set(t.toLowerCase().replace(/https?:\/\/\S+/g, "").match(/[a-z0-9']{3,}/g) ?? []);
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return false;
  let both = 0; for (const w of A) if (B.has(w)) both++;
  return both / Math.min(A.size, B.size) >= 0.6;
}

const outNow = (t: string) => /tonight|ruled out|will not play|won['’]t play/i.test(t) || /\bOUT\b/.test(t);

/** The top story right now, or null. `roster` = this season's Raptors (full names). */
export function findNews(posts: NewsPost[], roster: string[], now = Date.now(), holdHours = 24, gameDay = false): NewsStory | null {
  const fresh = posts
    .filter((p) => SOURCES.has(p.handle.toLowerCase()) && now - Date.parse(p.created_at) < holdHours * 3600000)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const stories: NewsStory[] = [];
  for (const player of roster) {
    const hits = fresh.map((p) => ({ p, kind: subject(p.text, roster) === player ? kindOf(p.text) : null })).filter((x) => x.kind);
    if (!hits.length) continue;
    // Group by kind: an "out tonight" report and a trade rumour about the same player are different stories.
    // On game day an "OUT tonight" report is its own story, apart from the MRI news that came before it.
    const key = (h: { p: NewsPost; kind: NewsKind | null }) => `${h.kind}${gameDay && h.kind === "injury" && outNow(h.p.text) ? ":t" : ""}`;
    for (const k of new Set(hits.map(key))) {
      const kind = k.split(":")[0] as NewsKind;
      const same = hits.filter((h) => key(h) === k).map((h) => h.p);
      const handles = new Set(same.map((p) => p.handle.toLowerCase()));
      const solo = same.some((p) => SOLO.some((h) => h.toLowerCase() === p.handle.toLowerCase()));
      if (handles.size < 2 && !solo) continue;
      const lead = same[0];
      const seen = new Set([lead.handle.toLowerCase()]);
      const others = same.slice(1).filter((p) => (seen.has(p.handle.toLowerCase()) ? false : (seen.add(p.handle.toLowerCase()), true)))
        .map((p) => ({ handle: p.handle, name: p.name, id: p.id }));
      stories.push({ player, kind, lead, headline: firstSentence(lead.text), others, firstAt: lead.created_at });
    }
  }
  if (!stories.length) return null;
  // Bigger stories first: surgery, trades and signings beat a one-night absence; then more sources; then newer.
  // On game day, who's out tonight matters more as the day goes on: a fresh "out tonight" report
  // outranks a bigger story once that one is 4+ hours old (the bigger one stays in the rundown).
  const tonight = (s: NewsStory) => gameDay && s.kind === "injury" && outNow(s.lead.text);
  const weight = (s: NewsStory) => (tonight(s) ? 3 : { trade: 4, coach: 4, signing: 3, suspension: 3, release: 2,
    injury: /surg|fractur|torn|tear|indefinite|season/i.test(s.lead.text) ? 4 : /MRI|week/i.test(s.lead.text) ? 2 : 1 }[s.kind])
    - (gameDay && !tonight(s) && now - Date.parse(s.firstAt) > 4 * 3600000 ? 2 : 0);
  return stories.sort((a, b) => weight(b) - weight(a) || b.others.length - a.others.length || b.firstAt.localeCompare(a.firstAt))[0];
}

/** Other injury and roster notes from the same reporters, for the rundown (one per player, newest first).
 *  A post counts for the player it names first, so "Barnes OUT; Battle questionable" is a Barnes note. */
export function otherNotes(posts: NewsPost[], roster: string[], skip: NewsStory | null, now = Date.now(), hours = 24) {
  const out: { player: string; post: NewsPost; kind: NewsKind }[] = [];
  const used = new Set([skip?.lead.id, ...(skip?.others.map((o) => o.id) ?? [])]);
  const fresh = posts.filter((p) => !used.has(p.id) && SOURCES.has(p.handle.toLowerCase()) && now - Date.parse(p.created_at) < hours * 3600000)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  // Per player, the post that says the most in its first line (that's the line we show):
  // it names him, and it's the big news (surgery, OUT) rather than a follow-up thought.
  const big = (t: string) => /surg|fractur|torn|tear|indefinite|season|ruled out|traded|signed|waived/i.test(t) || /\bOUT\b/.test(t);
  const rank = (p: NewsPost, player: string) => (mentions(firstSentence(p.text), player) ? 2 : 0) + (big(firstSentence(p.text)) ? 1 : 0);
  for (const p of fresh) {
    const kind = kindOf(p.text);
    if (!kind) continue;
    const player = subject(p.text, roster);
    if (!player || player === skip?.player) continue;
    const have = out.findIndex((o) => o.player === player);
    if (have < 0) out.push({ player, post: p, kind });
    else if (rank(p, player) > rank(out[have].post, player)) out[have] = { player, post: p, kind };
  }
  return out.sort((a, b) => b.post.created_at.localeCompare(a.post.created_at));
}

/** What a player means to this team this season, from our own box scores. Null when we have nothing honest to say. */
export async function playerImpact(db: any, player: string): Promise<string | null> {
  const { data: last } = await db.from("v_team_games").select("season_id").order("game_date", { ascending: false }).limit(1);
  const season = last?.[0]?.season_id;
  if (!season) return null;
  const [{ data: games }, { data: mine }] = await Promise.all([
    db.from("v_team_games").select("game_id, wl, season_type").eq("season_id", season),
    db.from("v_player_gamelog").select("game_id, minutes, pts, reb, ast").eq("season_id", season).eq("full_name", player),
  ]);
  const reg = ((games as any[]) ?? []).filter((g) => /reg/i.test(String(g.season_type ?? "reg")) && g.wl);
  const played = new Set(((mine as any[]) ?? []).filter((r) => Number(r.minutes) > 0).map((r) => r.game_id));
  const rec = (gs: any[]) => `${gs.filter((g) => g.wl === "W").length}–${gs.filter((g) => g.wl === "L").length}`;
  const withHim = reg.filter((g) => played.has(g.game_id)), without = reg.filter((g) => !played.has(g.game_id));
  const first = player.split(" ")[0];
  if (withHim.length && without.length >= 3) return `Toronto is ${rec(without)} without ${first} this season, and ${rec(withHim)} with him.`;
  const rows = ((mine as any[]) ?? []).filter((r) => Number(r.minutes) > 0);
  if (!rows.length) return null;
  const avg = (k: string) => (rows.reduce((t, r) => t + Number(r[k] ?? 0), 0) / rows.length).toFixed(1);
  return `${first} averages ${avg("pts")} points, ${avg("reb")} rebounds and ${avg("ast")} assists this season${without.length ? `. Toronto is ${rec(without)} in the ${without.length === 1 ? "game" : `${without.length} games`} he's missed` : ""}.`;
}

export const postUrl = (p: { handle: string; id: string }) => `https://x.com/${p.handle}/status/${p.id}`;
