/* eslint-disable @typescript-eslint/no-explicit-any */
// Launch burst (Sat Dec 5 to Mon Dec 7, 2026): extra posts on top of the regular cadence so the new
// Instagram and Facebook accounts aren't empty in their first 72 hours. Every fact is read from our
// own database (every Raptors game since the first season, 1995-96) at the moment it's built,
// never typed in by hand. Instagram, Facebook and Stories each get their own list: no repeats.
import { teamName } from "../teams";
import { fbLink } from "./build";

export type Fact = {
  id: string; label: string; headline: string;
  big?: string | null; bigLabel?: string | null;
  rows?: [string, string][]; note?: string | null;
  path: string; ig: string; fb: string;
};

const fmtN = (n: any) => Number(n).toLocaleString("en-CA");
const day = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const IG_TAGS = "#Raptors #WeTheNorth #NBA";

type Q = (db: any) => Promise<Fact | null>;

// Career totals, regular season, as a Raptor.
async function leaders(db: any, col: "pts" | "reb" | "ast" | "fg3m" | "stl" | "blk" | "gp", n = 5) {
  const { data } = await db.rpc("social_leaders", { p_col: col, p_limit: n });
  return ((data as any[]) ?? []).map((r) => ({ name: r.full_name, v: Number(r.total), gp: Number(r.gp) }));
}
// Best single games by a column (any season type unless given). The view carries the opponent.
async function singleGames(db: any, col: string, n = 5, seasonType: string | null = null) {
  let q = db.from("v_player_games").select("full_name, game_id, game_date, season_type, opponent_abbr, is_home, wl, team_pts, opp_pts, pts, reb, ast, fg3m, game_score").not(col, "is", null).order(col, { ascending: false }).limit(n);
  if (seasonType) q = q.eq("season_type", seasonType);
  const { data } = await q;
  return ((data as any[]) ?? []).map((r) => ({ ...r, g: r }));
}
const vs = (g: any) => (g ? `${g.is_home ? "vs" : "at"} the ${teamName(g.opponent_abbr)}` : "");

const leaderFact = (id: string, col: any, what: string, label: string): Q => async (db) => {
  const L = await leaders(db, col, 5);
  if (L.length < 3) return null;
  const [a] = L;
  return {
    id, label, headline: `Most ${what} in Raptors history`, big: fmtN(a.v), bigLabel: `${a.name}, ${what}`,
    rows: L.map((r, i) => [`${i + 1}. ${r.name}`, fmtN(r.v)]), note: "Regular season, as a Raptor", path: "/players",
    ig: `${a.name} has the most ${what} in Raptors history: ${fmtN(a.v)}. Then ${L[1].name} (${fmtN(L[1].v)}) and ${L[2].name} (${fmtN(L[2].v)}).\nWho climbs this list next? Every Raptor's career is at the link in bio.\n\n${IG_TAGS}`,
    fb: `The Raptors' all-time leader in ${what}: ${a.name}, with ${fmtN(a.v)}. Next are ${L[1].name} and ${L[2].name}.\n\nEvery Raptor since 1995, career and game by game: ${fbLink("/players", `launch_${id}`)}`,
  };
};

