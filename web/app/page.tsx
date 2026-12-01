/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { ClipRail } from "@/components/Highlight";
import ScheduleStrip from "@/components/ScheduleStrip";
import EmailSignup from "@/components/EmailSignup";
import Jumbotron, { type Screen } from "@/components/Jumbotron";
import HomeTabs from "@/components/HomeTabs";
import { getSchedule } from "@/lib/schedule";
import { latestGameClips } from "@/lib/clips";
import { Header, Footer } from "@/components/Chrome";
import { fmt, getCurrentSeason, getLastGame, getLineups, getOnThisDay, getRecordBook, getRecordWatch, getTrendReport } from "@/lib/data";
import { getInjuries, getNextGame } from "@/lib/feeds";
import { teamName } from "@/lib/teams";
import { db } from "@/lib/supabase";
import { admin } from "@/lib/ingest";
import { playerHref } from "@/lib/slug";
import { getLatestGrades } from "@/lib/cards";
import { GradeBadge } from "@/components/GradeBoard";
import { getTeamPulse, ordinal } from "@/lib/teamPulse";
import { todayStats } from "@/lib/raptordle";
import { vibeDelta } from "@/lib/vibeDelta";
import Tip from "@/components/Tip";
import { SHOW_COUNTS_FROM } from "@/lib/counts";

export const revalidate = 120;

const tz = "America/Toronto";
const etDay = (t: number | string) => new Date(t).toLocaleDateString("en-CA", { timeZone: tz });
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: tz, hour: "numeric", minute: "2-digit" }).replace(/\./g, "").toUpperCase();
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: tz, weekday: "short", month: "short", day: "numeric" });
const longDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
const shortDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
const short = (name: string) => name.split(" ").slice(1).join(" ") || name;

