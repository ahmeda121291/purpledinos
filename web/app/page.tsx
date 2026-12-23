/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import Link from "next/link";
import ScheduleStrip from "@/components/ScheduleStrip";
import EmailSignup from "@/components/EmailSignup";
import Jumbotron, { type Screen } from "@/components/Jumbotron";
import { getSchedule } from "@/lib/schedule";
import { Header, Footer } from "@/components/Chrome";
import { catWord, fmt, getCurrentSeason, getLastGame, getRecordWatch } from "@/lib/data";
import { getHeadlines, getInjuries, getNextGame, getRecentFinal, type Headline } from "@/lib/feeds";
import { teamName } from "@/lib/teams";
import { db } from "@/lib/supabase";
import { admin } from "@/lib/ingest";
import { playerHref } from "@/lib/slug";
import { getLatestGrades } from "@/lib/cards";
import { GradeBadge } from "@/components/GradeBoard";
import { getTeamPulse } from "@/lib/teamPulse";
import GameStrip from "@/components/GameStrip";
import { todayStats } from "@/lib/raptordle";
import { vibeDelta } from "@/lib/vibeDelta";
import { SHOW_COUNTS_FROM } from "@/lib/counts";
import FillGrid from "@/components/FillGrid";
import PostCard, { type FeedPost } from "@/components/PostCard";
import { getGamePage, gameHref, gameSlug, statLine } from "@/lib/game";
import { heroPlan, MOMENT_LABEL } from "@/lib/heroPlan";
import { findNews, otherNotes, playerImpact, postUrl, firstSentence, mentions, subject, shortHeadline, sameNews, KIND_LABEL, BEAT, SOLO, type NewsPost, type NewsStory } from "@/lib/news";
import { HomeTrack, Face, Chip, NewsShare, PlayToday } from "@/components/HomeBits";
import { setting } from "@/lib/feed";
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

