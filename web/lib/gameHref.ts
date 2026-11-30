// Game page addresses: /games/2026-11-27-raptors-vs-nets. Date + teams, so the link never
// changes when the official NBA id replaces ESPN's stand-in id. Kept dependency-free so any
// module (sync, sitemap, components) can import it.
import { slugify } from "./slug";
import { teamName } from "./teams";

type Ref = { game_date: string; opponent_abbr: string; is_home: boolean };
export const gameSlug = (g: Ref) => `${g.game_date}-raptors-${g.is_home ? "vs" : "at"}-${slugify(teamName(g.opponent_abbr))}`;
export const gameHref = (g: Ref) => `/games/${gameSlug(g)}`;