export default async function Home() {
  const [next, injuries, last, trend, watch, lineups, otd, book, season, grades, schedule, pulse, rd, reel] = await Promise.all([
    getNextGame(), getInjuries(), getLastGame(), getTrendReport(), getRecordWatch(8), getLineups(3, 60, 4), getOnThisDay(), getRecordBook(1),
    getCurrentSeason(), getLatestGrades().catch(() => null), getSchedule().catch(() => []), getTeamPulse().catch(() => null),
    (async () => todayStats(admin()))().catch(() => null), latestGameClips(10).catch(() => ({ clips: [], game: null })),
  ]);
  const nextDate = next ? etDay(next.tipISO) : null;
  const [{ data: preview }, { data: vibes }] = await Promise.all([
    nextDate ? db.from("v_previews").select("game_date, content").eq("game_date", nextDate).maybeSingle() : Promise.resolve({ data: null }),
    db.from("v_vibes").select("*").order("check_date", { ascending: false }).limit(2),
  ]);
  const v = (vibes as any[])?.[0], vPrev = (vibes as any[])?.[1];
  const vd = vibeDelta(v, vPrev);

  // What moment is it? The first screen is whatever matters most right now.
  const now = Date.now();
  const tip = next ? Date.parse(next.tipISO) : null;
  const lastAt = last ? Date.parse(`${last.game.game_date}T22:00:00-05:00`) : null;
  const moment = tip && now >= tip - 5 * 60000 && now < tip + 3.5 * 3600000 ? "live"
    : tip && nextDate === etDay(now) ? "gameday"
    : lastAt && now - lastAt < 36 * 3600000 ? "postgame" : "offday";

  // Screens
  const S: Partial<Record<Screen["kind"], Screen>> = {};
  if (next && tip) {
    const calls = ((preview as any)?.content?.picks as any[] ?? []).map((p) => String(p.text ?? "")).filter(Boolean);
    S.next = { kind: "next", oppName: next.opponent, isHome: next.isHome, tipISO: next.tipISO, when: `${nextDate === etDay(now) ? "Tonight" : dayLabel(next.tipISO)} · ${timeLabel(next.tipISO)} ET`, venue: next.venue, tv: next.tv,
      one: (preview as any)?.content?.one_number ? { big: (preview as any).content.one_number.big, label: (preview as any).content.one_number.label } : null,
      calls, previewHref: preview ? `/preview/${(preview as any).game_date}` : null, injuries: injuries.filter((x) => /out|doubt|question/i.test(x.status)).map((x) => ({ name: x.name, status: x.status })) };
    if (moment === "live") S.live = { kind: "live", oppName: next.opponent, isHome: next.isHome };
  }
  if (grades) {
    const top = [...grades.rows].filter((r: any) => r.lab !== "INC").sort((a: any, b: any) => Number(b.lab_score) - Number(a.lab_score))[0];
    S.grades = { kind: "grades", gameId: grades.game.game_id, oppName: teamName(grades.game.opponent_abbr).split(" ").pop() ?? grades.game.opponent_abbr, isHome: grades.game.is_home, wl: grades.game.wl, tor: grades.game.team_pts, opp: grades.game.opp_pts, date: shortDate(grades.game.game_date),
      top: top ? { player_id: Number(top.player_id), name: top.full_name, lab: top.lab, line: `${top.pts} PTS · ${top.reb} REB · ${top.ast} AST · ${Math.round(Number(top.minutes))} MIN` } : null, voters: grades.voters, open: true };
  }
  if (rd) S.raptordle = { kind: "raptordle", no: rd.no, played: rd.played, solved: rd.solved };
  if (v) S.vibe = { kind: "vibe", score: Number(v.score), label: v.label, emoji: v.emoji, summary: v.summary, delta: vd?.delta ?? null, since: vd ? `since ${vd.since}` : null };
  if (pulse?.tor) S.pulse = { kind: "pulse", record: `${pulse.tor.wins}–${pulse.tor.losses}`, seed: pulse.tor.seed ?? null, power: pulse.tor.powerRank ?? null, diff: Number(pulse.tor.diff), l10: `${pulse.tor.l10.w}–${pulse.tor.l10.l}`, margins: (pulse.series as any[]).slice(-10).map((g) => ({ m: g.margin, opp: g.opp })) };
  if (watch.length) S.record = { kind: "record", items: (watch as any[]).slice(0, 4).map((w) => ({ name: w.full_name, gap: Number(w.gap), category: w.category, next: w.next_name, rank: Number(w.rank_now) - 1, href: playerHref(w.full_name) })) };
  const ORDER: Record<string, Screen["kind"][]> = {
    // Raptordle is the front door: first screen at every moment except a live game.
    live: ["live", "raptordle", "vibe", "pulse", "record"],
    gameday: ["raptordle", "next", "vibe", "grades", "pulse", "record"],
    postgame: ["raptordle", "grades", "vibe", "pulse", "next", "record"],
    offday: ["raptordle", "vibe", "next", "pulse", "grades", "record"],
  };
  const screens = ORDER[moment].map((k) => S[k]).filter(Boolean) as Screen[];

  // LED ticker
  const ticker: string[] = [];
  if (last) ticker.push(`Last: ${last.game.wl} ${last.game.team_pts}-${last.game.opp_pts} ${last.game.is_home ? "vs" : "at"} ${last.game.opponent_abbr}`);
  if (next) ticker.push(`Next: ${next.isHome ? "vs" : "at"} ${next.opponent} · ${dayLabel(next.tipISO)} ${timeLabel(next.tipISO)}`);
  if (pulse?.tor) ticker.push(`Power rank #${pulse.tor.powerRank} · ${pulse.tor.wins}-${pulse.tor.losses}`);
  if (v) ticker.push(`Vibe check ${v.score}/100 · ${v.label}`);
  if (rd && rd.played >= SHOW_COUNTS_FROM) ticker.push(`Raptordle #${rd.no} · ${Math.round((100 * rd.solved) / rd.played)}% solved`);
  for (const w of (watch as any[]).slice(0, 4)) ticker.push(`Record watch: ${w.full_name} ${fmt.int(w.gap)} ${w.category} from #${Number(w.rank_now) - 1}`);

  const reelFresh = reel.game && Date.now() - Date.parse(`${reel.game.game_date}T23:00:00-05:00`) < 4 * 86400000;
  const star = last?.top?.[0];
  const risers = trend.filter((t: any) => Number(t.ts_delta) > 0).slice(0, 3);
  const fallers = [...trend].reverse().filter((t: any) => Number(t.ts_delta) < 0).slice(0, 3);
  const maxDelta = Math.max(1, ...trend.map((t: any) => Math.abs(Number(t.ts_delta))));
  const bookRows = ["PTS", "AST", "REB", "STL", "FG3M"].map((c) => book.find((b) => b.category === c)).filter(Boolean) as any[];

  // Game hub tabs
  const tabs: { id: string; label: string; content: React.ReactNode }[] = [];
  if (last) tabs.push({ id: "last", label: `Last game · ${last.game.wl} ${last.game.team_pts}–${last.game.opp_pts}`, content: (
    <div className="grid-auto">
      <article className="glass" style={{ display: "flex", flexDirection: "column", gap: 16, padding: 28, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="k muted">{longDate(last.game.game_date)}</span>
          <span className="k" style={{ padding: "5px 12px", borderRadius: 999, background: last.game.wl === "W" ? "var(--gold)" : "var(--ink)", color: "var(--bg)", fontWeight: 700 }}>Final · {last.game.wl}</span>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
          <div><span className="gold" style={{ fontWeight: 700 }}>TOR</span><div className="mono" style={{ fontSize: 52, lineHeight: 1.1 }}>{last.game.team_pts}</div></div>
          <span className="se muted" style={{ fontSize: 26, paddingBottom: 12 }}>{last.game.is_home ? "vs" : "at"}</span>
          <div style={{ textAlign: "right" }}><span className="muted" style={{ fontWeight: 700 }}>{last.game.opponent_abbr}</span><div className="mono" style={{ fontSize: 52, lineHeight: 1.1 }}>{last.game.opp_pts}</div></div>
        </div>
        <div style={{ borderTop: "1px solid rgba(243,238,230,.12)" }}>
          <div className="k muted" style={{ display: "flex", justifyContent: "space-between", padding: "12px 8px 6px", fontSize: 11 }}><span>Top 3 by Game Score<Tip term="gmsc" /></span><span>GmSc</span></div>
          {last.top.map((p: any, i: number) => (
            <div key={p.full_name} className="row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 8px" }}>
              <span className="se" style={{ fontSize: 24, width: 22, color: i ? "var(--muted)" : undefined }}>{i + 1}</span>
              <span style={{ flex: 1 }}><Link className="ul" href={playerHref(p.full_name)} style={{ color: "var(--ink)", fontWeight: 600 }}>{p.full_name}</Link> <span className="muted" style={{ fontSize: 13 }}>{p.pts}/{p.reb}/{p.ast}</span></span>
              <span className="mono">{fmt.n1(p.game_score)}</span>
            </div>
          ))}
        </div>
        {star ? <div style={{ padding: "14px 16px", borderRadius: 16, background: "rgba(107,63,212,.16)", border: "1px solid rgba(154,114,245,.3)" }}><span className="k gold" style={{ display: "block", fontSize: 11, marginBottom: 4 }}>Stat of the night</span>{star.full_name} carried <span className="mono gold">{fmt.pct(star.usg_pct)}</span> of possessions and still hit <span className="mono gold">{fmt.pct(star.ts_pct)}</span> true shooting.</div> : null}
      </article>
      {grades ? (
        <article className="glass" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 28, minWidth: 0, background: "linear-gradient(150deg, rgba(74,42,168,.45), rgba(16,13,24,.8))" }}>
          <span className="k gold">Jurassic Park Grades</span>
          <h3 style={{ margin: 0, fontWeight: 800, fontSize: 32, lineHeight: 1, letterSpacing: "-.03em" }}>Grade the squad. <span className="se">Argue with the numbers.</span></h3>
          {[...grades.rows].filter((r: any) => r.lab !== "INC").sort((x: any, y: any) => Number(y.lab_score) - Number(x.lab_score)).slice(0, 4).map((r: any) => (
            <div key={r.player_id} className="row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 4px" }}>
              <Link className="ul" href={playerHref(r.full_name)} style={{ flex: 1, color: "var(--ink)", fontWeight: 600 }}>{r.full_name}</Link>
              <GradeBadge g={r.lab} kind="lab" size={38} />
              {r.fan ? <GradeBadge g={r.fan} kind="fan" size={38} /> : null}
            </div>
          ))}
          <Link className="btn btn-g sm" href={`/grades/${grades.game.game_id}`} style={{ alignSelf: "flex-start", marginTop: "auto" }}>{grades.voters >= SHOW_COUNTS_FROM ? `Join ${grades.voters} fans grading →` : "Grade every Raptor →"}</Link>
        </article>
      ) : null}
    </div>
  ) });
  if (reelFresh && reel.clips.length) tabs.push({ id: "plays", label: "Best plays", content: <ClipRail clips={reel.clips} ranked /> });
  if (preview && next) tabs.push({ id: "preview", label: `Preview · ${next.isHome ? "vs" : "at"} ${next.opponent}`, content: (
    <article className="glass" style={{ padding: 28, display: "grid", gap: 14 }}>
      <span className="k gold">{dayLabel(next.tipISO)} · {timeLabel(next.tipISO)} ET{next.tv ? ` · ${next.tv}` : ""}</span>
      <h3 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(26px,3vw,36px)", lineHeight: 1.05, letterSpacing: "-.03em", maxWidth: "24em" }}>{(preview as any).content?.headline ?? `Raptors ${next.isHome ? "vs" : "at"} ${next.opponent}`}</h3>
      {(preview as any).content?.dek ? <p className="soft" style={{ margin: 0, maxWidth: "40em" }}>{(preview as any).content.dek}</p> : null}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><Link className="btn btn-g sm" href={`/preview/${(preview as any).game_date}`}>Read the preview →</Link><Link className="btn btn-o sm" href="/play">Beat the Lab&apos;s calls</Link></div>
    </article>
  ) });

  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="home" />
      <Jumbotron screens={screens} ticker={ticker} mood={{ score: v ? Number(v.score) : null, surge: Math.abs(vd?.delta ?? 0) >= 10 }} moment={moment} record={season ? `${season.season_id} · ${season.wins}–${season.losses}` : null} />

      <ScheduleStrip games={schedule} />

      {/* Your daily three: the habit loop */}
      <section className="wrap" aria-label="Today" style={{ paddingTop: 28, paddingBottom: 8 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px,100%), 1fr))", gap: 14 }}>
          {rd ? (
            <Link href="/raptordle" className="glass lift" style={{ display: "flex", alignItems: "center", gap: 16, padding: "18px 22px", color: "var(--ink)", textDecoration: "none", borderRadius: 22 }}>
              <span className="mono" style={{ fontSize: 30, color: "#3E9B5C" }}>#{rd.no}</span>
              <span><span className="k gold" style={{ fontSize: 10.5 }}>Today&apos;s Raptordle</span><span style={{ display: "block", fontWeight: 700 }}>{rd.played >= SHOW_COUNTS_FROM ? `${rd.played} played · ${Math.round((100 * rd.solved) / rd.played)}% got him` : "Guess the mystery Raptor"}</span></span>
            </Link>
          ) : null}
          {v ? (
            <Link href="/feed" className="glass lift" style={{ display: "flex", alignItems: "center", gap: 16, padding: "18px 22px", color: "var(--ink)", textDecoration: "none", borderRadius: 22 }}>
              <span className="mono" style={{ fontSize: 30, color: "var(--gold)" }}>{v.score}</span>
              <span><span className="k gold" style={{ fontSize: 10.5 }}>The vibe today</span><span style={{ display: "block", fontWeight: 700 }}>{v.label} {v.emoji}</span></span>
            </Link>
          ) : null}
          {next ? (
            <Link href={preview ? `/preview/${(preview as any).game_date}` : "/schedule"} className="glass lift" style={{ display: "flex", alignItems: "center", gap: 16, padding: "18px 22px", color: "var(--ink)", textDecoration: "none", borderRadius: 22 }}>
              <span className="se" style={{ fontSize: 30, color: "var(--gold)" }}>{next.isHome ? "vs" : "@"}</span>
              <span><span className="k gold" style={{ fontSize: 10.5 }}>Next game</span><span style={{ display: "block", fontWeight: 700 }}>{next.opponent} · {nextDate === etDay(now) ? "tonight" : dayLabel(next.tipISO)} {timeLabel(next.tipISO)}</span></span>
            </Link>
          ) : null}
        </div>
      </section>

      {tabs.length ? (
        <section className="wrap sec" aria-labelledby="hub-h">
          <div className="sechead" style={{ marginBottom: 18 }}>
            <div><div className="k gold" style={{ marginBottom: 12 }}>The game hub</div><h2 id="hub-h" className="h2">Every game, <span className="se" style={{ fontSize: "1.1em" }}>decoded</span></h2></div>
            <Link href="/grades" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>All report cards →</Link>
          </div>
          <HomeTabs label="Game hub" tabs={tabs} />
        </section>
      ) : null}

      {/* Team Pulse snapshot */}
      <section className="wrap sec" aria-labelledby="pulse-h">
        <div className="sechead" style={{ marginBottom: 18 }}>
          <div><div className="k gold" style={{ marginBottom: 12 }}>The numbers desk</div><h2 id="pulse-h" className="h2">Where the team <span className="se" style={{ fontSize: "1.1em" }}>really is</span></h2></div>
          <Link href="/stats-lab" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>Open the Stats Lab →</Link>
        </div>
        <div className="swipe three">
          {pulse?.tor ? (
            <Link href="/stats-lab" className="glass lift" style={{ display: "flex", flexDirection: "column", gap: 14, padding: 26, color: "var(--ink)", textDecoration: "none" }}>
              <span className="k muted">Team Pulse</span>
              <div style={{ display: "flex", gap: 22, flexWrap: "wrap" }}>
                <div><div className="mono" style={{ fontSize: 44, lineHeight: 1, color: "var(--gold)" }}>#{pulse.tor.powerRank}</div><div className="muted" style={{ fontSize: 13 }}>power rank</div></div>
                <div><div className="mono" style={{ fontSize: 44, lineHeight: 1 }}>{pulse.tor.wins}–{pulse.tor.losses}</div><div className="muted" style={{ fontSize: 13 }}>{pulse.tor.seed ? `${ordinal(pulse.tor.seed)} in the East` : "record"}</div></div>
              </div>
              <p className="soft" style={{ margin: 0, fontSize: 15 }}>Point differential {Number(pulse.tor.diff) > 0 ? "+" : ""}{Number(pulse.tor.diff).toFixed(1)}, last 10 {pulse.tor.l10.w}–{pulse.tor.l10.l}. Power rankings, trends, splits and the road ahead.</p>
              <span style={{ marginTop: "auto", fontWeight: 600, color: "var(--gold)" }}>See the full pulse →</span>
            </Link>
          ) : null}
          {trend.length ? (
            <article className="glass" style={{ display: "flex", flexDirection: "column", gap: 14, padding: 26, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span className="k muted">Trend report</span><span className="k gold">Last 5 vs season</span></div>
              <h3 style={{ margin: 0, fontWeight: 800, fontSize: 30, lineHeight: 1, letterSpacing: "-.035em" }}>The <span className="se" style={{ fontSize: 36 }}>401</span> Report</h3>
              <TrendList title="Express lane" up rows={risers} max={maxDelta} />
              <TrendList title="Collectors" rows={fallers} max={maxDelta} />
            </article>
          ) : null}
          {lineups.length ? (
            <article className="glass" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 26, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span className="k muted">Best 3-man units</span><span className="k gold">Min. 60 min</span></div>
              <h3 style={{ margin: 0, fontWeight: 800, fontSize: 30, lineHeight: 1, letterSpacing: "-.035em" }}>Lineup <span className="se" style={{ fontSize: 36 }}>Lab</span></h3>
              {lineups.map((u: any) => (
                <div key={u.group_id} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 10, alignItems: "center", padding: "10px 4px", borderTop: "1px solid rgba(243,238,230,.08)" }}>
                  <span style={{ fontSize: 14.5 }}>{u.name}</span><span className="mono gold">{fmt.signed(u.net_rtg)}</span>
                </div>
              ))}
              <Link href="/stats-lab?tab=lineups#explorer" style={{ marginTop: "auto", fontWeight: 600 }}>Every lineup →</Link>
            </article>
          ) : null}
        </div>
      </section>

      {/* Play with the Lab */}
      <section className="wrap sec" aria-labelledby="play-h">
        <div className="sechead" style={{ marginBottom: 18 }}>
          <div><div className="k gold" style={{ marginBottom: 12 }}>Play with the Lab</div><h2 id="play-h" className="h2">Your turn, <span className="se" style={{ fontSize: "1.1em" }}>Toronto</span></h2></div>
        </div>
        <div className="swipe three">
          {[
            { href: "/raptordle", k: "Daily game", t: "Raptordle", d: "One mystery Raptor a day, guessed from his numbers. Streaks, weekly leaderboard, shout-outs.", c: "Play today's →", bg: "linear-gradient(140deg, rgba(62,155,92,.28), rgba(16,13,24,.8))" },
            { href: "/fan", k: "Fan Diagnosis", t: "What kind of fan are you?", d: "Tag @PurpleDinosTO and say \"diagnose me\". The Lab reads your Raptors posts and replies with your archetype.", c: "Get diagnosed →", bg: "linear-gradient(140deg, rgba(107,63,212,.34), rgba(16,13,24,.8))" },
            { href: "/play", k: "Lab vs You", t: "Beat the Lab's calls", d: "Three calls every game. Make yours, climb the season board.", c: "Make your picks →", bg: "linear-gradient(140deg, rgba(217,184,120,.2), rgba(16,13,24,.8))" },
            { href: "/ask", k: "Ask the Lab", t: "Any Raptors stat question", d: "Ask in plain English, get the answer from 30 seasons of data, with a card to share.", c: "Ask a question →", bg: "linear-gradient(140deg, rgba(185,164,240,.18), rgba(16,13,24,.8))" },
            { href: "/pack", k: "The 6ix Pack", t: "Free cards for your posts", d: "Six fresh Raptors graphics every day, in three sizes. Take them, post them.", c: "Grab today's →", bg: "linear-gradient(140deg, rgba(217,184,120,.14), rgba(16,13,24,.8))" },
            { href: "/stats-lab?tab=chart#explorer", k: "Chart Studio", t: "Make your own chart", d: "Any Raptor, any stat, any season since 1995. Turn it into an image in two taps.", c: "Make a chart →", bg: "linear-gradient(140deg, rgba(127,98,217,.22), rgba(16,13,24,.8))" },
          ].map((x) => (
            <Link key={x.href} href={x.href} className="glass lift" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 26, minHeight: 230, color: "var(--ink)", textDecoration: "none", background: x.bg }}>
              <span className="k gold">{x.k}</span>
              <h3 style={{ margin: 0, fontWeight: 800, fontSize: 26, lineHeight: 1.05, letterSpacing: "-.03em" }}>{x.t}</h3>
              <p className="soft" style={{ margin: 0, fontSize: 15 }}>{x.d}</p>
              <span style={{ marginTop: "auto", fontWeight: 700, color: "var(--gold)" }}>{x.c}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Archives */}
      <section id="archives" className="wrap sec" aria-labelledby="arch-h">
        <div className="sechead" style={{ marginBottom: 18 }}>
          <div><div className="k gold" style={{ marginBottom: 12 }}>Every season since 1995</div><h2 id="arch-h" className="h2">From the <span className="se" style={{ fontSize: "1.1em" }}>Archives</span></h2></div>
          <Link href="/stats-lab?tab=leaders#explorer" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>Full record book →</Link>
        </div>
        <div className="swipe">
          {otd ? (
            <article className="glass" style={{ position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 12, minHeight: 300, padding: 28, background: "linear-gradient(140deg, #3A1E8C, #1A1230 55%, #0E0C12)", minWidth: 0 }}>
              <div aria-hidden="true" className="se" style={{ position: "absolute", right: 14, top: -18, fontSize: 170, lineHeight: 1, color: "rgba(243,238,230,.1)" }}>&apos;{String(otd.game_date).slice(2, 4)}</div>
              <span className="k" style={{ position: "relative", alignSelf: "flex-start", padding: "6px 14px", borderRadius: 999, background: "var(--gold)", color: "var(--bg)", fontWeight: 700 }}>On this day</span>
              <span className="k soft" style={{ position: "relative", fontSize: 12.5 }}>{longDate(otd.game_date)}{otd.season_type === "Playoffs" ? " · Playoffs" : ""}</span>
              <h3 style={{ position: "relative", margin: 0, fontWeight: 700, fontSize: 26, lineHeight: 1.1, letterSpacing: "-.03em" }}>Raptors {otd.wl === "W" ? "beat" : "fell to"} the {teamName(otd.opponent_abbr)} {otd.team_pts}–{otd.opp_pts}</h3>
              {otd.top_name ? <p className="soft" style={{ position: "relative", margin: 0 }}>{otd.top_name} led the way with {otd.top_pts}.</p> : null}
            </article>
          ) : null}
          {bookRows.map((b) => (
            <Link key={b.category} href={playerHref(b.name)} className="glass lift" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10, minHeight: 300, padding: 28, color: "var(--ink)", textDecoration: "none" }}>
              <span className="k gold">Franchise leader · {b.label}</span>
              <div><div className="mono" style={{ fontSize: 64, lineHeight: 1, color: "var(--gold)" }}>{fmt.int(b.value)}</div><div style={{ fontWeight: 800, fontSize: 24, marginTop: 8 }}>{b.name}</div></div>
              <span className="soft" style={{ fontSize: 14 }}>{short(b.name)}&apos;s Raptors résumé →</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Email */}
      <section className="wrap sec" aria-labelledby="mail-h">
        <div style={{ position: "relative", overflow: "hidden", display: "grid", gap: 18, padding: "clamp(28px,5vw,64px)", borderRadius: 36, background: "linear-gradient(125deg, #4A2AA8, #24154F 50%, #100D18)", border: "1px solid rgba(217,184,120,.3)" }}>
          <div aria-hidden="true" className="drift2" style={{ position: "absolute", right: -120, top: -200, width: 520, height: 520, borderRadius: "50%", background: "radial-gradient(circle, rgba(217,184,120,.26), rgba(217,184,120,0) 65%)" }} />
          <span className="k gold" style={{ position: "relative" }}>Raptordle</span>
          <h2 id="mail-h" style={{ position: "relative", margin: 0, fontWeight: 800, fontSize: "clamp(34px,5vw,64px)", lineHeight: 0.95, letterSpacing: "-.045em", maxWidth: "14em" }}>A new mystery Raptor every midnight. <span className="se">Eight guesses. Keep the streak going.</span></h2>
          <div style={{ position: "relative" }}><Link href="/raptordle" className="btn btn-g">Play today&apos;s Raptordle</Link></div>
          <div style={{ position: "relative", maxWidth: 560 }}><EmailSignup source="home" compact pitch="Or by email: the grades link after every game, and the week every Monday" /></div>
        </div>
      </section>

      <Footer email={false} />
    </div>
  );
}

