// Which screens lead the home page hero, decided from the schedule and the clock alone.
// Pure (no fetches) so the page and the 5-minute cron agree on the same answer.
import type { Game } from "@/lib/schedule";

export type HeroKind = "live" | "next" | "grades" | "raptordle" | "vibe" | "pulse" | "record";
export type Moment = "live" | "gameday" | "postgame" | "eve" | "break" | "offseason";
export type Phase = "preseason" | "season" | "stretch" | "playoffs" | "offseason";
// The one habit the home page leads with: the picks before a game, the grades after it,
// Raptordle on the days in between. During a game the live scoreboard leads.
export type Habit = "live" | "pick" | "grade" | "play";

export type HeroPlan = {
  moment: Moment;
  phase: Phase;
  order: HeroKind[];
  hoursSinceFinal: number | null; // estimated from tip-off
  daysToNext: number | null;      // calendar days in Toronto, 0 = today
  gamesLeft: number;              // regular season
  showRecap: boolean;             // last game's recap still worth showing
  habit: Habit;                   // what the home hero asks you to do right now
};

const TZ = "America/Toronto";
const H = 3600000;
const etDay = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
const etHour = (t: number) => Number(new Date(t).toLocaleString("en-CA", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }));
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);

// Rules (Toronto time):
export const RULES = {
  finalAfterTip: 2.67 * H,  // ESPN's schedule has no end time; games run about 2h40m
  liveBefore: 5 * 60000,    // live screen from 5 min before tip
  liveAfter: 3.5 * H,       // until 3.5 h after tip (or ESPN says it's over)
  postgameHours: 24,        // last result leads for 24 h after the final
  backToBackHour: 10,       // ...unless we play again tonight: tonight's game leads from 10 AM
  gradesTailHours: 48,      // after 48 h the old result leaves the hero
  stretchGames: 20,         // last 20 regular-season games = the race
};

export function heroPlan(schedule: Game[], now: number, fallback?: { lastDate?: string | null; nextTipISO?: string | null }): HeroPlan {
  const reg = schedule.filter((g) => !g.playoffs);
  const done = schedule.filter((g) => g.done).sort((a, b) => a.tipISO.localeCompare(b.tipISO));
  const lastG = done[done.length - 1];
  const nextG = schedule.filter((g) => !g.done && Date.parse(g.tipISO) > now - RULES.liveAfter).sort((a, b) => a.tipISO.localeCompare(b.tipISO))[0];

  const finalAt = lastG ? Date.parse(lastG.tipISO) + RULES.finalAfterTip
    : fallback?.lastDate ? Date.parse(`${fallback.lastDate}T22:40:00-05:00`) : null;
  const tipISO = nextG?.tipISO ?? fallback?.nextTipISO ?? null;
  const tip = tipISO ? Date.parse(tipISO) : null;

  const hoursSinceFinal = finalAt != null && now >= finalAt ? (now - finalAt) / H : null;
  const today = etDay(now);
  const daysToNext = tip ? dayDiff(today, etDay(tip)) : null;
  const gameToday = daysToNext === 0;
  const gamesLeft = reg.filter((g) => !g.done).length;
  const played = reg.filter((g) => g.done).length;

  const phase: Phase = nextG?.playoffs ? "playoffs"
    : !tip || (daysToNext != null && daysToNext > 21 && gamesLeft === 0) ? "offseason"
    : played === 0 ? "preseason"
    : gamesLeft <= RULES.stretchGames ? "stretch" : "season";

  const isLive = !!tip && (nextG?.live || (now >= tip - RULES.liveBefore && now < tip + RULES.liveAfter));
  const recent = hoursSinceFinal != null && hoursSinceFinal < RULES.postgameHours;
  const moment: Moment = isLive ? "live"
    : recent && (!gameToday || etHour(now) < RULES.backToBackHour) ? "postgame"
    : gameToday ? "gameday"
    : phase === "offseason" ? "offseason"
    : daysToNext === 1 ? "eve" : "break";

  const tail = hoursSinceFinal != null && hoursSinceFinal < RULES.gradesTailHours;
  const race = phase === "stretch" || phase === "playoffs";
  const ORDER: Record<Moment, HeroKind[]> = {
    // The game in progress.
    live: ["live", "raptordle", "vibe", "pulse", "record"],
    // Tonight's game; on a back-to-back last night's grades stay one swipe away.
    gameday: ["next", "raptordle", ...(recent ? ["grades" as const] : []), "vibe", race ? "pulse" : "record", race ? "record" : "pulse"],
    // The 24 h after a final: the result and recap, then the daily game.
    postgame: ["grades", "raptordle", "next", "vibe", "pulse", "record"],
    // Day before a game: daily game first, then tomorrow's matchup.
    eve: ["raptordle", "next", ...(race ? ["pulse", "vibe"] as const : ["vibe", "pulse"] as const), "record", ...(tail ? ["grades" as const] : [])],
    // Two or more days off: daily game, the numbers, the mood. Next game at the back.
    break: ["raptordle", "pulse", "vibe", "record", "next", ...(tail ? ["grades" as const] : [])],
    offseason: ["raptordle", "record", "pulse", "vibe"],
  };

  const HABIT: Record<Moment, Habit> = { live: "live", gameday: "pick", postgame: "grade", eve: "play", break: "play", offseason: "play" };
  return { moment, phase, order: ORDER[moment], hoursSinceFinal, daysToNext, gamesLeft, showRecap: tail, habit: HABIT[moment] };
}

/** The habit the page can actually show: falls back to Raptordle (then to the scoreboard) when the data for it is missing. */
export function leadHabit(plan: HeroPlan, has: { picks: boolean; grades: boolean; raptordle: boolean }): Habit | null {
  const want = plan.habit;
  if (want === "live") return "live";
  if (want === "pick" && has.picks) return "pick";
  if (want === "grade" && has.grades) return "grade";
  return has.raptordle ? "play" : null;
}

export const MOMENT_LABEL: Record<Moment, string> = {
  live: "Live now", gameday: "Game day", postgame: "Post-game", eve: "Game tomorrow", break: "Off day", offseason: "Offseason",
};
