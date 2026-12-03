/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import Link from "next/link";
import { ClipRail } from "@/components/Highlight";
import ScheduleStrip from "@/components/ScheduleStrip";
import EmailSignup from "@/components/EmailSignup";
import Jumbotron, { type Screen } from "@/components/Jumbotron";
import HomeTabs from "@/components/HomeTabs";
import { getSchedule } from "@/lib/schedule";
import { latestGameClips } from "@/lib/clips";
import { Header, Footer } from "@/components/Chrome";
import { fmt, getCurrentSeason, getLastGame, getLineups, getRecordWatch, getTrendReport } from "@/lib/data";
import { getInjuries, getNextGame, getRecentFinal } from "@/lib/feeds";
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
import PostCard, { type FeedPost } from "@/components/PostCard";
import { getGamePage, gameHref, gameSlug, statLine } from "@/lib/game";

export const revalidate = 60;

const tz = "America/Toronto";
const etDay = (t: number | string) => new Date(t).toLocaleDateString("en-CA", { timeZone: tz });
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: tz, hour: "numeric", minute: "2-digit" }).replace(/\./g, "").toUpperCase();
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: tz, weekday: "short", month: "short", day: "numeric" });
const longDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
const shortDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
const hourET = (t: number) => Number(new Date(t).toLocaleString("en-CA", { timeZone: tz, hour: "numeric", hourCycle: "h23" }));
const ago = (iso: string) => {
  const h = Math.round((Date.now() - Date.parse(iso)) / 3600000);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

export default async function Home() {
  const [next, injuries, last, trend, watch, lineups, season, grades, schedule, pulse, rd, reel, social] = await Promise.all([
    getNextGame(), getInjuries(), getLastGame(), getTrendReport(), getRecordWatch(8), getLineups(3, 60, 4),
    getCurrentSeason(), getLatestGrades().catch(() => null), getSchedule().catch(() => []), getTeamPulse().catch(() => null),
    (async () => todayStats(admin()))().catch(() => null), latestGameClips(10).catch(() => ({ clips: [], game: null })),
    getSocial().catch(() => ({ pods: [], posts: [] })),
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
  // The morning after a game, last night's result leads. On a back-to-back, tonight takes over at noon.
  const gameToday = !!tip && nextDate === etDay(now);
  const afterGame = !!lastAt && now - lastAt < 36 * 3600000;
  const moment = tip && now >= tip - 5 * 60000 && now < tip + 3.5 * 3600000 ? "live"
    : afterGame && (!gameToday || hourET(now) < 12) ? "postgame"
    : gameToday ? "gameday" : "offday";

  // Last game: a short plain recap from our own numbers, and the link to its game page.
  const lastHref = last ? gameHref(last.game) : null;
  const recap = last && afterGame ? await getGamePage(gameSlug(last.game)).then((pg) => {
    if (!pg) return null;
    const bits: string[] = [];
    if (pg.scorer) bits.push(`${pg.scorer.full_name} led the Raptors with ${statLine(pg.scorer)}.`);
    if (pg.oppTop) bits.push(`${pg.oppTop.name} led the ${pg.oppName} with ${pg.oppTop.pts}.`);
    bits.push(`Toronto is ${pg.ctx.w}-${pg.ctx.l}.`);
    return bits.join(" ");
  }).catch(() => null) : null;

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
      top: top ? { player_id: Number(top.player_id), name: top.full_name, lab: top.lab, line: `${top.pts} PTS · ${top.reb} REB · ${top.ast} AST · ${Math.round(Number(top.minutes))} MIN` } : null, voters: grades.voters, open: true,
      recap: last?.game.game_id === grades.game.game_id ? recap : null, href: gameHref(grades.game) };
  }
  if (rd) S.raptordle = { kind: "raptordle", no: rd.no, played: rd.played, solved: rd.solved };
  if (v) S.vibe = { kind: "vibe", score: Number(v.score), label: v.label, emoji: v.emoji, summary: v.summary, delta: vd?.delta ?? null, since: vd ? `since ${vd.since}` : null };
  if (pulse?.tor) S.pulse = { kind: "pulse", record: `${pulse.tor.wins}–${pulse.tor.losses}`, seed: pulse.tor.seed ?? null, power: pulse.tor.powerRank ?? null, diff: Number(pulse.tor.diff), l10: `${pulse.tor.l10.w}–${pulse.tor.l10.l}`, margins: (pulse.series as any[]).slice(-10).map((g) => ({ m: g.margin, opp: g.opp })) };
  if (watch.length) S.record = { kind: "record", items: (watch as any[]).slice(0, 4).map((w) => ({ name: w.full_name, gap: Number(w.gap), category: w.category, next: w.next_name, rank: Number(w.rank_now) - 1, href: playerHref(w.full_name) })) };
  const ORDER: Record<string, Screen["kind"][]> = {
    // Whatever matters most right now goes first: the game in progress, last night's result,
    // tonight's game. On a day with none of those, Raptordle is the front door.
    live: ["live", "raptordle", "vibe", "pulse", "record"],
    gameday: ["next", "raptordle", "vibe", "grades", "pulse", "record"],
    postgame: ["grades", "raptordle", "next", "vibe", "pulse", "record"],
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
        {lastHref ? <Link className="btn btn-o sm" href={lastHref} style={{ alignSelf: "flex-start" }}>Full recap and box score →</Link> : null}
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

      {social.pods.length || social.posts.length ? (
        <section className="wrap sec" aria-labelledby="talk-h">
          <div className="sechead" style={{ marginBottom: 18 }}>
            <div><div className="k gold" style={{ marginBottom: 12 }}>{moment === "postgame" ? "After the game" : moment === "live" ? "During the game" : "Around the team"}</div><h2 id="talk-h" className="h2">What Raptors fans <span className="se" style={{ fontSize: "1.1em" }}>are saying</span></h2></div>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
              <Link href="/pods" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>All podcasts →</Link>
              <Link href="/feed" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>The full feed →</Link>
            </div>
          </div>
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(min(320px,100%), 1fr))", alignItems: "start" }}>
            {social.pods.length ? (
              <div style={{ display: "grid", gap: 12 }}>
                <span className="k muted" style={{ fontSize: 11 }}>Latest podcasts</span>
                {social.pods.map((e: any) => (
                  <a key={`${e.podcast_id}-${e.guid}`} href={e.link ?? "/pods"} target="_blank" rel="noopener" className="glass lift" style={{ display: "flex", gap: 14, padding: 14, borderRadius: 20, color: "var(--ink)", textDecoration: "none" }}>
                    {e.image ? <img src={e.image} alt="" width={64} height={64} loading="lazy" style={{ width: 64, height: 64, borderRadius: 12, objectFit: "cover", flex: "none" }} /> : null}
                    <span style={{ minWidth: 0 }}>
                      <span className="k gold" style={{ display: "block", fontSize: 10.5 }}>{e.show}{e.published_at ? ` · ${ago(e.published_at)}` : ""}</span>
                      <span style={{ display: "block", fontWeight: 700, fontSize: 15.5, lineHeight: 1.3, marginTop: 4 }}>{e.title}</span>
                    </span>
                  </a>
                ))}
              </div>
            ) : null}
            {social.posts.length ? (
              <div style={{ display: "grid", gap: 12 }}>
                <span className="k muted" style={{ fontSize: 11 }}>Recent posts from Raptors Twitter</span>
                {social.posts.map((p) => <PostCard key={p.id} p={p} compact />)}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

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
            { href: "/fan", k: "Fan Diagnosis", t: "What kind of fan are you?", d: "Tag @PurpleDinosTO and say \"diagnose me\". The Lab reads your Raptors posts and replies with your archetype.", c: "Get diagnosed →", bg: "linear-gradient(140deg, rgba(107,63,212,.34), rgba(16,13,24,.8))" },
            { href: "/play", k: "Lab vs You", t: "Beat the Lab's calls", d: "Three calls every game. Make yours, climb the season board.", c: "Make your picks →", bg: "linear-gradient(140deg, rgba(217,184,120,.2), rgba(16,13,24,.8))" },
            { href: "/ask", k: "Ask the Lab", t: "Any Raptors stat question", d: "Ask in plain English, get the answer from 30 seasons of data, with a card to share.", c: "Ask a question →", bg: "linear-gradient(140deg, rgba(185,164,240,.18), rgba(16,13,24,.8))" },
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

// Podcasts and posts we already collect for /pods and /feed. Read from our own database:
// no X embeds, no extra X API reads. Posts from people who applied to the Wire come first.
// Freshness first: last 24h only, score decays with age, and pre-game posts (injury reports,
// "tonight" lineups) drop once that game has tipped.
const PREGAME = /\b(questionable|doubtful|probable|game[- ]time decision|injury report|ruled out|will not play|won['’]t play|(?:is|are)(?: both| all)? out|injury management|available tonight|starting lineup|tonight)\b|^\s*OUT\b/im;
async function getSocial(): Promise<{ pods: any[]; posts: FeedPost[] }> {
  const now = Date.now();
  const [{ data: eps }, { data: feed }, { data: wire }, fin] = await Promise.all([
    db.from("v_pod_episodes").select("*").order("published_at", { ascending: false }).limit(3),
    db.from("v_feed").select("*").eq("raptors", true).gte("created_at", new Date(now - 36 * 3600000).toISOString()).order("created_at", { ascending: false }).limit(200),
    db.from("v_wire_members").select("handle, lane"),
    getRecentFinal(48).catch(() => null),
  ]);
  const lastTip = fin ? Date.parse(fin.tipISO) : 0;
  const optedIn = new Set(((wire as any[]) ?? []).filter((m) => m.lane === "community").map((m) => String(m.handle).toLowerCase()));
  const ageH = (p: FeedPost) => (now - Date.parse(p.created_at)) / 3600000;
  const live = (((feed as FeedPost[]) ?? []).filter((p) => !p.quoted_id))
    .filter((p) => !(lastTip && Date.parse(p.created_at) < lastTip && PREGAME.test(p.text)));
  const rank = (ps: FeedPost[]) => {
    const seen = new Set<string>();
    return ps
      .map((p) => ({ p, s: (Number(p.score) || 0.5) / (1 + ageH(p) / 6) }))
      .sort((a, b) => Number(optedIn.has(b.p.handle.toLowerCase())) - Number(optedIn.has(a.p.handle.toLowerCase())) || b.s - a.s)
      .map((x) => x.p)
      .filter((p) => (seen.has(p.handle) ? false : (seen.add(p.handle), true)));
  };
  let posts = rank(live.filter((p) => ageH(p) <= 24)).slice(0, 3);
  // A quiet day: top up from the last 36h rather than show an empty strip.
  if (posts.length < 3) posts = [...posts, ...rank(live.filter((p) => ageH(p) > 24)).filter((p) => !posts.some((q) => q.handle === p.handle))].slice(0, 3);
  return { pods: (eps as any[]) ?? [], posts };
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
