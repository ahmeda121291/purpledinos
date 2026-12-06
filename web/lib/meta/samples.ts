/* eslint-disable @typescript-eslint/no-explicit-any */
// Fixed sample data for the preview gallery (/cards/social). Preview deployments can't read
// the server-only tables, so every design can be checked without production access.
// Numbers come from real games (Dec 2 at San Antonio, Nov 29 vs Denver) unless marked.
import type { Kind } from "./build";

const TAKE = {
  kind: "vibe", date: "2026-12-05", credit: null, path: "/",
  facts: {
    score: 58, label: "Impatient, awaiting reinforcements", emoji: "⏳", date: "2026-12-06", record: "8-13", earlier: { score: 62, date: "2026-12-04" },
    themes: [
      { title: "The Sabonis debate", take: "Some call him a clear upgrade on Poeltl; others balk at the defence and the price in picks." },
      { title: "Waiting on the injured", take: "Reinforcements are reportedly close, but no word on Kawhi and Barrett is still a few steps away." },
      { title: "Barnes appreciation", take: "Praise for Scottie Barnes is near unanimous, with a side argument over who doubted him first." },
    ],
    hot: { name: "Scottie Barnes", why: "Praise keeps piling up, including from former doubters." },
    cold: { name: "Jakob Poeltl", why: "Fans are openly shopping for an upgrade at centre." },
  },
  ig: { headline: "Patience is running out at 8-13", big: "58", bigLabel: "Vibe Index, out of 100", take: "The mood has slipped from 62 to 58 and the talk has moved from moral victories to trade targets. A team this young needs another month before anyone hits the panic button.", caption: "" },
  fb: { question: "Is 58 too generous for an 8-13 team?", headline: "Raptors fans are done with moral victories", big: "58", bigLabel: "Vibe Index today, down from 62", take: "The Vibe Index, our daily read of Raptors fans online, slipped to 62 out of 100. Fans still like what Allen Graves and Jamal Shead are showing, but at 8-13 the conversation has turned to trades. That is the wrong reflex this early: the young core needs minutes, not a shake-up.", caption: "" },
};

