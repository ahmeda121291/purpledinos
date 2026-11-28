/* eslint-disable @typescript-eslint/no-explicit-any */
// Highlights lane: video clips of Raptors players from official accounts only
// (@Raptors, @NBA, @Raptors905, broadcasters). Shown across the site, and the morning
// after a game the best two get quote-posted with our stat line and Lab grade.
import { currentSeason } from "./nba";
import { xGet, xPost } from "./x";
import { FeedMode, log, monthSpendAll, raptorsMatcher, setting, setSetting, utcMidnight } from "./feed";
import { careerHighs } from "./social";

const READ = 0.005, POST = 0.015;
const TZ = "America/Toronto";
const TEAM = new Set(["raptors", "raptors905"]); // every video they post is ours
// How the team's social accounts actually refer to players.
const NICKNAMES: Record<string, string> = { CMB: "Collin Murray-Boyles", IQ: "Immanuel Quickley", RJ: "RJ Barrett", JP: "Jakob Poeltl", AG: "Allen Graves" };
const COMMON_FIRST = new Set(["chris", "jamal", "brandon", "james", "michael", "kevin", "jordan", "jalen"]);
const etDate = (iso: string | number) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const etHour = () => Number(new Date().toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hour12: false })) % 24;

/* ---------- who's in the clip ---------- */
async function rosterTagger(db: any) {
  const { data } = await db.from("v_player_games").select("full_name").eq("season_id", currentSeason()).limit(3000);
  const names = [...new Set(((data as any[]) ?? []).map((r) => r.full_name as string))];
  const firsts = new Map<string, number>();
  for (const n of names) { const f = n.split(" ")[0].toLowerCase(); firsts.set(f, (firsts.get(f) ?? 0) + 1); }
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\']/g, "\\$&");
  const players = names.map((n) => {
    const parts = n.split(" ");
    const first = parts[0], last = parts.slice(1).join(" ");
    return {
      name: n,
      full: n.toLowerCase(),
      compact: n.toLowerCase().replace(/[^a-z]/g, ""),
      last: last.length > 3 ? new RegExp(`\\b${esc(last)}\\b`, "i") : null,
      first: first.length >= 5 && firsts.get(first.toLowerCase()) === 1 && !COMMON_FIRST.has(first.toLowerCase()) ? new RegExp(`\\b${esc(first)}\\b`, "i") : null,
    };
  });
  // Team accounts use first names and caps ("SCOTTIE!!"); other accounts must use full or last names.
  const nick = Object.entries(NICKNAMES).filter(([, n]) => names.includes(n)).map(([k, n]) => ({ re: new RegExp(`(^|[^A-Za-z])${k}([^A-Za-z]|$)`), n }));
  return (text: string, team: boolean) => {
    const lo = text.toLowerCase(), squash = lo.replace(/[^a-z@]/g, "");
    const viaNick = nick.filter((x) => x.re.test(text)).map((x) => x.n);
    const found = players.filter((p) => lo.includes(p.full) || squash.includes(p.compact) || (p.last && (team ? p.last.test(text) : new RegExp(p.last.source).test(text))) || (team && p.first && p.first.test(text))).map((p) => p.name);
    return [...new Set([...found, ...viaNick])];
  };
}

/* ---------- which game ---------- */
// A clip belongs to the game on the evening before it (games tip in the evening, clips run until the next afternoon).
async function tagGames(db: any) {
  const { data: untagged } = await db.from("highlights").select("id, created_at").is("game_id", null).gte("created_at", new Date(Date.now() - 48 * 3600000).toISOString());
  if (!untagged?.length) return 0;
  const dates = [...new Set((untagged as any[]).map((h) => etDate(Date.parse(h.created_at) - 10 * 3600000)))];
  const { data: games } = await db.from("games").select("game_id, game_date").in("game_date", dates);
  const byDate = new Map(((games as any[]) ?? []).map((g) => [g.game_date, g.game_id]));
  let n = 0;
  for (const h of untagged as any[]) {
    const g = byDate.get(etDate(Date.parse(h.created_at) - 10 * 3600000));
    if (g) { await db.from("highlights").update({ game_id: g }).eq("id", h.id); n++; }
  }
  return n;
}