// ---------------- Instagram feed (in posting order) ----------------
export const IG_FACTS: Record<string, Q> = {
  welcome: async () => ({
    id: "welcome", label: "Purple Dinos", headline: "Raptors basketball, by the numbers", big: "1995", bigLabel: "Every Raptors game since",
    rows: [["Grades", "Every player, every game"], ["Raptordle", "A new mystery Raptor daily"], ["Stats Lab", "30 years, any stat"]], path: "/",
    ig: "Purple Dinos is a Raptors fan account run on numbers. Every Raptors game since 1995 is in our database: after each game we grade every player, post the recap, and run a daily guessing game called Raptordle.\nFollow for grades after every game. Everything else is at the link in bio.\n\n" + IG_TAGS,
    fb: "",
  }),
  points: leaderFact("points", "pts", "points", "Franchise leaders"),
  title2019: async (db) => {
    const { data } = await db.from("v_player_games").select("full_name, pts, game_id").eq("season_type", "Playoffs").like("season_id", "2018%");
    const rows = (data as any[]) ?? [];
    if (!rows.length) return null;
    const { data: gs } = await db.from("games").select("wl").eq("season_type", "Playoffs").like("season_id", "2018%");
    const w = ((gs as any[]) ?? []).filter((g) => g.wl === "W").length, l = ((gs as any[]) ?? []).length - w;
    const by = new Map<string, number>(); for (const r of rows) by.set(r.full_name, (by.get(r.full_name) ?? 0) + Number(r.pts));
    const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    return {
      id: "title2019", label: "2019 champions", headline: "The 2019 title run, by the numbers", big: `${w}-${l}`, bigLabel: "playoff record, 2019",
      rows: top.map(([n, p]) => [n, `${fmtN(p)} pts`]), note: "Points across the 2019 playoffs", path: "/stats-lab",
      ig: `The 2019 run: ${w} wins, ${l} losses, one championship. ${top[0][0]} scored ${fmtN(top[0][1])} points across those playoffs, ${top[1][0]} ${fmtN(top[1][1])}.\nWhere were you for Game 6?\n\n${IG_TAGS}`,
      fb: "",
    };
  },
  bestgame: async (db) => {
    const [g] = await singleGames(db, "game_score", 1);
    if (!g) return null;
    return {
      id: "bestgame", label: "Best game ever", headline: `The best single game in Raptors history`, big: String(g.pts), bigLabel: `${g.full_name}, points`,
      rows: [["Rebounds", String(g.reb)], ["Assists", String(g.ast)], ["Opponent", vs(g.g)], ["Date", day(g.game_date)]], note: "Ranked by Game Score, every game since 1995", path: "/stats-lab",
      ig: `By Game Score, the best game any Raptor has played: ${g.full_name}, ${g.pts} points ${vs(g.g)} on ${day(g.game_date)}.\nWere you watching?\n\n${IG_TAGS}`,
      fb: "",
    };
  },
  assists: leaderFact("assists", "ast", "assists", "Franchise leaders"),
  fifty: async (db) => {
    const rows = (await singleGames(db, "pts", 12)).filter((r) => Number(r.pts) >= 50);
    if (!rows.length) return null;
    return {
      id: "fifty", label: "The 50-point club", headline: `Every 50-point game in Raptors history`, big: String(rows.length), bigLabel: "50-point games since 1995",
      rows: rows.slice(0, 6).map((r) => [`${r.full_name}${r.season_type === "Playoffs" ? " (playoffs)" : ""}`, `${r.pts} · ${new Date(r.game_date + "T12:00:00Z").getUTCFullYear()}`]), path: "/stats-lab",
      ig: `${rows.length} times a Raptor has scored 50 or more: ${rows.map((r) => `${r.full_name} (${r.pts})`).join(", ")}.\nWho joins the club next?\n\n${IG_TAGS}`,
      fb: "",
    };
  },
  seasons: async (db) => {
    const { data } = await db.from("seasons").select("season_id, wins, losses, playoff_result").order("wins", { ascending: false }).limit(5);
    const rows = (data as any[]) ?? [];
    if (rows.length < 3) return null;
    return {
      id: "seasons", label: "Best seasons", headline: "The five best regular seasons in Raptors history", big: String(rows[0].wins), bigLabel: `wins in ${rows[0].season_id}`,
      rows: rows.map((r) => [r.season_id, `${r.wins}-${r.losses}`]), path: "/stats-lab",
      ig: `The most wins in a Raptors season: ${rows[0].wins}, in ${rows[0].season_id}.${(() => { const t = rows.find((r) => r.season_id === "2018-19"); return t && t !== rows[0] ? ` The 2018-19 title team won ${t.wins}.` : ""; })()}\nWhich season was the most fun to watch?\n\n${IG_TAGS}`,
      fb: "",
    };
  },
  threes: leaderFact("threes", "fg3m", "three-pointers", "Franchise leaders"),
  lab: async () => ({
    id: "lab", label: "How the Lab grades", headline: "How we grade every Raptor after every game", big: "A+", bigLabel: "the top 5% of games",
    rows: [["Per minute", "A bench player can earn an A"], ["Role-adjusted", "Shooting vs league average"], ["Curved", "On recent Raptors games"], ["Under 8 minutes", "No grade"]], path: "/grades",
    ig: "After every game we grade every Raptor. The grade is per minute, so a 12-minute bench player who nails his role can earn an A, and it's curved on recent Raptors games: an A+ is roughly the top 5% of nights.\nYou can grade them too: link in bio.\n\n" + IG_TAGS,
    fb: "",
  }),
  rebounds: leaderFact("rebounds", "reb", "rebounds", "Franchise leaders"),
  playoffgame: async (db) => {
    const [g] = await singleGames(db, "pts", 1, "Playoffs");
    if (!g) return null;
    return {
      id: "playoffgame", label: "Playoff high", headline: "The most points in a Raptors playoff game", big: String(g.pts), bigLabel: `${g.full_name}`,
      rows: [["Opponent", vs(g.g)], ["Date", day(g.game_date)], ["Result", g.g ? `${g.g.wl} ${g.g.team_pts}-${g.g.opp_pts}` : "-"]], path: "/stats-lab",
      ig: `The Raptors' playoff scoring record: ${g.full_name}, ${g.pts} points ${vs(g.g)} on ${day(g.game_date)}.\n\n${IG_TAGS}`,
      fb: "",
    };
  },
  raptordle: async (db) => {
    const { count } = await db.from("raptordle_players").select("player_id", { count: "exact", head: true });
    return {
    id: "raptordle", label: "Raptordle", headline: "Guess the mystery Raptor in eight tries", big: count ? fmtN(count) : "8", bigLabel: count ? "Raptors in the pool" : "guesses a day",
    rows: [["Clues", "Debut, seasons, games, PPG, RPG, APG"], ["Green", "Exact"], ["Gold", "Close"], ["New puzzle", "Every day at midnight"]], path: "/raptordle",
    ig: "Raptordle: one mystery Raptor a day, eight guesses, and his stats as a Raptor are the only clues. Green means exact, gold means close.\nPlay free at the link in bio.\n\n#Raptors #WeTheNorth #Raptordle",
    fb: "",
    };
  },
  games: leaderFact("games", "gp", "games played", "Franchise leaders"),
};