// "4:08 PM" today, "Thu 4:08 PM" before that.
const clock = (iso: string) => {
  const t = new Date(iso).toLocaleTimeString("en-CA", { timeZone: tz, hour: "numeric", minute: "2-digit" }).replace(/\./g, "").toUpperCase();
  return etDay(iso) === etDay(Date.now()) ? t : `${new Date(iso).toLocaleDateString("en-CA", { timeZone: tz, weekday: "short" })} ${t}`;
};
// Daily numbers for '19 Champs and Higher or Lower (both launched Dec 17, 2026). Kept here so the
// home page doesn't load either game's player pool.
const GAMES_LAUNCH = "2026-12-17";
const dayNo = (day: string) => Math.max(1, Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${GAMES_LAUNCH}T12:00:00Z`)) / 864e5) + 1);

export default async function Home() {
  const [next, injuries, last, watch, season, grades, schedule, pulse, rd, social, wire] = await Promise.all([
    getNextGame(), getInjuries(), getLastGame(), getRecordWatch(8),
    getCurrentSeason(), getLatestGrades().catch(() => null), getSchedule().catch(() => []), getTeamPulse().catch(() => null),
    (async () => todayStats(admin()))().catch(() => null),
    getSocial().catch(() => ({ pods: [], posts: [], news: [] })), getNewsWire().catch(() => ({ on: false, posts: [] as NewsPost[], roster: [] as string[], ids: {} as Record<string, number> })),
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
  const screens = plan.order.map((k) => S[k]).filter(Boolean) as Screen[];

  // The lead: the Raptors' story of the moment. A live game, else breaking news (reporters' own words,
  // see lib/news), else tonight's game, else last night's result, else what fans are talking about.
  const story = wire.on && moment !== "live" ? findNews(wire.posts, wire.roster, now, 24, moment === "gameday") : null;
  const [meaning, coverage] = story ? await Promise.all([playerImpact(db, story.player).catch(() => null), getCoverage(story, wire.roster).catch(() => ({ pods: [], articles: [], posts: [] }))]) : [null, null];
  const storyFace = story && wire.ids[story.player] ? headshot(wire.ids[story.player]) : null;
  const notes = wire.on ? otherNotes(wire.posts, wire.roster, story, now).slice(0, 3) : [];
  const lead: "live" | "news" | "tonight" | "result" | "talk" | "play" | null =
    moment === "live" ? "live"
    : story ? "news"
    : moment === "gameday" && next ? "tonight"
    : moment === "postgame" && last ? "result"
    : social.posts.length ? "talk"
    : rd ? "play" : null;
  const isTonight = !!(next && nextDate === etDay(now));
  const pv = (preview as any)?.content ?? null;
  const previewHref = preview ? `/preview/${(preview as any).game_date}` : "/schedule";
  const outTonight = injuries.filter((x) => /out|doubt/i.test(x.status)).map((x) => x.name.split(" ").slice(-1)[0]);
  const nextLabel = next ? `${next.isHome ? "vs" : "at"} ${next.opponent}` : "";
  const nextLogo = next ? schedule.find((g) => g.tipISO === next.tipISO)?.logo ?? null : null;
  const nextTime = next ? `${timeLabel(next.tipISO)} ET${next.tv ? ` · ${next.tv}` : ""}` : "";
  const topGrade = grades ? [...grades.rows].filter((r: any) => r.lab !== "INC").sort((x: any, y: any) => Number(y.lab_score) - Number(x.lab_score))[0] : null;
  const gradeNow = grades ? `${gameHref(grades.game)}#grade` : "/grades";
  const lastFresh = !!(last && plan.hoursSinceFinal != null && plan.hoursSinceFinal < 48);
  const oppShort = last ? teamName(last.game.opponent_abbr).split(" ").pop() : "";
  const resultLine = last ? (last.game.wl === "W" ? `Beat the ${oppShort} ${last.game.team_pts}–${last.game.opp_pts}` : `Lost ${last.game.opp_pts}–${last.game.team_pts} to the ${oppShort}`) : "";
  const gamesNo = dayNo(etDay(now));
  // "Breaking" only while it is new; after six hours it's the latest news, not breaking.
  const storyTag = story && now - Date.parse(story.firstAt) < 6 * 3600000 ? "Breaking" : "Latest";
  const storyLast = story ? story.player.split(" ").slice(-1)[0] : "";
  const alsoOut = story && isTonight ? outTonight.filter((n) => n !== storyLast) : [];

  // Today in the Raptors: the 30-second catch-up, in a fixed order so regulars know where to look.
  // Split in two: what happened since yesterday, and what's coming up. Nothing already shown above.
  type RItem = { when: string; text: string; who?: string; href: string; out?: boolean; what: string };
  const past: RItem[] = [], ahead: RItem[] = [];
  const shown = new Set((coverage?.posts ?? []).map((p) => p.id));
  for (const n of notes.filter((n) => !shown.has(n.post.id))) past.push({ when: clock(n.post.created_at), text: firstSentence(n.post.text), who: n.post.name, href: postUrl(n.post), out: true, what: "note" });
  const tonightUp = lead === "tonight"; // tonight already sits at the top
  if (next && !tonightUp) ahead.push({ when: isTonight ? timeLabel(next.tipISO) : dayLabel(next.tipISO).split(",")[0], text: `${isTonight ? "Tonight" : "Next"}: ${nextLabel}.${pv?.headline ? ` Preview: "${pv.headline}"` : ""}`, href: previewHref, what: "next" });
  if (isTonight && outTonight.length && !tonightUp && !alsoOut.length) ahead.push({ when: "Tonight", text: `Out: ${outTonight.join(", ")}.`, href: previewHref, what: "out" });
  if (last && lastFresh && lead !== "result") past.unshift({ when: shortDate(last.game.game_date).split(",")[0], text: `${resultLine}.${topGrade ? ` The Lab's top grade: ${topGrade.full_name}, ${topGrade.lab}.` : ""}`, href: lastHref ?? "/grades", what: "result" });
  const pod = (social.pods as any[]).find((e) => e.published_at && now - Date.parse(e.published_at) < 30 * 3600000);
  if (pod && lead !== "news") past.push({ when: clock(pod.published_at), text: `New from ${showName(pod.show)}: ${pod.title}`, href: pod.link ?? "/pods", out: !!pod.link, what: "pod" });
  // Headlines that fill the talk row when posts are short; skips any article already shown up top.
  const upTop = new Set((coverage?.articles ?? []).map((h) => h.url));
  const talkNews = social.news.filter((h) => !upTop.has(h.url)).slice(0, 5);
  const talkTop = lead === "talk" ? social.posts[0] : null;

  // LED ticker
  const ticker: string[] = [];
  if (last) ticker.push(`Last: ${last.game.wl} ${last.game.team_pts}-${last.game.opp_pts} ${last.game.is_home ? "vs" : "at"} ${last.game.opponent_abbr}`);
  if (next) ticker.push(`Next: ${next.isHome ? "vs" : "at"} ${next.opponent} · ${dayLabel(next.tipISO)} ${timeLabel(next.tipISO)}`);
  if (pulse?.tor) ticker.push(`Power rank #${pulse.tor.powerRank} · ${pulse.tor.wins}-${pulse.tor.losses}`);
  if (v) ticker.push(`Vibe check ${v.score}/100 · ${v.label}`);
  if (rd && rd.played >= SHOW_COUNTS_FROM) ticker.push(`Raptordle #${rd.no} · ${Math.round((100 * rd.solved) / rd.played)}% solved`);
  for (const w of (watch as any[]).slice(0, 4)) ticker.push(`Record watch: ${w.full_name} ${fmt.int(w.gap)} ${catWord(w.category, Number(w.gap))} from #${Number(w.rank_now) - 1}`);

  const strip = (
    <GameStrip
      next={next ? { label: nextLabel, when: `${isTonight ? "Tonight" : dayLabel(next.tipISO)} · ${timeLabel(next.tipISO)} ET`, tv: next.tv, tipISO: next.tipISO, href: previewHref } : null}
      last={last && lastHref ? { wl: last.game.wl, score: `${last.game.team_pts}–${last.game.opp_pts}`, vs: `${last.game.is_home ? "vs" : "at"} ${last.game.opponent_abbr}`, href: lastHref } : null}
      record={pulse?.tor ? `${pulse.tor.wins}–${pulse.tor.losses}` : season ? `${season.wins}–${season.losses}` : null}
      l10={pulse?.tor ? `${pulse.tor.l10.w}–${pulse.tor.l10.l}` : null}
    />
  );
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="home" />
      <HomeTrack lead={lead} kind={story?.kind ?? null} />

      {lead === "news" && story ? (
        <>
          <section className="wrap lead" aria-labelledby="lead-h">
            <div className={storyFace ? "news-top" : undefined}>
              <div style={{ minWidth: 0 }}>
                <div className="k gold lead-k">{storyTag} · {story.player} {KIND_LABEL[story.kind]} · {clock(story.firstAt)} ET</div>
                <h1 id="lead-h" className="lead-h news-h" title={story.headline}>{shortHeadline(story.headline)}</h1>
                {alsoOut.length ? <p className="news-also"><b>Also out tonight:</b> {alsoOut.join(", ")}</p> : null}
                {meaning ? <p className="news-mean"><b>What it means:</b> {meaning}</p> : null}
                {meaning ? <NewsShare player={story.player} text={meaning} /> : null}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <a className="btn btn-g" href="#saying" data-hc="lead" data-what="saying">What fans are saying →</a>
                  {next ? <Link className="btn btn-o" href={previewHref} data-hc="lead" data-what="next">{isTonight ? "Tonight" : "Next"}: {nextLabel}</Link> : null}
                </div>
              </div>
              {storyFace ? <Face className="news-face" src={storyFace} width={520} height={380} /> : null}
            </div>
          </section>
          <Saying c={coverage} />
        </>
      ) : lead === "tonight" && next ? (
        <section className="wrap lead" aria-labelledby="lead-h">
          {nextLogo ? <div className="lead-logos" aria-hidden="true"><img src={RAPTORS_LOGO} alt="" width={64} height={64} /><span className="se muted">{next.isHome ? "vs" : "at"}</span><img src={nextLogo} alt="" width={64} height={64} /></div> : null}
          <div className="k gold lead-k">Game day · {nextLabel} · {nextTime}</div>
          <h1 id="lead-h" className="lead-h news-h">{pv?.headline ?? `Raptors ${nextLabel} tonight.`}</h1>
          {pv?.dek ? <p className="soft lead-p">{pv.dek}</p> : null}
          {outTonight.length || pv?.one_number ? (
            <div className="lead-facts">
              {outTonight.length ? <div><span className="k muted">Out tonight</span><span>{outTonight.join(", ")}</span></div> : null}
              {pv?.one_number ? <div><span className="k muted">{pv.one_number.label}</span><span className="mono gold">{oneBig(pv.one_number)}</span></div> : null}
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            <Link className="btn btn-g" href={previewHref} data-hc="lead" data-what="preview">Read the preview →</Link>
            <Link className="ul" href="/play" style={{ fontWeight: 600 }} data-hc="lead" data-what="calls">Three calls on tonight&apos;s game, before tip →</Link>
          </div>
        </section>
      ) : lead === "result" && last ? (
        <section className="wrap lead" aria-labelledby="lead-h">
          {topGrade ? <Chip className="lead-chip" src={headshot(Number(topGrade.player_id))} width={96} height={70} /> : null}
          <div className="k gold lead-k">Final · {shortDate(last.game.game_date)} · {last.game.is_home ? "vs" : "at"} {teamName(last.game.opponent_abbr)}</div>
          <h1 id="lead-h" className="lead-h news-h">{last.game.wl === "W" ? `Raptors beat the ${oppShort}, ${last.game.team_pts}–${last.game.opp_pts}.` : `Raptors lose to the ${oppShort}, ${last.game.opp_pts}–${last.game.team_pts}.`}</h1>
          {recap ? <p className="soft lead-p">{recap}</p> : null}
          {topGrade ? <p className="news-mean"><b>The Lab&apos;s top grade:</b> {topGrade.full_name}, {topGrade.lab}. Agree? <Link className="ul" href={gradeNow} data-hc="lead" data-what="grade">Grade every Raptor →</Link></p> : null}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {lastHref ? <Link className="btn btn-g" href={lastHref} data-hc="lead" data-what="recap">Recap and box score →</Link> : null}
            {next ? <Link className="btn btn-o" href={previewHref}>Next: {nextLabel}</Link> : null}
          </div>
        </section>
      ) : lead === "talk" && talkTop ? (
        <section className="wrap lead" aria-labelledby="lead-h">
          <div className="k gold lead-k">{MOMENT_LABEL[moment]} · What Raptors fans are talking about</div>
          <h1 id="lead-h" className="lead-h news-h">&ldquo;{firstSentence(talkTop.text)}&rdquo;</h1>
          <p className="news-src"><a href={postUrl(talkTop)} target="_blank" rel="noopener">{talkTop.name} on X ↗</a> <span className="muted">· {ago(talkTop.created_at)}</span></p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link className="btn btn-g" href="#talk" data-hc="lead" data-what="talk">More from Raptors fans →</Link>
            {next ? <Link className="btn btn-o" href={previewHref}>Next: {nextLabel} · {dayLabel(next.tipISO)}</Link> : null}
          </div>
        </section>
      ) : lead === "play" && rd ? (
        <section className="wrap lead" aria-labelledby="lead-h">
          <div className="k gold lead-k">{MOMENT_LABEL[moment]} · Raptordle #{rd.no}</div>
          <h1 id="lead-h" className="lead-h">Guess today&apos;s mystery Raptor. <span className="se">Eight guesses.</span></h1>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><Link className="btn btn-g" href="/raptordle" data-hc="lead" data-what="raptordle">Play Raptordle #{rd.no} →</Link></div>
        </section>
      ) : null}

      {lead && lead !== "live" ? strip : <Jumbotron screens={screens} ticker={ticker} mood={{ score: v ? Number(v.score) : null, surge: Math.abs(vd?.delta ?? 0) >= 10 }} moment={moment} record={season ? `${season.season_id} · ${season.wins}–${season.losses}` : null} />}

      <section className="wrap" aria-labelledby="play-h" style={{ paddingTop: 34 }}>
        <h2 id="play-h" className="h2" style={{ fontSize: "clamp(24px,2.6vw,32px)", marginBottom: 12 }}>Play today</h2>
        <PlayToday rdNo={rd?.no ?? null} gamesNo={gamesNo} />
      </section>

      {past.length || ahead.length ? (
        <section className="wrap" aria-labelledby="rundown-h" style={{ paddingTop: 34 }}>
          <h2 id="rundown-h" className="h2" style={{ fontSize: "clamp(24px,2.6vw,32px)", marginBottom: 12 }}>Today in the Raptors</h2>
          <div className="rundown-2 row-fill" style={{ "--min": "360px" } as React.CSSProperties}>
            {[["Since yesterday", past], ["Coming up", ahead]].map(([label, list]) => (list as RItem[]).length ? (
              <div key={label as string}>
                <span className="k muted rd-label">{label as string}</span>
                <ul className="rundown">
                  {(list as RItem[]).map((r, i) => (
                    <li key={i}>
                      <span className="muted rd-when">{r.when}</span>
                      {r.out ? <a href={r.href} target="_blank" rel="noopener" data-hc="rundown" data-what={r.what}>{r.text}{r.who ? <span className="muted"> · {r.who}</span> : null}</a> : <Link href={r.href} data-hc="rundown" data-what={r.what}>{r.text}</Link>}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null)}
          </div>
        </section>
      ) : null}


      <ScheduleStrip games={schedule} />

      {social.pods.length || social.posts.length || talkNews.length ? (
        <section id="talk" className="wrap sec" aria-labelledby="talk-h" style={{ scrollMarginTop: 90 }}>
          <div className="sechead" style={{ marginBottom: 18 }}>
            <div><div className="k gold" style={{ marginBottom: 12 }}>{moment === "postgame" ? "After the game" : moment === "live" ? "During the game" : "Around the team"}</div><h2 id="talk-h" className="h2">{story ? <>Everything from <span className="se" style={{ fontSize: "1.1em" }}>today</span></> : <>What Raptors fans <span className="se" style={{ fontSize: "1.1em" }}>are saying</span></>}</h2></div>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
              <Link href="/pods" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>All podcasts →</Link>
              <Link href="/feed" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontWeight: 600 }}>The full feed →</Link>
            </div>
          </div>
          <div style={{ display: "grid", gap: 18 }}>
            {social.posts.length || talkNews.length ? (
              <div style={{ display: "grid", gap: 10 }}>
                <span className="k muted" style={{ fontSize: 11 }}>{!social.posts.length ? "Latest Raptors articles" : talkNews.length ? "Posts and articles" : "Recent posts from Raptors Twitter"}</span>
                {talkNews.length ? (
                  // Not enough fresh posts for a full row: today's headlines take the rest of it.
                  <div className="talk-mix" style={{ "--news": 3 - social.posts.length, "--news-m": social.posts.length === 1 ? 1 : 2 } as React.CSSProperties}>
                    {social.posts.map((p) => <PostCard key={p.id} p={p} compact />)}
                    <div className="glass talk-news">
                      <span className="k gold" style={{ fontSize: 11 }}>In the news</span>
                      {talkNews.map((h) => (
                        <a key={h.url} href={h.url} target="_blank" rel="noopener" data-hc="talk" data-what="article">
                          <span className="k muted">{h.source}{h.published ? ` · ${ago(h.published)}` : ""}</span><b>{h.title}</b>
                        </a>
                      ))}
                    </div>
                  </div>
                ) : <FillGrid>{social.posts.map((p) => <PostCard key={p.id} p={p} compact />)}</FillGrid>}
              </div>
            ) : null}
            {social.pods.length ? (
              <div style={{ display: "grid", gap: 10 }}>
                <span className="k muted" style={{ fontSize: 11 }}>Latest podcasts</span>
                <FillGrid>
                  {social.pods.map((e: any) => (
                    <a key={`${e.podcast_id}-${e.guid}`} href={e.link ?? "/pods"} target="_blank" rel="noopener" className="glass lift" style={{ display: "flex", gap: 14, padding: 14, borderRadius: 20, color: "var(--ink)", textDecoration: "none" }}>
                      {e.image ? <img src={e.image} alt="" width={56} height={56} loading="lazy" style={{ width: 56, height: 56, borderRadius: 12, objectFit: "cover", flex: "none" }} /> : null}
                      <span style={{ minWidth: 0 }}>
                        <span className="k gold" style={{ display: "block", fontSize: 10.5 }}>{showName(e.show)}{e.published_at ? ` · ${ago(e.published_at)}` : ""}</span>
                        <span style={{ display: "block", fontWeight: 700, fontSize: 15, lineHeight: 1.3, marginTop: 4 }}>{e.title}</span>
                      </span>
                    </a>
                  ))}
                </FillGrid>
              </div>
            ) : null}
          </div>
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

      {/* Email: one slim band */}
      <section className="wrap" aria-labelledby="mail-h" style={{ paddingTop: 40, paddingBottom: 8 }}>
        <div className="band">
          <div style={{ display: "grid", gap: 10 }}>
            <span className="k gold" style={{ fontSize: 11 }}>The morning after</span>
            <h2 id="mail-h" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(22px,2.4vw,30px)", lineHeight: 1.1, letterSpacing: "-.025em" }}>Every game, graded, <span className="se">in your inbox.</span></h2>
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
async function getSocial(): Promise<{ pods: any[]; posts: FeedPost[]; news: Headline[] }> {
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
  // Still short (quiet day, or X reads paused for the month): fill the row with today's articles, which are free.
  // Skip auto-made game pages ("Game Summary", "Live game updates", betting picks): nothing to read there.
  const FILLER = /\b(game summary|live (?:game )?(?:updates|score|stream)|play[- ]by[- ]play|box score|how to watch|where to watch|tickets?|odds|betting|prediction|best bets|parlay)\b/i;
  const news = posts.length < 3 ? (await getHeadlines(20, '"Toronto Raptors" when:1d').catch(() => [])).filter((h) => !FILLER.test(h.title)) : [];
  return { pods: (eps as any[]) ?? [], posts, news };
}

// Posts from the reporters who can put news on top (lib/news), plus this season's Raptors to match
// names against. One switch turns the news lead off: app_settings home_news = "off".
async function getNewsWire(): Promise<{ on: boolean; posts: NewsPost[]; roster: string[]; ids: Record<string, number> }> {
  const on = (await setting(admin(), "home_news", "on").catch(() => "on")) !== "off";
  if (!on) return { on, posts: [], roster: [], ids: {} };
  const since = new Date(Date.now() - 26 * 3600000).toISOString();
  const { data: lastG } = await db.from("v_team_games").select("season_id").order("game_date", { ascending: false }).limit(1);
  const [{ data: posts }, { data: names }] = await Promise.all([
    db.from("v_feed").select("id, text, created_at, handle, name, score, quoted_id").in("handle", [...BEAT, ...SOLO]).gte("created_at", since).order("created_at", { ascending: false }).limit(200),
    db.from("v_player_gamelog").select("full_name, player_id").eq("season_id", (lastG as any[])?.[0]?.season_id ?? "").limit(2000),
  ]);
  const ids: Record<string, number> = {};
  for (const r of (names as any[]) ?? []) ids[String(r.full_name)] = Number(r.player_id);
  return { on, posts: ((posts as any[]) ?? []).filter((p) => !p.quoted_id), roster: Object.keys(ids), ids };
}

const RAPTORS_LOGO = "https://a.espncdn.com/i/teamlogos/nba/500/tor.png";
const headshot = (id: number) => `https://cdn.nba.com/headshots/nba/latest/1040x760/${id}.png`;

type Coverage = { pods: any[]; articles: Headline[]; posts: FeedPost[] };
const SOURCE_SET = new Set([...BEAT, ...SOLO].map((h) => h.toLowerCase()));
// "Locked On Raptors - Daily Podcast On The Toronto Raptors" -> "Locked On Raptors"
const showName = (s: string) => String(s ?? "").split(/\s+[-–—|:]\s+/)[0].trim();
// What's out about the story right now: new pods, articles and posts about the player.
// Fans first, reporters after; nothing that just repeats the headline.
async function getCoverage(story: NewsStory, roster: string[]): Promise<Coverage> {
  const now = Date.now(), player = story.player, since = story.firstAt;
  const [{ data: eps }, articles, { data: feed }] = await Promise.all([
    db.from("v_pod_episodes").select("*").gte("published_at", new Date(now - 48 * 3600000).toISOString()).order("published_at", { ascending: false }).limit(40),
    getHeadlines(8, `"${player}" Raptors when:2d`).catch(() => []),
    db.from("v_feed").select("*").eq("raptors", true).gte("created_at", new Date(now - 30 * 3600000).toISOString()).order("score", { ascending: false }).limit(300),
  ]);
  const about = (t: string) => mentions(t ?? "", player);
  // Only what came out after the news broke, so "did not practice today" from the morning doesn't show.
  const after = (iso: string) => Date.parse(iso) >= Date.parse(since) - 5 * 60000;
  const pods = ((eps as any[]) ?? []).filter((e) => after(e.published_at) && about(`${e.title} ${e.description ?? ""}`)).slice(0, 2);
  const storyIds = new Set([story.lead.id, ...story.others.map((o) => o.id)]);
  const seen = new Set<string>();
  const posts = (((feed as FeedPost[]) ?? []).filter((p) => !p.quoted_id && !storyIds.has(p.id) && after(p.created_at)
      && subject(p.text, roster) === player && !sameNews(p.text, story.lead.text)))
    .sort((a, b) => Number(SOURCE_SET.has(a.handle.toLowerCase())) - Number(SOURCE_SET.has(b.handle.toLowerCase())) || (Number(b.score) || 0) - (Number(a.score) || 0))
    .filter((p) => (seen.has(p.handle) ? false : (seen.add(p.handle), true))).slice(0, 3);
  const arts = articles.filter((h) => !sameNews(h.title, story.lead.text) || articles.length <= 2).slice(0, 2);
  return { pods, articles: arts, posts };
}

function Saying({ c }: { c: Coverage | null }) {
  if (!c || !(c.pods.length + c.articles.length + c.posts.length)) return null;
  return (
    <section id="saying" className="wrap" aria-labelledby="saying-h" style={{ paddingTop: 8, scrollMarginTop: 90 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
        <h2 id="saying-h" className="h2" style={{ fontSize: "clamp(24px,2.6vw,32px)", margin: 0 }}>What fans are saying</h2>
        <a className="ul" href="#talk" style={{ fontWeight: 600 }}>Everything from today →</a>
      </div>
      <FillGrid max={4} gap={12}>
        {c.pods.map((e: any) => (
          <a key={`${e.podcast_id}-${e.guid}`} href={e.link ?? "/pods"} target="_blank" rel="noopener" className="glass lift say say-pod" data-hc="saying" data-what="pod">
            {e.image ? <img src={e.image} alt="" width={84} height={84} loading="lazy" /> : null}
            <span><span className="k gold">Podcast · {showName(e.show)}</span><b>{e.title}</b></span>
          </a>
        ))}
        {c.articles.map((h) => (
          <a key={h.url} href={h.url} target="_blank" rel="noopener" className="glass lift say say-art" data-hc="saying" data-what="article">
            <span className="say-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M5 4h11l3 3v13H5z M8 9h8 M8 13h8 M8 17h5" /></svg>
            </span>
            <span><span className="k gold">Article · {h.source}</span><b>{h.title}</b></span>
          </a>
        ))}
        {c.posts.map((p) => (
          <a key={p.id} href={postUrl(p)} target="_blank" rel="noopener" className="glass lift say say-post" data-hc="saying" data-what="post">
            {p.avatar_url ? <img src={p.avatar_url} alt="" width={44} height={44} loading="lazy" /> : <span className="say-ico" aria-hidden="true">X</span>}
            <span><span className="k gold">{p.name} · {ago(p.created_at)}</span><span className="say-text">{p.text.replace(/https?:\/\/\S+/g, "").trim()}</span></span>
          </a>
        ))}
      </FillGrid>
    </section>
  );
}
