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
import { catWord, fmt, getCurrentSeason, getLastGame, getRecordWatch } from "@/lib/data";
import { getInjuries, getNextGame, getRecentFinal } from "@/lib/feeds";
import { teamName } from "@/lib/teams";
import { db } from "@/lib/supabase";
import { admin } from "@/lib/ingest";
import { playerHref } from "@/lib/slug";
import { getLatestGrades } from "@/lib/cards";
import { GradeBadge } from "@/components/GradeBoard";
import { getTeamPulse } from "@/lib/teamPulse";
import QuickPicks, { MyPickRecord } from "@/components/QuickPicks";
import GameStrip from "@/components/GameStrip";
import { getPickSlates, toSlate, type PickSlate } from "@/lib/picks";
import { todayStats } from "@/lib/raptordle";
import { vibeDelta } from "@/lib/vibeDelta";
import Tip from "@/components/Tip";
import { SHOW_COUNTS_FROM } from "@/lib/counts";
import PostCard, { type FeedPost } from "@/components/PostCard";
import { getGamePage, gameHref, gameSlug, statLine } from "@/lib/game";
import { heroPlan, leadHabit, MOMENT_LABEL } from "@/lib/heroPlan";
import { oneBig } from "@/lib/oneNumber";

export const revalidate = 60;

