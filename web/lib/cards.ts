/* eslint-disable @typescript-eslint/no-explicit-any */
import { SHOW_COUNTS_FROM } from "./counts";
import { db } from "./supabase";
import { vibeDelta } from "./vibeDelta";
import { catWord, fmt, getLastGame, getLegendComps, getLineups, getOnThisDay, getRecordWatch, getSeasonPulse, getTrendReport } from "./data";
import { getInjuries, getNextGame } from "./feeds";
import { teamName } from "./teams";
import { timeMachine, tracker, growth, trivia, triviaReveal } from "./social";
import { pickCompany, headline as companyHeadline, LABEL as COMPANY_LABEL, shortLine, handlesFor } from "./company";
import { tagShare } from "./slug";
import { gradesRpc } from "./gradesRpc";
import { dailyRecap, lastWeekBoard } from "./raptordle";
import { admin } from "./ingest";
import { oneBig } from "@/lib/oneNumber";

export const CARD_TYPES = ["gameday", "final", "gradesopen", "grades", "record", "onthisday", "report", "lineup", "legends", "timemachine", "tracker", "growth", "trivia", "reveal", "vibes", "company", "raptordle", "rdweek"] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const CARD_META: Record<CardType, { name: string; when: string }> = {
  gameday: { name: "Game Day", when: "Game mornings, 10 AM" },
  final: { name: "Final", when: "About 15 min after the buzzer" },
  gradesopen: { name: "Grades Are Open", when: "30–45 min after the Final" },
  grades: { name: "Jurassic Park Grades", when: "Noon the day after a game" },
  record: { name: "Record Watch", when: "When someone gets close, and the moment a record falls" },
  onthisday: { name: "On This Day", when: "Daily, 12 PM" },
  report: { name: "The 401 Report", when: "Mondays" },
  lineup: { name: "Lineup Lab", when: "Wednesdays" },
  legends: { name: "Same Age, Same Jersey", when: "Fridays" },
  timemachine: { name: "Time Machine + poll", when: "Tuesdays" },
  tracker: { name: "Then vs Now", when: "Thursdays (alternating)" },
  growth: { name: "Growth Chart", when: "Thursdays (alternating)" },
  trivia: { name: "Raptors Trivia poll", when: "Saturdays" },
  reveal: { name: "Trivia answer", when: "Sundays" },
  vibes: { name: "Vibe Check", when: "Daily, 11 AM" },
  company: { name: "The Company", when: "Morning after a game, 9 AM, when someone does something rare" },
  raptordle: { name: "Raptordle", when: "Daily, 9 AM" },
  rdweek: { name: "Raptordle weekly leaders", when: "Mondays, noon" },
};

const tz = "America/Toronto";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: tz, weekday: "long", month: "short", day: "numeric" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: tz, hour: "numeric", minute: "2-digit" }).replace(/\./g, "").toUpperCase();
const longDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
const short = (n: string) => n.replace(/^(\S)\S*\s/, "$1. ");

export type Card = { type: CardType; caption: string; data: any; image?: string | null; poll?: { options: string[]; minutes: number }; pollText?: string } | null;