// ---------------- Facebook (each with a link; none repeat Instagram) ----------------
export const FB_FACTS: Record<string, Q> = {
  welcome: async () => ({
    id: "welcome", label: "Purple Dinos", headline: "Every Raptors game since 1995, graded and explained", big: "1995", bigLabel: "Every game since",
    path: "/",
    ig: "", fb: `Purple Dinos is a Raptors fan site built on numbers. After every game: the box score, a grade for every player, a plain recap and what decided it. Every day: Raptordle, a guess-the-Raptor game. All free.\n\n${fbLink("/", "launch_welcome")}`,
  }),
  grades: async () => ({
    id: "grades", label: "Jurassic Park Grades", headline: "Grade every Raptor after every game", big: "A-F", bigLabel: "You grade, the Lab grades, compare",
    path: "/grades",
    ig: "", fb: `After every Raptors game, grade the players yourself and see how your grades compare with the Lab's and with other fans'.\n\n${fbLink("/grades", "launch_grades")}`,
  }),
  steals: leaderFact("steals", "stl", "steals", "Franchise leaders"),
  teamhigh: async (db) => {
    const { data } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts, season_type").order("team_pts", { ascending: false }).limit(3);
    const rows = (data as any[]) ?? [];
    if (!rows.length) return null;
    const g = rows[0];
    return {
      id: "teamhigh", label: "Team record", headline: "The most points the Raptors have scored in a game", big: String(g.team_pts), bigLabel: `${vs(g)}, ${day(g.game_date)}`,
      rows: rows.map((r) => [`${vs(r)}, ${new Date(r.game_date + "T12:00:00Z").getUTCFullYear()}`, `${r.team_pts}-${r.opp_pts}`]), path: "/stats-lab",
      ig: "", fb: `The Raptors' highest-scoring game: ${g.team_pts} points ${vs(g)} on ${day(g.game_date)}${g.wl ? ` (${g.season_type === "Playoffs" ? "a playoff " : "a "}${g.wl === "W" ? "win" : "loss"}, ${g.team_pts}-${g.opp_pts})` : ""}.\n\nEvery Raptors season since 1995, any stat: ${fbLink("/stats-lab", "launch_teamhigh")}`,
    };
  },
  raptordle: async () => ({
    id: "raptordle", label: "Raptordle", headline: "A new mystery Raptor every day", big: "8", bigLabel: "guesses to find him",
    path: "/raptordle",
    ig: "", fb: `Can you name the Raptor from his stats alone? Raptordle gives you eight guesses: debut year, seasons, games and averages as a Raptor are the only clues. A new one every day at midnight.\n\n${fbLink("/raptordle", "launch_raptordle")}`,
  }),
  blocks: leaderFact("blocks", "blk", "blocks", "Franchise leaders"),
  email: async () => ({
    id: "email", label: "By email", headline: "The grades in your inbox the morning after every game", big: "8:30", bigLabel: "AM, the morning after",
    path: "/email",
    ig: "", fb: `Want the grades without checking? The morning after every Raptors game we send the Lab's top grades and a one-tap link to grade the players yourself. Plus a two-minute recap on Mondays. Unsubscribe in one click.\n\n${fbLink("/email", "launch_email")}`,
  }),
  ask: async () => ({
    id: "ask", label: "Ask the Lab", headline: "Ask any Raptors stats question", big: "30", bigLabel: "seasons of answers",
    path: "/ask",
    ig: "", fb: `Ask the Lab answers Raptors stats questions from our own database: who has the most threes in a playoff game, how this team compares to 2019, anything with a number.\n\n${fbLink("/ask", "launch_ask")}`,
  }),
};

