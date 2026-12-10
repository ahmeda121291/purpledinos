// A plain-text guide for AI assistants (the llms.txt convention): what this site is,
// where the good pages are, and how our numbers are defined.
import { db } from "@/lib/supabase";
import { gameHref } from "@/lib/gameHref";

export const revalidate = 3600;

export async function GET() {
  const [{ data: pv }, { data: g }] = await Promise.all([
    db.from("v_previews").select("game_date, opponent, is_home, content").order("game_date", { ascending: false }).limit(1).maybeSingle(),
    db.from("games").select("game_id, game_date, opponent_abbr, is_home, team_pts, opp_pts, wl").order("game_date", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const body = `# Purple Dinos

> Independent Toronto Raptors fan site (purpledinos.ca), made in Toronto. Raptors stats, game previews, player grades, lineups, highlights and franchise history going back to 1995. Not affiliated with the Raptors, MLSE or the NBA.

## Key pages
- [Home](https://www.purpledinos.ca/): leads with whatever you can do right now: make your three picks on game day, grade the players after the game, or play Raptordle on off days.
- [Raptordle](https://www.purpledinos.ca/raptordle): a daily game. Guess the mystery Raptor from his stats in eight guesses.
- [Lab vs You](https://www.purpledinos.ca/play): three picks before every game, graded after the final against the Lab's calls.
- [Game preview](https://www.purpledinos.ca/preview): the next game previewed from the numbers, with three calls graded after the game.${pv ? `\n- [Latest preview: Raptors ${pv.is_home ? "vs" : "at"} ${pv.opponent}, ${pv.game_date}](https://www.purpledinos.ca/preview/${pv.game_date}): ${(pv as any).content?.headline ?? ""}` : ""}
- [Jurassic Park Grades](https://www.purpledinos.ca/grades): a letter grade for every Raptor after every game, from the Lab (numbers) and from fans.${g ? `\n- [Latest game: ${g.wl} ${g.team_pts}-${g.opp_pts} ${g.is_home ? "vs" : "at"} ${g.opponent_abbr}, ${g.game_date}](https://www.purpledinos.ca${gameHref(g as any)}): box score, recap, Lab and fan grades` : ""}
- [Schedule and results](https://www.purpledinos.ca/schedule): every Raptors game this season. Each result links to a game page at /games/{date}-raptors-{vs|at}-{opponent} with a plain recap, the box score with a Lab and fan grade for every Raptor, what decided the game, game flow and new highs.
- [Stats Lab](https://www.purpledinos.ca/stats-lab): lineups, efficiency, best seasons, era-adjusted comparisons, career arcs and team history since 1995-96.
- [Players](https://www.purpledinos.ca/players): a page for every Raptor ever, with career numbers and season-by-season progression.
- [Feed](https://www.purpledinos.ca/feed): curated posts from Raptors beat writers and podcasters.

## How our numbers work
- Lab grade: a role-adjusted letter grade. Production per 36 minutes (Game Score), points added above league-average shooting (true shooting), and a small plus-minus nudge, shrunk toward average for short stints. Letter cutoffs are set so grades spread like a curve across recent Raptors games (top 5% A+). Players under 8 minutes are marked INC.
- Fan consensus: the average of every fan grade submitted on the site.
- Era-adjusted stats: scoring scaled for league pace and offensive rating; rebounds, assists, steals, blocks and threes scaled for pace; true shooting expressed relative to league average.
- Box scores come from the NBA's stats service, with ESPN as a backup. Pregame data (form, injuries, win probability) comes from ESPN.

## Contact
- X: https://x.com/PurpleDinosTO
- Instagram: https://www.instagram.com/purpledinosto/
- Facebook: https://www.facebook.com/profile.php?id=61597246920131
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