type Sample = { data: any; note?: string };
export const SAMPLES = {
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
      low: { name: "Alijah Martin", lab: "C-", pts: 12, fgm: 4, fga: 13, min: 24 }, verdict: "Outshot and outscored",
    },
    note: "Quarter scores and the rough-night line are made up for the sample; the real post uses ESPN's line score and the lowest Lab grade among players with 15+ minutes.",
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
  ig_take: { data: { ...TAKE, side: "ig" }, note: "Written by Claude from real numbers (the Dec 4 Vibe Index). Rotates between Vibe Index and a hot stat; a trade rumor takes the slot only when one of our tracked writers posted a sourced report, credited by name." },
  fb_take: { data: { ...TAKE, side: "fb" }, note: "Same take, worded differently, at 5 PM with a link." },
  igs_raptordle: { data: { no: 5, date: "2026-12-05", y: { no: 4, answer: "Terence Davis", showRate: false } } },
  igs_gameday: { data: null as any },
  igs_final: { data: null as any },
  igs_grade: { data: null as any },
  fb_recap: { data: null as any },
  fb_gameday: {
    data: { date: "2026-12-02", opp: "Spurs", oppAbbr: "SA", home: false, tip: "8:00 PM", day: "Wed, Dec 2", venue: "Frost Bank Center", headline: "Spurs are 17-5. We are, well, us.", one: { big: "27.4", label: "Free throws we hand out" }, hasPreview: true },
  },
  fb_raptordle: {
    data: { no: 5, board: null },
    note: "Shown without a board: last week's leaders appear only once 5 or more people are ranked.",
  },
  fb_schedule: {
    data: { from: "2026-12-07", games: [
      { day: "Mon, Dec 7", time: "7:30 PM", opp: "Celtics", home: true, tv: "TSN" },
      { day: "Wed, Dec 9", time: "7:00 PM", opp: "Magic", home: false, tv: null },
      { day: "Fri, Dec 11", time: "7:30 PM", opp: "Knicks", home: true, tv: "Sportsnet" },
      { day: "Sun, Dec 13", time: "6:00 PM", opp: "Bulls", home: false, tv: null },
    ] },
    note: "Opponents and times are made up for the sample; the real post reads ESPN's schedule.",
  },
} as Record<Kind, Sample>;
const LAUNCH_FACT = {
  id: "points", label: "Franchise leaders", headline: "Most points in Raptors history", big: "13,296", bigLabel: "DeMar DeRozan, points",
  rows: [["1. DeMar DeRozan", "13,296"], ["2. Kyle Lowry", "10,540"], ["3. Chris Bosh", "10,275"], ["4. Vince Carter", "9,420"], ["5. Pascal Siakam", "8,875"]],
  note: "Regular season, as a Raptor", path: "/players",
  ig: "DeMar DeRozan has the most points in Raptors history: 13,296. Then Kyle Lowry (10,540) and Chris Bosh (10,275).\nWho climbs this list next? Every Raptor's career is at the link in bio.\n\n#Raptors #WeTheNorth #NBA",
  fb: "The Raptors' all-time leader in points: DeMar DeRozan, with 13,296. Next are Kyle Lowry and Chris Bosh.\n\nEvery Raptor since 1995, career and game by game: https://www.purpledinos.ca/players?utm_source=facebook&utm_medium=social&utm_campaign=launch_points",
};
SAMPLES.ig_launch = { data: LAUNCH_FACT, note: "Launch weekend: one of about 13 history cards, each built from our database when it posts." };
SAMPLES.fb_launch = { data: { ...LAUNCH_FACT, headline: "The Raptors' all-time scoring leader" } };
SAMPLES.igs_launch = { data: { ...LAUNCH_FACT, label: "Franchise leader", headline: "DeMar DeRozan: the Raptors' scoring leader", bigLabel: "career points as a Raptor" } };
SAMPLES.fb_recap.data = SAMPLES.ig_postgame.data;
SAMPLES.fb_recap.data = SAMPLES.ig_postgame.data;
SAMPLES.igs_final.data = SAMPLES.ig_postgame.data;
SAMPLES.igs_grade.data = SAMPLES.ig_postgame.data;
SAMPLES.igs_gameday.data = SAMPLES.fb_gameday.data;

// Engagement posts (engage_mode). Scoring numbers are real (last 5 games before Dec 6); the opponent and tip are made up.
SAMPLES.ig_predict = {
  data: { opp: "Celtics", home: true, tip: "7:30 PM", day: "Mon, Dec 7", span: 5, top: [
    { name: "Scottie Barnes", ppg: 36.3, high: 41, games: 4 }, { name: "Immanuel Quickley", ppg: 17.5, high: 0, games: 4 },
    { name: "Jakob Poeltl", ppg: 13, high: 0, games: 5 }, { name: "Collin Murray-Boyles", ppg: 12.3, high: 0, games: 4 },
  ] },
  note: "New. Instagram poll with the four top scorers over the last five games. Opponent and tip time are made up for the sample.",
};
SAMPLES.ig_thisorthat = {
  data: {
    a: { name: "DeMar DeRozan", gp: 675, ppg: "19.7", rpg: "4.1", apg: "3.1", from: 2009, to: 2018 },
    b: { name: "Kyle Lowry", gp: 601, ppg: "17.5", rpg: "4.9", apg: "7.1", from: 2012, to: 2021 },
  },
  note: "New. Real career numbers from our database. 14 pairs rotate (Carter/Bosh, Siakam/DeRozan, Barnes/Siakam...).",
};
SAMPLES.fb_question = { data: { q: "Your all-time Raptors starting five?", sub: "Five names, any era. Bench is optional.", slots: ["PG", "SG", "SF", "PF", "C"], label: "Fan question" }, note: "New. 12 questions rotate weekly. No link on purpose: this one is for comments." };