// ---------------- Stories ----------------
export const STORY_FACTS: Record<string, Q> = {
  hello: async () => ({ id: "hello", label: "New here", headline: "Grades after every game. Raptordle every day.", big: "1995", bigLabel: "Every game since", path: "/", ig: "", fb: "" }),
  lowry: async (db) => {
    const L = await leaders(db, "ast", 1);
    return L[0] ? { id: "lowry", label: "Franchise leader", headline: `${L[0].name}: the Raptors' assists leader`, big: fmtN(L[0].v), bigLabel: "career assists as a Raptor", path: "/players", ig: "", fb: "" } : null;
  },
  vince: async (db) => {
    const [g] = await singleGames(db, "pts", 1, "Playoffs");
    return g ? { id: "vince", label: "Playoff high", headline: `${g.full_name}, ${day(g.game_date)}`, big: String(g.pts), bigLabel: `points ${vs(g.g)}`, path: "/stats-lab", ig: "", fb: "" } : null;
  },
  grade: async () => ({ id: "grade", label: "Your turn", headline: "Think the Lab got it wrong? Grade them yourself.", big: "A+", bigLabel: "to F, every player", path: "/grades", ig: "", fb: "" }),
  fvv: async (db) => {
    const [g] = await singleGames(db, "pts", 1);
    return g ? { id: "fvv", label: "Raptors record", headline: `${g.full_name} ${vs(g.g)}`, big: String(g.pts), bigLabel: "points, the most ever by a Raptor", path: "/stats-lab", ig: "", fb: "" } : null;
  },
  raptordle: async () => ({ id: "raptordle", label: "Raptordle", headline: "One mystery Raptor. Eight guesses.", big: "8", bigLabel: "guesses a day", path: "/raptordle", ig: "", fb: "" }),
};

/** On This Day (Facebook, once a day of the burst). */
export const otdFact = async (db: any): Promise<Fact | null> => {
  const { data } = await db.rpc("on_this_day");
  const r = ((data as any[]) ?? [])[0];
  if (!r) return null;
  const year = new Date(r.game_date + "T12:00:00Z").getUTCFullYear();
  const g = { is_home: r.is_home, opponent_abbr: r.opponent_abbr };
  return {
    id: `otd-${r.game_date}`, label: "On this day", headline: `${day(r.game_date)}: Raptors ${r.team_pts}, ${teamName(r.opponent_abbr)} ${r.opp_pts}`, big: String(year), bigLabel: vs(g),
    rows: r.top_name ? [["Top scorer", `${r.top_name}, ${r.top_pts}`], ["Result", r.wl === "W" ? "Win" : "Loss"]] : undefined, path: "/stats-lab",
    ig: "", fb: `On this day in ${year}, the Raptors ${r.wl === "W" ? "beat" : "lost to"} the ${teamName(r.opponent_abbr)} ${Math.max(r.team_pts, r.opp_pts)}-${Math.min(r.team_pts, r.opp_pts)}${r.top_name ? `. ${r.top_name} led Toronto with ${r.top_pts} points` : ""}.\n\nEvery Raptors game since 1995: ${fbLink("/stats-lab", "launch_otd")}`,
  };
};
