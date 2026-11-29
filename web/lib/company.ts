/* eslint-disable @typescript-eslint/no-explicit-any */
// "The Company": after a game, the rarest thing any Raptor did, measured against every
// Raptors game since 1995-96. One card the next morning, tagging the player (and any current
// teammate in the club) when we have a confirmed handle.
import { xGet } from "./x";

const NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number) => NUM[n] ?? String(n);
const LEGENDS = ["Vince Carter", "Kyle Lowry", "DeMar DeRozan", "Chris Bosh", "Kawhi Leonard", "Pascal Siakam", "Fred VanVleet", "Jose Calderon", "Damon Stoudamire", "Tracy McGrady", "Marc Gasol", "Jonas Valanciunas", "Serge Ibaka", "OG Anunoby", "Antonio Davis", "Charles Oakley"];

export const LABEL: Record<string, (s: any) => { req: string; line: { v: string; k: string }[] }> = {
  pts_reb_ast: (s) => ({ req: `${s.pts}+ PTS · ${s.reb}+ REB · ${s.ast}+ AST`, line: [{ v: s.pts, k: "PTS" }, { v: s.reb, k: "REB" }, { v: s.ast, k: "AST" }] }),
  pts_ast: (s) => ({ req: `${s.pts}+ PTS · ${s.ast}+ AST`, line: [{ v: s.pts, k: "PTS" }, { v: s.ast, k: "AST" }] }),
  pts_reb: (s) => ({ req: `${s.pts}+ PTS · ${s.reb}+ REB`, line: [{ v: s.pts, k: "PTS" }, { v: s.reb, k: "REB" }] }),
  pts_fg3m: (s) => ({ req: `${s.pts}+ PTS · ${s.fg3m}+ THREES`, line: [{ v: s.pts, k: "PTS" }, { v: s.fg3m, k: "3PM" }] }),
  pts_stl: (s) => ({ req: `${s.pts}+ PTS · ${s.stl}+ STL`, line: [{ v: s.pts, k: "PTS" }, { v: s.stl, k: "STL" }] }),
  pts_blk: (s) => ({ req: `${s.pts}+ PTS · ${s.blk}+ BLK`, line: [{ v: s.pts, k: "PTS" }, { v: s.blk, k: "BLK" }] }),
  reb_ast: (s) => ({ req: `${s.reb}+ REB · ${s.ast}+ AST`, line: [{ v: s.reb, k: "REB" }, { v: s.ast, k: "AST" }] }),
  pts_ts: (s) => ({ req: `${s.pts}+ PTS ON ${Math.floor(s.ts * 1000) / 10}%+ TRUE SHOOTING`, line: [{ v: s.pts, k: "PTS" }, { v: `${Math.round(s.ts * 1000) / 10}`, k: "TS%" }] }),
  ast_tov: (s) => ({ req: `${s.ast}+ AST · ${s.tov === 0 ? "ZERO" : `${s.tov} OR FEWER`} TURNOVERS`, line: [{ v: s.ast, k: "AST" }, { v: s.tov, k: "TOV" }] }),
  fg3m: (s) => ({ req: `${s.fg3m}+ THREES`, line: [{ v: s.fg3m, k: "3PM" }, { v: s.pts, k: "PTS" }] }),
  pts: (s) => ({ req: `${s.pts}+ POINTS`, line: [{ v: s.pts, k: "PTS" }] }),
  stocks: (s) => ({ req: `${s.stl}+ STL · ${s.blk}+ BLK`, line: [{ v: s.stl, k: "STL" }, { v: s.blk, k: "BLK" }] }),
};
// The short form for captions: "24 / 10 / 14".
export const shortLine = (tmpl: string, s: any) => LABEL[tmpl](s).line.map((x) => x.v).join(" / ") + (tmpl === "pts_reb_ast" ? "" : ` (${LABEL[tmpl](s).line.map((x) => x.k.toLowerCase()).join(" / ")})`);

