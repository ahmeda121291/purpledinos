/* eslint-disable @typescript-eslint/no-explicit-any */
// Quote Reel: the morning after a game, one postgame quote from the coach or a Raptors player, word for word as a
// tracked beat writer posted it, credited to the speaker and the writer by name (no @), next to a stat from the box.
//
// Rules: only the writers lane (feed_accounts lane 'writers'); only text inside quote marks; the speaker must be the
// head coach or a current Raptor; no audio or video of anyone, ever. If nothing passes, there is no Reel that day.
//
// Switch: app_settings.quote_reel  off | preview (render only, shows in /cards/social) | live (posts at 11 AM
// on Instagram and Facebook, counting toward the daily cap). Posting also needs video_mode = live.
import { getGamePage, gameSlug, longDay } from "../game";
import { teamName } from "../teams";
import { currentSeason } from "../nba";
import { parseQuote, people } from "./quoteParse";

// Which team number goes with the quote. First match wins; no match = the stat that most went the result's way.
const TOPICS: [RegExp, string][] = [
  [/free throw|\bFTs?\b|foul|whistle|\bref|officia|5 v(s|ersus)?\.? 8|\bcalls\b/i, "fta"],
  [/rebound|boards|glass|second.chance/i, "Rebounds"],
  [/three|3s\b|3-point|from deep/i, "Threes"],
  [/shooting|shot making|make shots|shots? (fall|drop)/i, "fg"],
  [/turnover|turn it over|giveaway|careless|took care of the ball/i, "Turnovers"],
];

export async function quoteJob(db: any, lg: any, queue: (key: string, comp: string, props: any, caption: string) => Promise<string | null>) {
  const p: any = await getGamePage(gameSlug(lg));
  if (!p || !p.tor || !p.opp) return null;
  const next = new Date(Date.parse(lg.game_date + "T12:00:00Z") + 86400000).toISOString().slice(0, 10);
  // Postgame window: 6 PM on game night to 10:30 the next morning, Toronto time (UTC-5; close enough in EDT).
  const [{ data: accts }, { data: cur }] = await Promise.all([
    db.from("feed_accounts").select("handle, name").eq("lane", "writers").eq("active", true),
    db.from("v_player_games").select("full_name").eq("season_id", currentSeason()).limit(1000),
  ]);
  const writers = new Map(((accts as any[]) ?? []).map((a) => [String(a.handle).toLowerCase(), a.name || a.handle]));
  if (!writers.size) return null;
  const { data: posts } = await db.from("feed_posts").select("id, handle, text, metrics, created_at")
    .gte("created_at", `${lg.game_date}T23:00:00Z`).lt("created_at", `${next}T15:30:00Z`)
    .in("handle", [...writers.keys(), ...((accts as any[]) ?? []).map((a) => a.handle)]).or("hidden.is.null,hidden.eq.false").limit(200);
  const ppl = people([...((cur as any[]) ?? []).map((r) => r.full_name), ...p.box.map((r: any) => r.full_name)]);
  const seen = new Set<string>();
  const cands = ((posts as any[]) ?? []).map((row) => {
    const q = parseQuote(String(row.text ?? ""), ppl);
    if (!q || seen.has(q.quote.slice(0, 40))) return null;
    seen.add(q.quote.slice(0, 40));
    const likes = Number(row.metrics?.like_count ?? row.metrics?.likes ?? 0);
    return { ...q, id: row.id, writer: writers.get(String(row.handle).toLowerCase()) as string, score: likes + (q.speaker.coach ? 40 : 0) + (q.named.length ? 15 : 0) };
  }).filter(Boolean).sort((a: any, b: any) => b.score - a.score) as any[];
  const c = cands[0];
  if (!c) return null;

  // The numbers: one or two team rows, plus the line of the player the quote is about (or who said it).
  const n = (x: any, k: string) => Number(x?.[k] ?? 0);
  const pct = (x: any, m: string, a: string) => (n(x, a) ? ((100 * n(x, m)) / n(x, a)).toFixed(1) + "%" : "0%");
  const cmp = (a: number, b: number, low = false) => (a === b ? 0 : (a > b) !== low ? 1 : -1);
  const ROWS: Record<string, (string | number)[]> = {
    fta: ["Free-throw attempts", String(n(p.tor, "FTA")), String(n(p.opp, "FTA")), cmp(n(p.tor, "FTA"), n(p.opp, "FTA"))],
    Rebounds: ["Rebounds", String(n(p.tor, "REB")), String(n(p.opp, "REB")), cmp(n(p.tor, "REB"), n(p.opp, "REB"))],
    Threes: ["Threes", `${n(p.tor, "FG3M")} of ${n(p.tor, "FG3A")}`, `${n(p.opp, "FG3M")} of ${n(p.opp, "FG3A")}`, cmp(n(p.tor, "FG3M"), n(p.opp, "FG3M"))],
    Turnovers: ["Turnovers", String(n(p.tor, "TOV")), String(n(p.opp, "TOV")), cmp(n(p.tor, "TOV"), n(p.opp, "TOV"), true)],
    fg: ["Field goals", pct(p.tor, "FGM", "FGA"), pct(p.opp, "FGM", "FGA"), cmp(n(p.tor, "FGM") / Math.max(1, n(p.tor, "FGA")), n(p.opp, "FGM") / Math.max(1, n(p.opp, "FGA")))],
  };
  const topic = TOPICS.find(([re]) => re.test(c.quote))?.[1];
  const won = p.won;
  const rows = topic ? [ROWS[topic]] : [ROWS.fg, ...["Rebounds", "Threes", "Turnovers"].map((k) => ROWS[k]).filter((r) => r[3] === (won ? 1 : -1)).slice(0, 1)];
  const who = c.named[0] ?? (c.speaker.coach ? null : c.speaker);
  const b = who ? p.box.find((r: any) => r.full_name === who.full) : null;
  const player = b ? { name: b.full_name, line: [[b.pts, "PTS"], [`${b.fgm}/${b.fga}`, "FG"], [`${b.ftm}/${b.fta}`, "FT"], [b.reb, "REB"], [b.ast, "AST"]] } : null;

  const opp = p.oppName ?? teamName(lg.opponent_abbr);
  const day = longDay(lg.game_date).split(",")[0];
  const hi = Math.max(p.game.team_pts, p.game.opp_pts), lo = Math.min(p.game.team_pts, p.game.opp_pts);
  const context = `After ${day}'s ${hi}-${lo} ${won ? "win" : "loss"} ${lg.is_home ? "vs" : "at"} the ${opp}`;
  const role = c.speaker.coach ? "Raptors head coach" : "Raptors";
  const props = { speaker: c.speaker.full, role, quote: c.quote, context, credit: c.writer, opp, rows, player, sourceId: String(c.id) };
  const statLine = rows.map((r: any) => `${r[0]}: Toronto ${r[1]}, ${opp} ${r[2]}.`).join(" ");
  const caption = `"${c.quote}"\n\n${c.speaker.full}, ${context.charAt(0).toLowerCase() + context.slice(1)}. Quote via ${c.writer}.\n\n${statLine}`;
  return queue(`quote:${lg.game_id}`, "quote", props, caption);
}