export async function getCard(type: CardType): Promise<Card> {
  const social: Record<string, () => Promise<any>> = { timemachine: timeMachine, tracker, growth, trivia: () => trivia(0), reveal: triviaReveal };
  if (social[type]) { const s = await social[type](); return s ? { type, ...s } : null; }
  switch (type) {
    case "gameday": {
      const [next, pulse, inj] = await Promise.all([getNextGame(), getSeasonPulse(), getInjuries()]);
      if (!next) return null;
      const l10 = pulse.find((p: any) => p.span === "last10");
      const out = inj.filter((i) => /out/i.test(i.status)).map((i) => i.name);
      const data = { opponent: next.opponent, isHome: next.isHome, when: `${day(next.tipISO)} · ${time(next.tipISO)} ET`, venue: next.venue, l10, out };
      const pvDate = new Date(next.tipISO).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
      const { data: pv } = await db.from("v_previews").select("content, picks").eq("game_date", pvDate).maybeSingle();
      const one = (pv as any)?.content?.one_number;
      if (pv && one) {
        (data as any).preview = {
          date: pvDate, headline: (pv as any).content.headline, one: { big: oneBig(one) ?? "", label: one.label },
          picks: (((pv as any).picks as any[]) ?? []).map((p) => ({ big: p.line == null ? (p.call === "yes" ? "YES" : "NO") : `${p.call === "over" ? "OVER" : "UNDER"} ${p.line}`, label: p.label })),
        };
      }
      const caption = one
        ? `${(pv as any).content.headline} 🦖 Raps ${next.isHome ? "vs" : "at"} ${next.opponent}, ${time(next.tipISO)} ET.`
        : `GAME DAY 🦖 Raps ${next.isHome ? "vs" : "at"} ${next.opponent}, ${time(next.tipISO)} ET.${l10 ? ` Last 10: ${fmt.signed(l10.net)} net rating.` : ""}${out.length ? ` Out: ${out.slice(0, 3).join(", ")}.` : ""} Let's get it.`;
      return { type, caption, data };
    }
    case "final": {
      const last = await getLastGame();
      if (!last) return null;
      const g = last.game, s = last.top[0];
      const won = g.wl === "W";
      const caption = `FINAL: Raptors ${g.team_pts}, ${teamName(g.opponent_abbr)} ${g.opp_pts}. ${s ? `${s.full_name}: ${s.pts}/${s.reb}/${s.ast} on ${fmt.pct(s.ts_pct)} TS.` : ""} ${won ? "Dub. 🦖" : "On to the next one."}`;
      return { type, caption, data: { ...g, opponent: teamName(g.opponent_abbr), date: longDate(g.game_date), top: last.top } };
    }
    case "gradesopen": {
      const g = await getLatestGrades();
      if (!g) return null;
      const rows = g.rows.filter((r: any) => r.lab !== "INC").slice(0, 8);
      if (!rows.length) return null;
      const order = ["A+", "A", "B+", "B", "C+", "C", "D", "F"];
      const topScorer = [...rows].sort((a: any, b: any) => b.pts - a.pts)[0];
      const starters = [...rows].sort((a: any, b: any) => Number(b.minutes) - Number(a.minutes)).slice(0, 5);
      const harsh = [...starters].sort((a: any, b: any) => order.indexOf(b.lab) - order.indexOf(a.lab))[0];
      const hook = order.indexOf(topScorer.lab) >= 2 ? topScorer : harsh;
      const vs = `${g.game.is_home ? "vs" : "at"} ${teamName(g.game.opponent_abbr)}`;
      const caption = `GRADES ARE OPEN 🦖 The Lab gave ${hook.full_name} a${/^[AF]/.test(hook.lab) ? "n" : ""} ${hook.lab} ${vs} (${hook.pts} pts, ${hook.fgm}/${hook.fga} FG, ${Number(hook.plus_minus) > 0 ? "+" : ""}${hook.plus_minus}). Agree?\n\nReply with your grades (${starters.slice(0, 2).map((r: any, i: number) => `${String(r.full_name).split(" ").slice(-1)[0]} ${i ? "B" : "A+"}`).join(", ")}…) and the Lab sends back your report card 👇`;
      return { type, caption, data: { game: { ...g.game, opponent: teamName(g.game.opponent_abbr), date: longDate(g.game.game_date) }, rows, voters: 0, open: true } };
    }
    case "grades": {
      const g = await getLatestGrades();
      if (!g) return null;
      const rows = g.rows.filter((r: any) => r.lab !== "INC").slice(0, 8);
      const voted = rows.filter((r: any) => r.fan);
      const vs = `${g.game.is_home ? "vs" : "at"} ${teamName(g.game.opponent_abbr)}`;
      let caption: string;
      if (g.voters >= 10 && voted.length) {
        const fanFav = [...voted].sort((a: any, b: any) => Number(b.fan_avg) - Number(a.fan_avg))[0];
        const gap = [...voted].sort((a: any, b: any) => Math.abs(gpa(b.fan) - gpa(b.lab)) - Math.abs(gpa(a.fan) - gpa(a.lab)))[0];
        caption = `JURASSIC PARK GRADES 🦖 ${g.voters} of you graded the ${vs} game. Top grade: ${fanFav.full_name} (${fanFav.fan}).${gap && gap.fan !== gap.lab ? ` Biggest beef with the numbers: ${gap.full_name}. Fans say ${gap.fan}, the Lab says ${gap.lab}.` : ""}`;
      } else {
        const best = rows[0] ? [...rows].sort((a: any, b: any) => Number(b.lab_score) - Number(a.lab_score))[0] : null;
        caption = `JURASSIC PARK GRADES 🦖 The Lab's report card ${vs}.${best ? ` ${best.full_name} gets the ${best.lab}.` : ""} Think the numbers are wrong? Grade them yourself 👇`;
      }
      return { type, caption, data: { game: { ...g.game, opponent: teamName(g.game.opponent_abbr), date: longDate(g.game.game_date) }, rows, voters: g.voters } };
    }
    case "record": {
      const rows = await getRecordWatch(3);
      if (!rows.length) return null;
      const r = rows[0];
      const caption = `RECORD WATCH 👀 ${r.full_name} is ${fmt.int(r.gap)} ${catWord(r.category, Number(r.gap))} from passing ${r.next_name} for #${Number(r.rank_now) - 1} on the Raptors' all-time list.`;
      return { type, caption, data: { lead: r, rest: rows.slice(1) } };
    }
    case "raptordle": {
      const r = await dailyRecap(admin()); // puzzle tables are server-only
      if (!r) return null;
      let caption: string;
      if (r.launch || !r.y?.answer) caption = `Raptordle #${r.no} is live 🦖 Guess the mystery Raptor from his numbers. Eight tries, new one every day.`;
      else {
        const pct = r.y.played ? Math.round((100 * r.y.solved) / r.y.played) : 0;
        caption = `Raptordle #${r.no} is live 🦖 Yesterday's Raptor: ${r.y.answer}.`;
        if (r.y.played >= SHOW_COUNTS_FROM) caption += ` ${r.y.played} played, ${pct}% got him.`;
        if (r.y.shout.length) caption += ` ${r.y.fastest === 1 ? "First try" : `In ${r.y.fastest}`}: ${r.y.shout.join(" ")}`;
      }
      return { type, caption, data: r };
    }
    case "rdweek": {
      const b = await lastWeekBoard(admin());
      if (!b) return null;
      const top = b.rows.slice(0, 3).map((x) => `${x.rank}. ${x.tag ? `@${x.tag}` : x.name} (${x.points})`).join(" ");
      return { type, caption: `Raptordle leaders, last week 🦖 ${top}. New week, new board.`, data: b };
    }
    case "company": {
      const { data: lg } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home").order("game_date", { ascending: false }).limit(1).maybeSingle();
      if (!lg) return null;
      const today = new Date().toLocaleDateString("en-CA", { timeZone: tz });
      const ageDays = Math.round((Date.parse(today) - Date.parse(lg.game_date)) / 86400000);
      if (ageDays < 1 || ageDays > 2) return null; // the morning after (or the one after that)
      const c: any = await pickCompany(db, lg.game_id);
      if (!c) return null;
      const others = (c.club as any[]).filter((m) => m.name !== c.full_name);
      const self = (c.club as any[]).find((m) => m.name === c.full_name);
      // Tag the player (and teammates in the club), at most once a week each.
      const handles = await handlesFor(db, [c.full_name, ...others.map((m) => m.name)]);
      const { data: recent } = await db.from("x_posts").select("payload").eq("post_type", "company").gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString());
      const taggedLately = new Set(((recent as any[]) ?? []).flatMap((r) => r.payload?.tagged ?? []));
      const tagged: string[] = [];
      const who = (name: string) => { const h = handles.get(name); if (h && !taggedLately.has(name)) { tagged.push(name); return `@${h}`; } return name; };
      const when = ageDays === 1 ? "last night" : `on ${new Date(lg.game_date + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "long" })}`;
      const me = who(c.full_name);
      const line = shortLine(c.tmpl, c.stats);
      let caption: string;
      if (!c.prior_games) caption = `${me} ${when}: ${line}. First time in Raptors history. 🦖`;
      else if (self && !others.length) caption = `${me} ${when}: ${line}. Nobody else in Raptors history has done it. He's now done it ${self.times === 1 ? "twice" : `${self.times + 1} times`}. 🦖`;
      else if (others.length === 1) caption = `${me} ${when}: ${line}. Only two Raptors have ever done that: him and ${who(others[0].name)}. 🦖`;
      else caption = `${me} ${when}: ${line}. Only ${others.length + 1} Raptors have ever done that. 🦖`;
      return {
        type, caption,
        data: { ...c, game_id: lg.game_id, opp: teamName(lg.opponent_abbr), home: lg.is_home, game_date: lg.game_date, when, head: companyHeadline(c), label: COMPANY_LABEL[c.tmpl](c.stats), tagged },
      };
    }
    case "vibes": {
      const today = new Date().toLocaleDateString("en-CA", { timeZone: tz });
      const { data: rows } = await db.from("v_vibes").select("*").order("check_date", { ascending: false }).limit(2);
      const v: any = rows?.[0];
      if (!v || v.check_date !== today) return null;
      const prev: any = rows?.[1];
      const d = vibeDelta(v, prev);
      const delta = d?.delta ?? 0;
      const move = delta ? ` (${delta > 0 ? "▲" : "▼"} ${Math.abs(delta)} since ${d!.since === "this morning" ? "this morning" : d!.since.endsWith("morning") ? "yesterday morning" : "yesterday"})` : "";
      const caption = `Raptors Twitter Vibe Check: ${v.score}/100${move}\n\n${v.label} ${v.emoji}`;
      return { type, caption, data: { ...v, delta, prevScore: prev?.score ?? null } };
    }
    case "onthisday": {
      const o = await getOnThisDay();
      if (!o) return null;
      const verb = o.wl === "W" ? "beat" : "fell to";
      const caption = `On this day in ${String(o.game_date).slice(0, 4)}: the Raps ${verb} the ${teamName(o.opponent_abbr)} ${o.team_pts}–${o.opp_pts}${o.top_name ? `. ${o.top_name} led the way with ${o.top_pts}` : ""}. Here since the purple days. 🦖`;
      return { type, caption, data: { ...o, opponent: teamName(o.opponent_abbr), date: longDate(o.game_date), verb } };
    }
    case "report": {
      const t = await getTrendReport();
      if (!t.length) return null;
      const up = t.filter((r: any) => Number(r.ts_delta) > 0).slice(0, 3);
      const down = [...t].reverse().filter((r: any) => Number(r.ts_delta) < 0).slice(0, 3);
      const caption = `THE 401 REPORT 🚗 Express lane: ${up[0] ? `${up[0].full_name} ${fmt.signed(up[0].ts_delta)} TS% over his last 5` : "—"}. Collectors: ${down[0] ? `${down[0].full_name} ${fmt.signed(down[0].ts_delta)}` : "—"}.`;
      return { type, caption, data: { up, down, max: Math.max(1, ...t.map((r: any) => Math.abs(Number(r.ts_delta)))) } };
    }
    case "lineup": {
      const [best, worst] = await Promise.all([getLineups(3, 60, 3), getLineups(3, 60, 1, true)]);
      if (!best.length) return null;
      const b = best[0];
      const caption = `LINEUP LAB 🧪 ${b.name.replace(/ · /g, "–")}: ${fmt.signed(b.net_rtg)} per 100 in ${Math.round(b.minutes)} minutes together. Play them more.`;
      return { type, caption, data: { best, worst: worst[0] } };
    }
    case "legends": {
      const l = await getLegendComps(["Vince Carter", "Chris Bosh", "DeMar DeRozan", "Kyle Lowry", "Pascal Siakam"], "Scottie Barnes");
      if (!l.rows.length) return null;
      const me = l.rows.find((r: any) => r.full_name === "Scottie Barnes");
      const vc = l.rows.find((r: any) => r.full_name === "Vince Carter");
      const caption = `SAME AGE, SAME JERSEY 🦖 Scottie through ${l.games} games as a Raptor: ${fmt.n1(me?.ppg)}/${fmt.n1(me?.rpg)}/${fmt.n1(me?.apg)}. Vince at the same point: ${fmt.n1(vc?.ppg)}/${fmt.n1(vc?.rpg)}/${fmt.n1(vc?.apg)}. Where does he end up?`;
      return { type, caption, data: { games: l.games, rows: l.rows.map((r: any) => ({ ...r, short: short(r.full_name) })) } };
    }
    default:
      return null;
  }
}