function TrendList({ title, rows, max, up = false }: { title: string; rows: any[]; max: number; up?: boolean }) {
  if (!rows.length) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingTop: up ? 0 : 12, borderTop: up ? "none" : "1px solid rgba(243,238,230,.12)" }}>
      <span className="k" style={{ display: "flex", alignItems: "center", gap: 8, color: up ? "var(--gold)" : "#B9A4F0", fontWeight: 700, fontSize: 11 }}>
        <svg aria-hidden="true" viewBox="0 0 16 16" style={{ width: 13, height: 13 }}><path d={up ? "M8 14V2M3 7l5-5 5 5" : "M8 2v12M3 9l5 5 5-5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {title}
      </span>
      {rows.map((r) => (
        <div key={r.full_name} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,.7fr) auto", gap: 10, alignItems: "center", padding: "6px 4px" }}>
          <Link className="ul" href={playerHref(r.full_name)} style={{ color: "var(--ink)", fontWeight: 600, fontSize: 14.5 }}>{r.full_name}</Link>
          <span className="track"><span className="bar" style={{ width: `${Math.max(8, (Math.abs(Number(r.ts_delta)) / max) * 100)}%`, background: up ? undefined : "var(--purple)" }} /></span>
          <span className="mono" style={{ color: up ? "var(--gold)" : "#B9A4F0", fontSize: 14 }}>{fmt.signed(r.ts_delta)}</span>
        </div>
      ))}
    </div>
  );
}