const tz = "America/Toronto";
const etDay = (t: number | string) => new Date(t).toLocaleDateString("en-CA", { timeZone: tz });
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: tz, hour: "numeric", minute: "2-digit" }).replace(/\./g, "").toUpperCase();
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: tz, weekday: "short", month: "short", day: "numeric" });
const longDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
const shortDate = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
const ago = (iso: string) => {
  const h = Math.round((Date.now() - Date.parse(iso)) / 3600000);
  return h < 1 ? "just now" : h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

export default async function Home() {
  const [next, injuries, last, watch, season, grades, schedule, pulse, rd, reel, social, slates] = await Promise.all([
    getNextGame(), getInjuries(), getLastGame(), getRecordWatch(8),
    getCurrentSeason(), getLatestGrades().catch(() => null), getSchedule().catch(() => []), getTeamPulse().catch(() => null),
    (async () => todayStats(admin()))().catch(() => null), latestGameClips(10).catch(() => ({ clips: [], game: null })),
    getSocial().catch(() => ({ pods: [], posts: [] })), getPickSlates(db).catch(() => ({ next: null, last: null })),
  ]);
  const nextDate = next ? etDay(next.tipISO) : null;
  const [{ data: preview }, { data: vibes }, { data: labRec }] = await Promise.all([
    nextDate ? db.from("v_previews").select("game_date, content").eq("game_date", nextDate).maybeSingle() : Promise.resolve({ data: null }),
    db.from("v_vibes").select("*").order("check_date", { ascending: false }).limit(2),
    db.from("v_lab_record").select("*").maybeSingle(),
  ]);
  const lab = labRec as any;
  const v = (vibes as any[])?.[0], vPrev = (vibes as any[])?.[1];
  const vd = vibeDelta(v, vPrev);

  // What moment is it? Rules live in lib/heroPlan (schedule + clock), shared with the 5-minute cron
  // that refreshes this page the minute the answer changes.
  const now = Date.now();
  const tip = next ? Date.parse(next.tipISO) : null;
  const plan = heroPlan(schedule, now, { lastDate: last?.game.game_date ?? null, nextTipISO: next?.tipISO ?? null });
  const { moment } = plan;
  const afterGame = plan.showRecap;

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
      one: (preview as any)?.content?.one_number ? { big: oneBig((preview as any).content.one_number) ?? "", label: (preview as any).content.one_number.label } : null,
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
  if (watch.length) S.record = { kind: "record", items: (watch as any[]).slice(0, 4).map((w) => ({ name: w.full_name, gap: Number(w.gap), category: catWord(w.category, Number(w.gap)), next: w.next_name, rank: Number(w.rank_now) - 1, href: playerHref(w.full_name) })) };
  // The lead: one habit, the thing to do right now. Picks on game day, grades after a final, Raptordle otherwise.
  const lead = leadHabit(plan, { picks: !!slates.next, grades: !!grades, raptordle: !!rd });
  const gradeNow = grades ? `${gameHref(grades.game)}#grade` : null;
  const lastIsGraded = !!(grades && slates.last?.graded && grades.game.game_date === slates.last.game_date);
  // The scoreboard follows the lead, without repeating it.
  const skip = lead === "grade" ? "grades" : lead === "play" ? "raptordle" : null;
  const screens = plan.order.filter((k) => k !== skip).map((k) => S[k]).filter(Boolean) as Screen[];
  const topGrades = grades ? [...grades.rows].filter((r: any) => r.lab !== "INC").sort((x: any, y: any) => Number(y.lab_score) - Number(x.lab_score)).slice(0, 4) : [];
  // The most recent graded slate (any age) for the "did the Lab get it" receipt beside the pick lead.
  const lastSlate: PickSlate | null = lead === "pick" ? await Promise.resolve(db.from("v_previews").select("game_date, opponent, is_home, tip, picks, graded").not("graded", "is", null).order("game_date", { ascending: false }).limit(1)).then(({ data }: any) => toSlate((data ?? [])[0])).catch(() => null) : null;
  const pickWhen = slates.next ? `${slates.next.is_home ? "vs" : "at"} ${slates.next.opponent} · picks lock ${timeLabel(slates.next.tip)} ET` : "";

  // LED ticker
  const ticker: string[] = [];
  if (last) ticker.push(`Last: ${last.game.wl} ${last.game.team_pts}-${last.game.opp_pts} ${last.game.is_home ? "vs" : "at"} ${last.game.opponent_abbr}`);
  if (next) ticker.push(`Next: ${next.isHome ? "vs" : "at"} ${next.opponent} · ${dayLabel(next.tipISO)} ${timeLabel(next.tipISO)}`);
  if (pulse?.tor) ticker.push(`Power rank #${pulse.tor.powerRank} · ${pulse.tor.wins}-${pulse.tor.losses}`);
  if (v) ticker.push(`Vibe check ${v.score}/100 · ${v.label}`);
  if (rd && rd.played >= SHOW_COUNTS_FROM) ticker.push(`Raptordle #${rd.no} · ${Math.round((100 * rd.solved) / rd.played)}% solved`);
  for (const w of (watch as any[]).slice(0, 4)) ticker.push(`Record watch: ${w.full_name} ${fmt.int(w.gap)} ${catWord(w.category, Number(w.gap))} from #${Number(w.rank_now) - 1}`);

  const reelFresh = reel.game && Date.now() - Date.parse(`${reel.game.game_date}T23:00:00-05:00`) < 4 * 86400000;
  const star = last?.top?.[0];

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
        <article className="glass" style={{ alignSelf: "start", display: "flex", flexDirection: "column", gap: 12, padding: 28, minWidth: 0, background: "linear-gradient(150deg, rgba(74,42,168,.45), rgba(16,13,24,.8))" }}>
          <span className="k gold">Jurassic Park Grades</span>
          <h3 style={{ margin: 0, fontWeight: 800, fontSize: 32, lineHeight: 1, letterSpacing: "-.03em" }}>Grade the squad. <span className="se">Argue with the numbers.</span></h3>
          {[...grades.rows].filter((r: any) => r.lab !== "INC").sort((x: any, y: any) => Number(y.lab_score) - Number(x.lab_score)).slice(0, 4).map((r: any) => (
            <div key={r.player_id} className="row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 4px" }}>
              <Link className="ul" href={playerHref(r.full_name)} style={{ flex: 1, color: "var(--ink)", fontWeight: 600 }}>{r.full_name}</Link>
              <GradeBadge g={r.lab} kind="lab" size={38} />
              {r.fan ? <GradeBadge g={r.fan} kind="fan" size={38} /> : null}
            </div>
          ))}
          <Link className="btn btn-g sm" href={`${gameHref(grades.game)}#grade`} style={{ alignSelf: "flex-start", marginTop: 8 }}>{grades.voters >= SHOW_COUNTS_FROM ? `Join ${grades.voters} fans grading →` : "Grade every Raptor →"}</Link>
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
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><Link className="btn btn-g sm" href={`/preview/${(preview as any).game_date}`}>Read the preview →</Link><Link className="btn btn-o sm" href="#picks">Make your three calls</Link></div>
    </article>
  ) });

  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="home" />

      {lead === "pick" && slates.next ? (
        <section id="picks" className="wrap lead" aria-labelledby="lead-h" style={{ scrollMarginTop: 90 }}>
          <div className="k gold lead-k">Game day · {pickWhen}</div>
          <h1 id="lead-h" className="lead-h">Make your three calls. <span className="se">Beat the Lab.</span></h1>
          <p className="soft lead-p">{lab?.total ? `The Lab is ${lab.hits}–${lab.total - lab.hits} on its calls this season. ` : ""}Pick your side on all three, and after the final we&apos;ll see who knows this team better.</p>
          <div className="lead-pick">
            <div style={{ minWidth: 0 }}><QuickPicks next={slates.next} last={null} where="home_lead" /></div>
            <aside className="lead-side" aria-label="Lab vs You so far">
              <div className="play-score">
                <div>
                  <span className="k" style={{ fontSize: 10.5, color: "#B9A4F0" }}>The Lab this season</span>
                  <span className="mono play-big">{lab?.total ? `${lab.hits}–${lab.total - lab.hits}` : "0–0"}</span>
                  <span className="muted" style={{ fontSize: 13 }}>{lab?.total ? `${Math.round((100 * lab.hits) / lab.total)}% of its calls right` : "Its first calls get graded tonight"}</span>
                </div>
                <div><span className="k gold" style={{ fontSize: 10.5 }}>You</span><MyPickRecord /></div>
              </div>
              {lastSlate ? (
                <div className="glass" style={{ padding: "14px 18px", borderRadius: 20, display: "grid", gap: 6 }}>
                  <span className="k muted" style={{ fontSize: 10.5 }}>Last game · {lastSlate.is_home ? "vs" : "at"} {lastSlate.opponent}</span>
                  <span style={{ fontWeight: 700 }}>The Lab went {lastSlate.graded!.hits} for {lastSlate.graded!.total}.</span>
                  {lastSlate.picks.map((p) => { const r = lastSlate.graded!.results.find((x) => x.id === p.id); return (
                    <span key={p.id} className="soft" style={{ fontSize: 13.5 }}>{r?.hit == null ? "·" : r.hit ? "✓" : "✗"} {p.label}{p.line != null ? ` ${p.line}` : ""}: {p.lab}{r?.actual != null ? <span className="muted"> (actual {r.actual})</span> : null}</span>
                  ); })}
                </div>
              ) : null}
              <Link className="ul" href="/play" style={{ fontWeight: 600, fontSize: 14.5 }}>Every call the Lab got right, and wrong →</Link>
            </aside>
          </div>
        </section>
      ) : lead === "grade" && grades ? (
        <section className="wrap lead" aria-labelledby="lead-h">
          <div className="k gold lead-k">Final · {grades.game.wl} {grades.game.team_pts}–{grades.game.opp_pts} {grades.game.is_home ? "vs" : "at"} {teamName(grades.game.opponent_abbr)} · {shortDate(grades.game.game_date)}</div>
          <h1 id="lead-h" className="lead-h">Grade the squad. <span className="se">Argue with the Lab.</span></h1>
          {last?.game.game_id === grades.game.game_id && recap ? <p className="soft lead-p">{recap}</p> : null}
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(min(340px,100%), 1fr))", alignItems: "start" }}>
            <article className="glass" style={{ display: "grid", gap: 10, padding: "20px 22px", borderRadius: 22 }}>
              <span className="k gold" style={{ fontSize: 11 }}>The Lab&apos;s top grades. Agree?</span>
              {topGrades.map((r: any) => (
                <div key={r.player_id} className="row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "4px 2px" }}>
                  <Link className="ul" href={playerHref(r.full_name)} style={{ flex: 1, color: "var(--ink)", fontWeight: 600 }}>{r.full_name}</Link>
                  <GradeBadge g={r.lab} kind="lab" size={38} />
                </div>
              ))}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
                <Link className="btn btn-g" href={gradeNow ?? "/grades"}>{grades.voters >= SHOW_COUNTS_FROM ? `Join ${grades.voters} fans grading →` : "Grade every Raptor →"}</Link>
                <Link className="btn btn-o sm" href={gameHref(grades.game)}>Recap and box score</Link>
              </div>
            </article>
            {lastIsGraded ? <QuickPicks next={null} last={slates.last} where="home_lead" /> : null}
          </div>
        </section>
      ) : lead === "play" && rd ? (
        <section className="wrap lead" aria-labelledby="lead-h">
          <div className="k gold lead-k">{MOMENT_LABEL[moment]} · Raptordle #{rd.no}</div>
          <h1 id="lead-h" className="lead-h">Guess today&apos;s mystery Raptor. <span className="se">Eight guesses.</span></h1>
          <p className="soft lead-p">{rd.played >= SHOW_COUNTS_FROM ? `${rd.played} fans have played today and ${Math.round((100 * rd.solved) / rd.played)}% got him. Your turn.` : "His numbers as a Raptor are the only clues. Get him today and start a streak."}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link className="btn btn-g" href="/raptordle">Play Raptordle #{rd.no} →</Link>
            {slates.next ? <Link className="btn btn-o" href="#picks">Make your picks {slates.next.is_home ? "vs" : "at"} {slates.next.opponent} →</Link> : null}
          </div>
        </section>
      ) : null}

      {lead && lead !== "live" ? (
        <GameStrip
          next={next ? { label: `${next.isHome ? "vs" : "at"} ${next.opponent}`, when: `${nextDate === etDay(now) ? "Tonight" : dayLabel(next.tipISO)} · ${timeLabel(next.tipISO)} ET`, tv: next.tv, tipISO: next.tipISO, href: preview ? `/preview/${(preview as any).game_date}` : "/schedule" } : null}
          last={last && lastHref ? { wl: last.game.wl, score: `${last.game.team_pts}–${last.game.opp_pts}`, vs: `${last.game.is_home ? "vs" : "at"} ${last.game.opponent_abbr}`, href: lastHref } : null}
          record={pulse?.tor ? `${pulse.tor.wins}–${pulse.tor.losses}` : season ? `${season.wins}–${season.losses}` : null}
          l10={pulse?.tor ? `${pulse.tor.l10.w}–${pulse.tor.l10.l}` : null}
        />
      ) : <Jumbotron screens={screens} ticker={ticker} mood={{ score: v ? Number(v.score) : null, surge: Math.abs(vd?.delta ?? 0) >= 10 }} moment={moment} record={season ? `${season.season_id} · ${season.wins}–${season.losses}` : null} second={!!lead && lead !== "live"} />}

      {lead !== "pick" && (slates.next || (lead !== "grade" && slates.last?.graded)) ? (
        <section id="picks" className="wrap" aria-labelledby="picks-h" style={{ paddingTop: 28, scrollMarginTop: 90 }}>
          <div className="k gold" style={{ marginBottom: 10 }}>Lab vs You</div>
          <h2 id="picks-h" className="h2" style={{ fontSize: "clamp(28px,3.6vw,42px)", marginBottom: 16 }}>Beat the Lab&apos;s <span className="se" style={{ fontSize: "1.08em" }}>calls</span></h2>
          <QuickPicks next={slates.next} last={lead === "grade" ? null : slates.last} gradeHref={lastIsGraded ? gradeNow : null} />
        </section>
      ) : null}

      <ScheduleStrip games={schedule} />

      {social.pods.length || social.posts.length ? (
        <section className="wrap sec" aria-labelledby="talk-h">
          <div className="sechead" style={{ marginBottom: 18 }}>
            <div><div className="k gold" style={{ marginBottom: 12 }}>{moment === "postgame" ? "After the game" : moment === "live" ? "During the game" : "Around the team"}</div><h2 id="talk-h" className="h2">What Raptors fans <span className="se" style={{ fontSize: "1.1em" }}>are saying</span></h2></div>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
              <Link href="/pods" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>All podcasts →</Link>
              <Link href="/feed" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>The full feed →</Link>
            </div>
          </div>
          <div style={{ display: "grid", gap: 18 }}>
            {social.posts.length ? (
              <div style={{ display: "grid", gap: 10 }}>
                <span className="k muted" style={{ fontSize: 11 }}>Recent posts from Raptors Twitter</span>
                <div className="talk-grid">{social.posts.map((p) => <PostCard key={p.id} p={p} compact />)}</div>
              </div>
            ) : null}
            {social.pods.length ? (
              <div style={{ display: "grid", gap: 10 }}>
                <span className="k muted" style={{ fontSize: 11 }}>Latest podcasts</span>
                <div className="talk-grid">
                  {social.pods.map((e: any) => (
                    <a key={`${e.podcast_id}-${e.guid}`} href={e.link ?? "/pods"} target="_blank" rel="noopener" className="glass lift" style={{ display: "flex", gap: 14, padding: 14, borderRadius: 20, color: "var(--ink)", textDecoration: "none" }}>
                      {e.image ? <img src={e.image} alt="" width={56} height={56} loading="lazy" style={{ width: 56, height: 56, borderRadius: 12, objectFit: "cover", flex: "none" }} /> : null}
                      <span style={{ minWidth: 0 }}>
                        <span className="k gold" style={{ display: "block", fontSize: 10.5 }}>{e.show}{e.published_at ? ` · ${ago(e.published_at)}` : ""}</span>
                        <span style={{ display: "block", fontWeight: 700, fontSize: 15, lineHeight: 1.3, marginTop: 4 }}>{e.title}</span>
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {tabs.length ? (
        <section className="wrap sec" aria-labelledby="hub-h">
          <div className="sechead" style={{ marginBottom: 18 }}>
            <div><div className="k gold" style={{ marginBottom: 12 }}>Catch up</div><h2 id="hub-h" className="h2">The last game, <span className="se" style={{ fontSize: "1.1em" }}>in full</span></h2></div>
            <Link href="/grades" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>Every game&apos;s grades →</Link>
          </div>
          <HomeTabs label="Game hub" tabs={tabs} />
        </section>
      ) : null}

      {/* More from the Lab: one line, the numbers live in the Stats Lab */}
      <section className="wrap" aria-label="More from the Lab" style={{ paddingTop: 40 }}>
        <p className="soft" style={{ margin: 0, fontSize: 16, display: "flex", gap: "8px 20px", flexWrap: "wrap" }}>
          <span className="k gold" style={{ fontSize: 11, alignSelf: "center" }}>More from the Lab</span>
          <Link className="ul" href="/stats-lab">Five things to say about the Raptors today</Link>
          <Link className="ul" href="/players">Look up any Raptor since 1995</Link>
          <Link className="ul" href="/schedule">Put every game in your calendar</Link>
        </p>
      </section>

      {/* Raptordle + email: one slim band */}
      <section className="wrap" aria-labelledby="mail-h" style={{ paddingTop: 40, paddingBottom: 8 }}>
        <div className="band">
          <div style={{ display: "grid", gap: 10 }}>
            <span className="k gold" style={{ fontSize: 11 }}>Raptordle{rd ? ` #${rd.no}` : ""}</span>
            <h2 id="mail-h" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(22px,2.4vw,30px)", lineHeight: 1.1, letterSpacing: "-.025em" }}>A new mystery Raptor every midnight. <span className="se">Eight guesses.</span></h2>
            <div><Link href="/raptordle" className="btn btn-g sm">Play today&apos;s Raptordle</Link></div>
          </div>
          <div style={{ minWidth: 0 }}><EmailSignup source="home" compact pitch="Grade every game from your inbox. The link lands the morning after." /></div>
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