export const shareUrl = (type: CardType) => `https://www.purpledinos.ca/c/${type}`;
export const intentUrl = (type: CardType, caption: string) =>
  `https://x.com/intent/post?text=${encodeURIComponent(caption + " via @PurpleDinosTO")}&url=${encodeURIComponent(tagShare(shareUrl(type), "x", `card-${type}`))}`;

const GPA: Record<string, number> = { "A+": 4.3, A: 4, "B+": 3.3, B: 3, "C+": 2.3, C: 2, D: 1, F: 0 };
const gpa = (g: string) => GPA[g] ?? 0;

// A fan consensus only shows once enough fans have graded that player; until then it stays hidden.
export const FAN_MIN = 5;
export const gateFan = (r: any) => (Number(r?.votes ?? 0) >= FAN_MIN ? r : { ...r, fan: null, fan_avg: null });

export async function getLatestGrades(gameId?: string) {
  let game: any;
  if (gameId) {
    ({ data: game } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts").eq("game_id", gameId).maybeSingle());
    // A game filed under a stand-in id (E…) later gets its official id; old links follow it.
    if (!game) {
      const { data: alias } = await db.from("game_id_alias").select("new_id").eq("old_id", gameId).maybeSingle();
      if (alias?.new_id) ({ data: game } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts").eq("game_id", alias.new_id).maybeSingle());
    }
  }
  else ({ data: game } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home, wl, team_pts, opp_pts").order("game_date", { ascending: false }).limit(1).maybeSingle());
  if (!game) return null;
  const [{ data: rows }, { data: meta }] = await Promise.all([
    gradesRpc(db, "game_grades", { p_game: game.game_id }),
    db.rpc("recent_grade_games", { p_limit: 30 }),
  ]);
  const m = ((meta as any[]) ?? []).find((x) => x.game_id === game.game_id);
  const graded = ((rows as any[]) ?? []).map(gateFan);
  return { game, rows: graded, voters: Number(m?.voters ?? 0), votes: Number(m?.votes ?? 0), fanReady: graded.some((r) => r.fan) };
}
