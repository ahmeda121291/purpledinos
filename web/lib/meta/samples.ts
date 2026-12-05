/* eslint-disable @typescript-eslint/no-explicit-any */
// Fixed sample data for the preview gallery (/cards/social). Preview deployments can't read
// the server-only tables, so every design can be checked without production access.
// Numbers come from real games (Dec 2 at San Antonio, Nov 29 vs Denver) unless marked.
import type { Kind } from "./build";

export const SAMPLES: Record<Kind, { data: any; note?: string }> = {
  ig_postgame: {
    data: {
      gameId: "E401910088", date: "2026-12-02", dateLong: "Wednesday, December 2, 2026", opp: "Spurs", oppAbbr: "SAS", home: false, won: false,
      us: 109, them: 120, record: "8-13", streak: 2, venue: "Frost Bank Center",
      quarters: [{ tor: 27, opp: 31 }, { tor: 25, opp: 29 }, { tor: 30, opp: 32 }, { tor: 27, opp: 28 }],
      top: [
        { name: "Allen Graves", lab: "A", pts: 25, reb: 8, ast: 3, fgm: 9, fga: 17, min: 37, normal: "25 pts (avg 6.2) · 8 reb (avg 3.7)" },
        { name: "Jakob Poeltl", lab: "B+", pts: 16, reb: 10, ast: 5, fgm: 7, fga: 11, min: 30, normal: "16 pts (avg 9.1)" },
        { name: "Jamal Shead", lab: "B+", pts: 23, reb: 1, ast: 9, fgm: 7, fga: 18, min: 37, normal: "23 pts (avg 7.6)" },
      ],
      deciders: ["Field goal shooting: Toronto 45.5%, Spurs 54.7%.", "Free throws made: Toronto 21 of 31, Spurs 30 of 34."],
      team: [["Field goals", "45.5%", "54.7%", -1], ["Threes", "8/21", "8/28", 0], ["Free throws", "21/31", "30/34", -1], ["Rebounds", "41", "39", 1], ["Turnovers", "12", "13", 1]],
      oppTop: null, missing: [], href: "/games/2026-12-02-raptors-at-spurs",
    },
    note: "Quarter scores are made up for the sample; the real post uses ESPN's line score.",
  },
  ig_raptordle: {
    data: { no: 5, date: "2026-12-05", y: { no: 4, answer: "Terence Davis", played: 64, solved: 23, pct: 36, dist: [0, 1, 2, 5, 6, 4, 3, 2], showRate: true } },
    note: "Yesterday's answer is real. The solve rate is illustrative: it only shows once 10 or more people played (1 did yesterday); below that the slide shows the answer alone.",
  },
  ig_statweek: {
    data: { name: "Scottie Barnes", date: "2026-11-29", opp: "Nuggets", home: true, wl: "W", pts: 41, reb: 10, ast: 4, stl: 0, blk: 0, fgm: 16, fga: 29, fg3m: 0, ts: 63, big: "41", bigLabel: "points", seasonRank: 1, seasonGames: 20 },
  },
  ig_milestone: {
    data: { gameId: "E401910088", date: "2026-12-02", opp: "Spurs", home: false, name: "Allen Graves", stat: "points", value: 25, prev: 20, games: 20, margin: 5, others: [] },
  },
  fb_recap: { data: null as any },
  fb_gameday: {
    data: { date: "2026-12-02", opp: "Spurs", home: false, tip: "8:00 PM", day: "Wed, Dec 2", venue: "Frost Bank Center", headline: "Spurs are 17-5. We are, well, us.", one: { big: "27.4", label: "Free throws we hand out" }, hasPreview: true },
  },
  fb_raptordle: {
    data: { no: 5, board: null },
    note: "Shown without a board: last week's leaders appear only once 5 or more people are ranked.",
  },
  fb_fan: { data: null as any },
  fb_schedule: {
    data: { from: "2026-12-07", games: [
      { day: "Mon, Dec 7", time: "7:30 PM", opp: "Celtics", home: true, tv: "TSN" },
      { day: "Wed, Dec 9", time: "7:00 PM", opp: "Magic", home: false, tv: null },
      { day: "Fri, Dec 11", time: "7:30 PM", opp: "Knicks", home: true, tv: "Sportsnet" },
      { day: "Sun, Dec 13", time: "6:00 PM", opp: "Bulls", home: false, tv: null },
    ] },
    note: "Opponents and times are made up for the sample; the real post reads ESPN's schedule.",
  },
};
SAMPLES.fb_recap.data = SAMPLES.ig_postgame.data;
SAMPLES.fb_fan.data = {
  total: 24,
  pick: [
    { name: "Jurassic Park Lifer", color: "#9A72F5" }, { name: "Box Score Goblin", color: "#7FB3D5" }, { name: "The Kawhi Widow", color: "#B9A4F0" },
    { name: "Tank Commander", color: "#8FA37A" }, { name: "The Armchair Coach", color: "#86B37D" }, { name: "Maple Ball Patriot", color: "#E85D75" },
  ],
};