/* ---------- what kind of clip ---------- */
// "play": a short clip posted while the game was on. "presser": postgame interviews.
// Everything else (food polls, outfit videos, pregame hype) stays off the reels.
const PRESSER = /\b(speaks|words|presser|postgame|post-game|joined by|interview|sits down|mic'?d up|media availability)\b|🎙|🗣️ on/i;
async function tipTimes() {
  try {
    const res = await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/tor/schedule", { next: { revalidate: 3600 } });
    const j: any = await res.json();
    return new Map<string, number>(((j?.events as any[]) ?? []).map((e) => [etDate(e.date), Date.parse(e.date)]));
  } catch { return new Map<string, number>(); }
}
const RECAP = /triple-double|double-double|career[- ]high|season[- ]high|highlights|drops \d|scores? \d|puts up|\d+ (points|pts)/i;
async function classify(db: any) {
  const { data } = await db.from("highlights").select("id, created_at, text, video, handle, players, kind").gte("created_at", new Date(Date.now() - 48 * 3600000).toISOString());
  if (!data?.length) return 0;
  const tips = await tipTimes();
  const tag = await rosterTagger(db);
  for (const h of data as any[]) {
    const at = Date.parse(h.created_at);
    const tip = tips.get(etDate(at - 10 * 3600000)) ?? tips.get(etDate(at));
    const inGame = tip ? at >= tip - 10 * 60000 && at <= tip + 3.5 * 3600000 : false;
    const after = tip ? at >= tip && at <= tip + 6 * 3600000 : false;
    const ms = Number(h.video?.ms ?? 0);
    const team = TEAM.has(String(h.handle).toLowerCase());
    const players: string[] = h.players?.length ? h.players : tag(h.text, team); // pick up new nicknames
    let kind = PRESSER.test(h.text) && at > (tip ?? 0) + 90 * 60000 ? "presser"
      : (ms <= 32000 && inGame) || (ms <= 150000 && after && RECAP.test(h.text)) ? "play" : "other";
    // 905 clips only count when they feature a current Raptor (assignments, two-ways).
    if (String(h.handle).toLowerCase() === "raptors905" && !players.length) kind = "other";
    if (kind !== h.kind || players.length !== (h.players?.length ?? 0)) await db.from("highlights").update({ kind, players }).eq("id", h.id);
  }
  return data.length;
}

/* ---------- same play, two accounts ---------- */
async function dedupe(db: any) {
  const since = new Date(Date.now() - 36 * 3600000).toISOString();
  const { data } = await db.from("highlights").select("id, author_id, created_at, players, video, dup_of, metrics").gte("created_at", since);
  const views = (r: any) => Number(r.video?.views ?? r.metrics?.impression_count ?? 0);
  // Most-watched version of a play wins (ties go to whoever posted first).
  const rows = ((data as any[]) ?? []).filter((r) => r.players?.length).sort((a, b) => views(b) - views(a) || Date.parse(a.created_at) - Date.parse(b.created_at));
  const keep: any[] = [];
  const want = new Map<string, string | null>();
  for (const r of rows) {
    const twin = keep.find((k) => k.author_id !== r.author_id
      && Math.abs(Date.parse(k.created_at) - Date.parse(r.created_at)) < 15 * 60000
      && k.players.some((p: string) => r.players.includes(p))
      && Math.abs(Number(k.video?.ms ?? 0) - Number(r.video?.ms ?? 0)) < 3000);
    if (twin) want.set(r.id, twin.id); else { keep.push(r); want.set(r.id, null); }
  }
  let changed = 0;
  for (const r of (data as any[]) ?? []) {
    const next = want.get(r.id) ?? null;
    if ((r.dup_of ?? null) !== next) { await db.from("highlights").update({ dup_of: next }).eq("id", r.id); changed++; }
  }
  return changed;
}

/* ---------- ingest ---------- */
function bestVideo(m: any) {
  const mp4 = ((m.variants as any[]) ?? []).filter((v) => v.content_type === "video/mp4" && v.url);
  const ok = mp4.filter((v) => Number(v.bit_rate ?? 0) <= 2_500_000).sort((a, b) => Number(b.bit_rate ?? 0) - Number(a.bit_rate ?? 0));
  const pick = ok[0] ?? mp4.sort((a, b) => Number(a.bit_rate ?? 0) - Number(b.bit_rate ?? 0))[0];
  return { poster: m.preview_image_url ?? null, mp4: pick?.url ?? null, w: m.width ?? null, h: m.height ?? null, ms: m.duration_ms ?? null, views: m.public_metrics?.view_count ?? null };
}
const clean = (t: string, urls: any[]) => {
  let s = t;
  for (const u of urls) if (u.url) s = s.split(u.url).join(u.media_key || /^pic\./.test(u.display_url ?? "") ? "" : u.display_url ?? "");
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
};

async function ingest(db: any, mode: FeedMode, out: string[]) {
  const [budgetStr, spent] = await Promise.all([setting(db, "x_budget_month", "25"), monthSpendAll(db)]);
  if (spent >= (Number(budgetStr) || 25) * 0.7) { out.push("highlights paused (budget)"); return; }
  const cap = mode === "quiet" || mode === "offday" ? 40 : 140;
  const { data: used } = await db.from("x_usage").select("units").eq("kind", "hl_posts").gte("at", utcMidnight());
  let remaining = cap - ((used as any[]) ?? []).reduce((s, r) => s + r.units, 0);
  if (remaining <= 0) { out.push("highlights: daily cap reached"); return; }

  const { data: accts } = await db.from("feed_accounts").select("handle, user_id, weight").eq("lane", "highlights").eq("status", "ok").eq("active", true);
  const list = (accts as any[]) ?? [];
  if (!list.length) return;
  const handleById = new Map(list.map((a) => [a.user_id, a.handle]));
  const team = list.filter((a) => TEAM.has(a.handle.toLowerCase())).map((a) => a.handle);
  const others = list.filter((a) => !TEAM.has(a.handle.toLowerCase())).map((a) => a.handle);
  const tag = await rosterTagger(db);
  const { test: isRaps, clause } = await raptorsMatcher(db);

  const queries: [string, string][] = [];
  if (team.length) queries.push(["hl_since_team", `(${team.map((h) => `from:${h}`).join(" OR ")}) has:videos -is:retweet -is:reply`]);
  if (others.length) queries.push(["hl_since_other", `(${others.map((h) => `from:${h}`).join(" OR ")}) has:videos -is:retweet -is:reply ${clause}`.slice(0, 510)]);

  for (const [key, q] of queries) {
    if (remaining <= 0) break;
    const since = await setting(db, key, "");
    const params: Record<string, string> = {
      query: q, max_results: String(Math.max(10, Math.min(100, remaining))),
      "tweet.fields": "created_at,public_metrics,entities,attachments,author_id,note_tweet",
      expansions: "attachments.media_keys",
      "media.fields": "type,preview_image_url,duration_ms,width,height,public_metrics,variants",
    };
    const fresh = since && (await db.from("highlights").select("created_at").eq("id", since).maybeSingle()).data?.created_at > new Date(Date.now() - 20 * 3600000).toISOString();
    if (since && fresh) params.since_id = since; else params.start_time = new Date(Date.now() - 20 * 3600000).toISOString();
    const body = await xGet("/2/tweets/search/recent", params);
    const posts = (body.data as any[]) ?? [];
    remaining -= posts.length;
    await log(db, "hl_posts", posts.length, posts.length * READ);
    const media = new Map(((body.includes?.media as any[]) ?? []).map((m) => [m.media_key, m]));
    const rows: any[] = [];
    for (const p of posts) {
      const vid = ((p.attachments?.media_keys as string[]) ?? []).map((k) => media.get(k)).find((m: any) => m?.type === "video");
      if (!vid) continue;
      const handle = handleById.get(p.author_id) ?? "";
      const isTeam = TEAM.has(handle.toLowerCase());
      const raw = p.note_tweet?.text ?? p.text;
      const players = tag(raw, isTeam);
      if (!isTeam && !players.length && !isRaps(raw)) continue;
      rows.push({ id: p.id, author_id: p.author_id, handle, text: clean(raw, (p.entities?.urls as any[]) ?? []), created_at: p.created_at, metrics: p.public_metrics ?? {}, video: bestVideo(vid), players, metrics_at: new Date().toISOString() });
    }
    if (rows.length) {
      const { error } = await db.from("highlights").upsert(rows, { onConflict: "id", ignoreDuplicates: false });
      if (error) throw new Error(`highlights upsert: ${error.message}`);
    }
    if (posts.length) await setSetting(db, key, body.meta?.newest_id ?? posts[0].id);
    out.push(`highlights ${key === "hl_since_team" ? "team" : "league"}: ${rows.length} clips (${posts.length} read)`);
  }
}

/* ---------- morning refresh + score ---------- */
async function morningRefresh(db: any, mode: FeedMode, out: string[]) {
  if (mode !== "morning" || etHour() < 7) return;
  const today = etDate(Date.now());
  if ((await setting(db, "hl_refreshed", "")) === today) return;
  const { data } = await db.from("highlights").select("id, fetched_at").gte("created_at", new Date(Date.now() - 20 * 3600000).toISOString()).is("dup_of", null).limit(100);
  const rows = (data as any[]) ?? [];
  if (rows.length) {
    const body = await xGet("/2/tweets", { ids: rows.map((r) => r.id).join(","), "tweet.fields": "public_metrics", expansions: "attachments.media_keys", "media.fields": "public_metrics" });
    const views = new Map(((body.includes?.media as any[]) ?? []).map((m) => [m.media_key, m.public_metrics?.view_count]));
    const ts = new Date().toISOString();
    for (const p of (body.data as any[]) ?? []) {
      const v = ((p.attachments?.media_keys as string[]) ?? []).map((k) => views.get(k)).find((x) => x != null);
      const { data: cur } = await db.from("highlights").select("video").eq("id", p.id).maybeSingle();
      await db.from("highlights").update({ metrics: p.public_metrics, metrics_at: ts, ...(v != null && cur ? { video: { ...cur.video, views: v } } : {}) }).eq("id", p.id);
    }
    const gone = ((body.errors as any[]) ?? []).map((e) => e.resource_id ?? e.value).filter(Boolean);
    if (gone.length) await db.from("highlights").update({ hidden: true }).in("id", gone);
    // X doesn't re-bill a post read twice in the same UTC day; bill anything fetched before today.
    const billable = rows.filter((r) => r.fetched_at < utcMidnight()).length;
    await log(db, "hl_refresh", rows.length, billable * READ);
    out.push(`highlights refreshed ${rows.length}`);
  }
  await setSetting(db, "hl_refreshed", today);
}

async function score(db: any) {
  const { data } = await db.from("highlights").select("id, author_id, created_at, metrics_at, metrics, video").gte("created_at", new Date(Date.now() - 3 * 86400000).toISOString());
  const { data: accts } = await db.from("feed_accounts").select("user_id, weight").eq("lane", "highlights");
  const w = new Map(((accts as any[]) ?? []).map((a) => [a.user_id, Number(a.weight)]));
  for (const h of (data as any[]) ?? []) {
    const m = h.metrics ?? {};
    const views = Number(h.video?.views ?? m.impression_count ?? 0);
    const eng = Number(m.like_count ?? 0) * 20 + Number(m.retweet_count ?? 0) * 40;
    const hrs = Math.max(1, (Date.parse(h.metrics_at) - Date.parse(h.created_at)) / 3600000);
    const s = ((views + eng) * (w.get(h.author_id) ?? 0.8)) / Math.pow(hrs, 0.3);
    await db.from("highlights").update({ score: Math.round(s) }).eq("id", h.id);
  }
}

/* ---------- morning-after quotes ---------- */
async function morningQuote(db: any, mode: FeedMode, out: string[]) {
  if (mode !== "morning") return;
  const hour = etHour(), minute = new Date().getMinutes();
  if (hour < 8 || (hour === 8 && minute < 30) || hour >= 12) return;
  if ((await setting(db, "posting_mode", "preview")) !== "live") return;
  if ((await monthSpendAll(db)) >= (Number(await setting(db, "x_budget_month", "25")) || 25) * 0.8) return;
  if ((await setting(db, "hl_refreshed", "")) !== etDate(Date.now())) return; // pick on fresh view counts

  const { data: last } = await db.from("games").select("game_id, game_date").order("game_date", { ascending: false }).limit(1).maybeSingle();
  if (!last) return;
  const { data: grades } = await db.rpc("game_grades", { p_game: last.game_id });
  const byName = new Map(((grades as any[]) ?? []).map((g) => [g.full_name, g]));
  if (!byName.size) return; // box score / grades not in yet

  const { data: done } = await db.from("x_posts").select("payload, posted_at").eq("post_type", "highlight").gte("posted_at", new Date(Date.now() - 24 * 3600000).toISOString());
  const quotes = (done as any[]) ?? [];
  const forGame = quotes.filter((q) => q.payload?.game_id === last.game_id);
  if (forGame.length >= 2) return;
  const lastAt = quotes.map((q) => Date.parse(q.posted_at)).sort().pop();
  if (lastAt && Date.now() - lastAt < 45 * 60000) return;
  const { data: ours } = await db.from("x_posts").select("posted_at").not("posted_at", "is", null).order("posted_at", { ascending: false }).limit(1).maybeSingle();
  if (ours?.posted_at && Date.now() - Date.parse(ours.posted_at) < 20 * 60000) return;
  const { data: rp } = await db.from("feed_posts").select("reposted_at").not("reposted_at", "is", null).order("reposted_at", { ascending: false }).limit(1).maybeSingle();
  if (rp?.reposted_at && Date.now() - Date.parse(rp.reposted_at) < 20 * 60000) return;

  const usedPlayers = new Set(forGame.map((q) => q.payload?.player));
  const perAccount = (h: string) => quotes.filter((q) => q.payload?.handle === h).length;
  const { data: clips } = await db.from("highlights").select("id, handle, players, score").eq("game_id", last.game_id).eq("kind", "play").is("dup_of", null).eq("hidden", false).is("quoted_at", null).order("score", { ascending: false }).limit(25);
  const pick = ((clips as any[]) ?? []).find((c) => c.players?.length === 1 && !usedPlayers.has(c.players[0]) && byName.has(c.players[0])
    && perAccount(c.handle) < (TEAM.has(String(c.handle).toLowerCase()) ? 2 : 1));
  if (!pick) return;

  const g = byName.get(pick.players[0]);
  const highs = await careerHighs(last.game_id).catch(() => [] as string[]);
  const lastName = g.full_name.split(" ").slice(1).join(" ");
  const career = highs.some((h) => h.startsWith(`${lastName} ${g.pts} points`));
  let season = false;
  if (!career && Number(g.pts) >= 20) {
    const { data: prev } = await db.from("v_player_games").select("pts").eq("player_id", g.player_id).eq("season_id", currentSeason()).neq("game_id", last.game_id).order("pts", { ascending: false }).limit(1).maybeSingle();
    season = Boolean(prev && Number(g.pts) > Number((prev as any).pts));
  }
  const triple = Number(g.pts) >= 10 && Number(g.reb) >= 10 && Number(g.ast) >= 10;
  const note = career ? " Career high." : triple ? " Triple-double." : season ? " Season high." : "";
  const caption = `${g.full_name} last night: ${g.pts} PTS · ${g.reb} REB · ${g.ast} AST.${note}${g.lab ? ` Lab grade: ${g.lab}` : ""} 🦖`;

  const posted = await xPost(caption, undefined, undefined, undefined, pick.id);
  const now = new Date().toISOString();
  await db.from("x_posts").insert({ post_type: "highlight", payload: { clip_id: pick.id, game_id: last.game_id, player: g.full_name, handle: pick.handle }, caption, image_url: null, status: "posted", dedupe_key: `highlight:${pick.id}`, posted_at: now, x_post_id: posted.id, attempts: 1, cost: POST });
  await db.from("highlights").update({ quoted_at: now, quote_post_id: posted.id }).eq("id", pick.id);
  out.push(`quoted @${pick.handle} clip of ${g.full_name}`);
}

export async function runHighlights(db: any, mode: FeedMode) {
  const out: string[] = [];
  try {
    await ingest(db, mode, out);
    const t = await tagGames(db); if (t) out.push(`tagged ${t} clips to games`);
    await classify(db);
    const d = await dedupe(db); if (d) out.push(`re-merged ${d} duplicate clips`);
    await morningRefresh(db, mode, out);
    await score(db);
    await morningQuote(db, mode, out);
  } catch (e: any) {
    out.push(`highlights error: ${String(e?.message ?? e).slice(0, 200)}`); // never take the writer feed down with it
  }
  return out;
}