function score(c: any) {
  const others = (c.club as any[]).filter((m) => m.name !== c.full_name);
  const self = (c.club as any[]).find((m) => m.name === c.full_name);
  let s = 100 - others.length * 15 - Math.min(c.prior_games, 10) * 2;
  s += (c.tmpl.split("_").length) * 4;                       // multi-stat lines are more impressive
  if (!c.prior_games) s += 15;                               // first time ever
  if (Number(c.career_games) < 250) s += 10;                 // young and bench guys first: they share more
  s += Math.min(2, others.filter((m) => LEGENDS.includes(m.name)).length) * 6;
  if (self && !others.length) s += 5;                        // "only he has done this"
  return s;
}

export async function pickCompany(db: any, gameId: string) {
  const { data, error } = await db.rpc("company_candidates", { p_game_id: gameId });
  if (error) throw new Error(error.message);
  const rows = ((data as any[]) ?? []).map((c) => ({ ...c, score: score(c) })).sort((a, b) => b.score - a.score);
  return rows[0] ?? null;
}

// "Only two Raptors have ever done this." and friends.
export function headline(c: any) {
  const others = (c.club as any[]).filter((m) => m.name !== c.full_name);
  const self = (c.club as any[]).find((m) => m.name === c.full_name);
  const where = c.season_type === "Playoffs" ? "Raptors playoff history" : "Raptors history";
  if (!c.prior_games) return { big: "A first.", small: `Never done before in ${where}.` };
  if (self && !others.length) return { big: `Only ${c.full_name.split(" ").pop()}.`, small: `${self.times === 1 ? "Second time he's done it" : `Time No. ${self.times + 1} for him`}. No other Raptor ever has.` };
  const total = others.length + 1;
  return { big: `Only ${word(total)} Raptors.`, small: `Ever. In ${where.replace("Raptors ", "")} since 1995–96.` };
}

export async function handlesFor(db: any, names: string[]) {
  const { data } = await db.from("player_handles").select("full_name, handle").eq("confirmed", true).in("full_name", names);
  return new Map(((data as any[]) ?? []).filter((r) => r.handle).map((r) => [r.full_name, r.handle]));
}

/* Discover handles from @Raptors' own posts: the team tags its players, which is the best
   evidence we can get. Results land unconfirmed; a person confirms before anything is tagged. */
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
export async function discoverHandles(db: any) {
  const { data: roster } = await db.from("v_player_games").select("full_name").gte("game_date", new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10));
  const names = [...new Set(((roster as any[]) ?? []).map((r) => r.full_name))];
  const res = await xGet("/2/tweets/search/recent", {
    query: "from:Raptors has:mentions -is:retweet", max_results: "100",
    expansions: "entities.mentions.username", "user.fields": "name,username,verified,verified_type,public_metrics",
  });
  const posts = (res.data as any[]) ?? [];
  const users = (res.includes?.users as any[]) ?? [];
  await db.from("x_usage").insert({ kind: "company_handles", units: posts.length, cost: posts.length * 0.005 + users.length * 0.01 });
  const found: any[] = [];
  for (const name of names) {
    const n = norm(name), last = norm(name.split(" ").slice(1).join(" "));
    const u = users.find((x) => norm(x.name) === n) ?? users.find((x) => norm(x.name).includes(last) && norm(x.name).includes(norm(name.split(" ")[0]).slice(0, 3)));
    if (!u) continue;
    const row = { full_name: name, handle: u.username, x_user_id: u.id, followers: u.public_metrics?.followers_count ?? null, verified: Boolean(u.verified || u.verified_type), source: "raptors_mentions", updated_at: new Date().toISOString() };
    const { data: existing } = await db.from("player_handles").select("confirmed, handle").eq("full_name", name).maybeSingle();
    if (existing?.confirmed && existing.handle === u.username) continue;
    await db.from("player_handles").upsert({ ...row, confirmed: false });
    found.push(row);
  }
  return { posts: posts.length, matched: found, missing: names.filter((n) => !found.some((f) => f.full_name === n)) };
}
