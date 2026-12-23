/* eslint-disable @typescript-eslint/no-explicit-any */
import DailyAsk from "@/components/DailyAsk";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Header, Footer, X_URL } from "@/components/Chrome";
import GradeBoard, { GradeBadge } from "@/components/GradeBoard";
import { ClipCard } from "@/components/Highlight";
import { ShareActions } from "@/components/ShareCard";
import FillGrid from "@/components/FillGrid";
import Tip from "@/components/Tip";
import { gameClips } from "@/lib/clips";
import { getLatestGrades } from "@/lib/cards";
import { getGamePage, gameHref, longDay, shortDay, statLine, type GamePage } from "@/lib/game";
import { getJerseyMap } from "@/lib/players";
import { playerHref, SITE, tagShare } from "@/lib/slug";
import { teamName } from "@/lib/teams";
import { SHOW_COUNTS_FROM } from "@/lib/counts";

export const revalidate = 300;
export const dynamicParams = true;

const GR = ["A+", "A", "B+", "B", "C+", "C", "D", "F"];
const pm = (v: any) => (v == null ? "–" : Number(v) > 0 ? `+${v}` : `${v}`);
const qName = (i: number) => (i < 4 ? `Q${i + 1}` : i === 4 ? "OT" : `${i - 3}OT`);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function titleFor(p: GamePage) {
  const g = p.game;
  return `Raptors ${g.team_pts}, ${p.oppName} ${g.opp_pts} (${shortDay(g.game_date)}): box score, grades & takeaways`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getGamePage(slug);
  if (!p) return { title: "Game not found · Purple Dinos" };
  const title = titleFor(p);
  const description = `${p.summary[0]} ${p.scorer ? `${p.scorer.full_name} had ${statLine(p.scorer)}.` : ""} Full box score with Lab and fan grades for every Raptor.`.slice(0, 300);
  return {
    title: `${title} · Purple Dinos`, description, alternates: { canonical: `/games/${p.slug}` },
    openGraph: { title, description, siteName: "Purple Dinos", locale: "en_CA", type: "article" },
    twitter: { card: "summary_large_image", site: "@PurpleDinosTO", title, description },
  };
}

export default async function GamePageView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getGamePage(slug);
  if (!p) notFound();
  if (p.slug !== slug) permanentRedirect(`/games/${p.slug}`);
  const { game, oppName, won, box, tor, opp, espn, flow, ctx, ms, dec, vibe, preview, grades } = p;
  const [latest, jerseys, clips] = await Promise.all([getLatestGrades(), getJerseyMap(), gameClips(game.game_id).catch(() => [])]);
  const open = latest?.game.game_id === game.game_id;
  const url = `${SITE}/games/${p.slug}`;
  const vs = `${game.is_home ? "vs" : "at"} ${oppName}`;
  const fanRows = box.filter((r: any) => r.fan && r.lab && r.lab !== "INC");
  const anyFan = box.some((r: any) => r.fan);
  const beef = [...fanRows].sort((a: any, b: any) => Math.abs(GR.indexOf(b.fan) - GR.indexOf(b.lab)) - Math.abs(GR.indexOf(a.fan) - GR.indexOf(a.lab)))
    .filter((r: any) => Math.abs(GR.indexOf(r.fan) - GR.indexOf(r.lab)) >= 2).slice(0, 3);
  const fanFav = [...fanRows].sort((a: any, b: any) => Number(b.fan_avg) - Number(a.fan_avg))[0];

  // Quick answers: visible on the page and mirrored in FAQ schema, so answer engines can quote them.
  const qa: { q: string; a: string }[] = [
    { q: `Who won the Raptors ${vs} game on ${longDay(game.game_date)}?`, a: p.summary[0] },
  ];
  if (p.scorer) qa.push({ q: `Who led the Raptors in scoring ${vs}?`, a: `${p.scorer.full_name}, with ${statLine(p.scorer)} in ${Math.round(p.scorer.minutes)} minutes.` });
  if (p.best?.lab) qa.push({ q: "Who was the Raptors' best player in this game?", a: `By the Lab grade (a per-minute grade built from production and shooting efficiency${game.game_date < "2026-12-03" ? ", plus a little plus-minus" : ""}), ${p.best.full_name} at ${p.best.lab}. ${fanFav ? `Fans gave their top grade to ${fanFav.full_name} (${fanFav.fan}).` : ""}`.trim() });
  if (dec.length) qa.push({ q: `What decided the Raptors ${vs} game?`, a: dec.map((d) => d.line).join(" ") });
  if (flow) qa.push({ q: "What was the biggest lead?", a: `Toronto led by as many as ${flow.maxLead}${flow.maxDef ? ` and trailed by as many as ${flow.maxDef}` : ""}. The lead changed hands ${flow.changes} time${flow.changes === 1 ? "" : "s"}.` });
  qa.push({ q: `What is the Raptors' record after this game?`, a: `${ctx.w}-${ctx.l} after ${ctx.gameNo} games${ctx.series ? `, and ${ctx.series.w}-${ctx.series.l} against the ${oppName} this season` : ""}.` });

  const home = game.is_home ? "Toronto Raptors" : `${espn?.oppName ?? oppName}`;
  const away = game.is_home ? `${espn?.oppName ?? oppName}` : "Toronto Raptors";
  const ld = [
    {
      "@context": "https://schema.org", "@type": "SportsEvent", "@id": `${url}#game`, url,
      name: `${away} at ${home}`, sport: "Basketball",
      startDate: espn?.tipISO ?? game.game_date, eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      description: p.summary.join(" "),
      image: [`${url}/opengraph-image`],
      ...(espn?.venue ? { location: { "@type": "Place", name: espn.venue, ...(espn.city ? { address: { "@type": "PostalAddress", addressLocality: espn.city } } : {}) } } : {}),
      homeTeam: { "@type": "SportsTeam", name: home },
      awayTeam: { "@type": "SportsTeam", name: away },
      competitor: [
        { "@type": "SportsTeam", name: "Toronto Raptors", sameAs: "https://www.nba.com/raptors" },
        { "@type": "SportsTeam", name: espn?.oppName ?? oppName },
      ],
      superEvent: { "@type": "SportsEvent", name: `${game.season_id} NBA ${game.season_type}` },
      organizer: { "@type": "SportsOrganization", name: "NBA", url: "https://www.nba.com" },
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Purple Dinos", item: SITE },
        { "@type": "ListItem", position: 2, name: "Schedule", item: `${SITE}/schedule` },
        { "@type": "ListItem", position: 3, name: `Raptors ${vs}, ${shortDay(game.game_date)}`, item: url },
      ],
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) },
  ];
  // Share post: the score, then the Lab's best and worst grade by name (the part fans argue with), then the ask.
  const lastName = (n: string) => n.split(" ").filter((w) => !/^(Jr\.?|Sr\.?|II|III)$/.test(w)).slice(-1)[0];
  const graded = (box as any[]).filter((r) => r.lab && r.lab !== "INC" && Number(r.minutes) >= 15).sort((a, b) => Number(b.lab_score) - Number(a.lab_score));
  const top = graded[0], low = graded.length > 2 ? graded[graded.length - 1] : null;
  const shareText = top
    ? `Raptors ${game.team_pts}, ${oppName} ${game.opp_pts}. 🦖\nLab grades: ${lastName(top.full_name)} ${top.lab}${low ? `, ${lastName(low.full_name)} ${low.lab}` : ""}.\n${low ? `Too harsh on ${lastName(low.full_name)}?` : "Agree?"} Grade them yourself:`
    : `Raptors ${game.team_pts}, ${oppName} ${game.opp_pts}. The Lab graded every Raptor. Agree? 🦖`;
  const T = (k: string) => Number(tor?.[k] ?? 0), O = (k: string) => Number(opp?.[k] ?? 0);
  const pct = (m: number, a: number) => (a ? `${((100 * m) / a).toFixed(1)}%` : "–");

  return (
    <div style={{ overflow: "hidden" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Header active="schedule" />
      <main className="wrap" style={{ paddingTop: 48 }}>
        <nav aria-label="Breadcrumb" className="k muted" style={{ fontSize: 11, marginBottom: 22 }}>
          <Link href="/" className="ul muted">Home</Link> <span aria-hidden>/</span> <Link href="/schedule" className="ul muted">Schedule</Link> <span aria-hidden>/</span> <span className="soft">{shortDay(game.game_date)} {game.is_home ? "vs" : "at"} {game.opponent_abbr}</span>
        </nav>

        {/* ---------- Scoreboard ---------- */}
        <div className="k gold rise" style={{ marginBottom: 12 }}>Final · {longDay(game.game_date)}{espn?.venue ? ` · ${espn.venue}` : ""}</div>
        <h1 className="rise" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(40px,6.4vw,88px)", lineHeight: 0.95, letterSpacing: "-.045em" }}>
          <span style={{ color: won ? "var(--ink)" : "var(--soft)" }}>Raptors {game.team_pts}</span>, <span className="se" style={{ fontSize: "1.02em", color: won ? "var(--soft)" : "var(--gold)" }}>{oppName} {game.opp_pts}</span>
        </h1>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "18px 0 0" }}>
          <span className="chip">{won ? "Win" : "Loss"} · {game.is_home ? "Home" : "Road"}</span>
          <span className="chip">Record {ctx.w}–{ctx.l}</span>
          {ctx.streak >= 2 ? <span className="chip">{ctx.streak} straight {won ? "wins" : "losses"}</span> : null}
          {ctx.series ? <span className="chip">{ctx.series.w}–{ctx.series.l} vs {oppName} this season</span> : null}
        </div>

        {espn?.quarters?.length ? (
          <div className="scroll" style={{ marginTop: 22 }}>
            <table className="bx" style={{ minWidth: 360 }} aria-label="Score by quarter">
              <thead><tr><th scope="col">Team</th>{espn.quarters.map((q: any) => <th key={q.q} scope="col">{qName(q.q)}</th>)}<th scope="col">Final</th></tr></thead>
              <tbody>
                <tr><th scope="row">Raptors</th>{espn.quarters.map((q: any) => <td key={q.q} className={q.tor > q.opp ? "gold" : ""}>{q.tor}</td>)}<td><b>{game.team_pts}</b></td></tr>
                <tr><th scope="row">{oppName}</th>{espn.quarters.map((q: any) => <td key={q.q} className={q.opp > q.tor ? "gold" : ""}>{q.opp}</td>)}<td><b>{game.opp_pts}</b></td></tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ---------- The short version (answer first) ---------- */}
        <section aria-labelledby="sum-h" className="glass" style={{ padding: "24px 26px", marginTop: 28 }}>
          <h2 id="sum-h" className="k gold" style={{ margin: "0 0 12px", fontSize: 12 }}>The short version</h2>
          {p.summary.map((s, i) => <p key={i} style={{ margin: i ? "10px 0 0" : 0, fontSize: i ? 17 : 19, lineHeight: 1.5, color: i ? "var(--soft)" : "var(--ink)" }}>{s}</p>)}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
            {open ? <a className="btn btn-g sm" href="#grade">Grade every Raptor ↓</a> : null}
            <a className="btn btn-o sm" href={`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(tagShare(url, "x", "game"))}`}>Share on X</a>
            <a className="btn btn-o sm" href="#box">Box score ↓</a>
          </div>
        </section>

        {/* ---------- Box score with grades ---------- */}
        <section id="box" style={{ paddingTop: 56, scrollMarginTop: 80 }} aria-labelledby="box-h">
          <div className="k gold" style={{ marginBottom: 10 }}>Box score + report card</div>
          <h2 id="box-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)" }}>Raptors box score, <span className="se" style={{ fontSize: "1.08em" }}>graded</span></h2>
          <p className="soft" style={{ margin: "12px 0 18px", maxWidth: "44em" }}>
            Every Raptor&apos;s line next to his <b style={{ color: "#B9A4F0" }}>Lab grade</b><Tip term="lab" /> (pure numbers, per minute, so role players are judged on their role){anyFan ? <> and the <b className="gold">fan grade</b><Tip term="fan" /> (shown once five fans grade a player)</> : null}. Under each name: how the night compares with his own season averages.
          </p>
          {box.length ? (
            <div className="scroll">
              <table className="bx" aria-label={`Toronto Raptors box score ${vs}, ${shortDay(game.game_date)}`}>
                <thead>
                  <tr>
                    <th scope="col" className="pl">Player</th><th scope="col">Lab</th>{anyFan ? <th scope="col">Fans</th> : null}
                    <th scope="col">MIN</th><th scope="col">PTS</th><th scope="col">REB</th><th scope="col">AST</th><th scope="col">STL</th><th scope="col">BLK</th><th scope="col">TO</th>
                    <th scope="col">FG</th><th scope="col">3PT</th><th scope="col">FT</th><th scope="col">+/-</th>
                  </tr>
                </thead>
                <tbody>
                  {box.map((r: any) => (
                    <tr key={r.player_id}>
                      <th scope="row" className="pl">
                        <Link href={playerHref(r.full_name)} className="ul" style={{ color: "var(--ink)" }}>{r.full_name}</Link>
                        {r.normal?.line ? <div style={{ fontSize: 11.5, fontWeight: 500, marginTop: 2, whiteSpace: "nowrap", color: r.normal.rank ? "var(--gold, #d9b878)" : "var(--muted, #9a93a8)" }}>{r.normal.line}</div> : null}
                      </th>
                      <td><GradeBadge g={r.lab === "INC" ? "INC" : r.lab ?? null} kind="lab" size={34} /></td>
                      {anyFan ? <td>{r.fan ? <GradeBadge g={r.fan} kind="fan" size={34} /> : <span className="muted">–</span>}</td> : null}
                      <td>{Math.round(r.minutes)}</td><td><b>{r.pts}</b></td><td>{r.reb}</td><td>{r.ast}</td><td>{r.stl}</td><td>{r.blk}</td><td>{r.tov}</td>
                      <td>{r.fgm}-{r.fga}</td><td>{r.fg3m}-{r.fg3a}</td><td>{r.ftm}-{r.fta}</td><td>{pm(r.plus_minus)}</td>
                    </tr>
                  ))}
                </tbody>
                {tor ? (
                  <tfoot>
                    <tr>
                      <th scope="row" className="pl">Team</th><td />{anyFan ? <td /> : null}<td>240</td><td><b>{T("PTS")}</b></td><td>{T("REB")}</td><td>{T("AST")}</td><td>{T("STL")}</td><td>{T("BLK")}</td><td>{T("TOV")}</td>
                      <td>{T("FGM")}-{T("FGA")}</td><td>{T("FG3M")}-{T("FG3A")}</td><td>{T("FTM")}-{T("FTA")}</td><td />
                    </tr>
                    <tr className="muted"><th scope="row" className="pl">Shooting</th><td />{anyFan ? <td /> : null}<td /><td /><td /><td /><td /><td /><td /><td>{pct(T("FGM"), T("FGA"))}</td><td>{pct(T("FG3M"), T("FG3A"))}</td><td>{pct(T("FTM"), T("FTA"))}</td><td /></tr>
                  </tfoot>
                ) : null}
              </table>
            </div>
          ) : <p className="soft">The box score is still coming in. It usually lands within a few minutes of the final.</p>}

          {espn?.oppPlayers?.length ? (
            <details className="glass" style={{ marginTop: 18, padding: "14px 18px", borderRadius: 18 }}>
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>{espn.oppName ?? oppName} box score</summary>
              <div className="scroll" style={{ marginTop: 12 }}>
                <table className="bx" aria-label={`${oppName} box score`}>
                  <thead><tr><th scope="col" className="pl">Player</th><th scope="col">MIN</th><th scope="col">PTS</th><th scope="col">REB</th><th scope="col">AST</th><th scope="col">STL</th><th scope="col">BLK</th><th scope="col">TO</th><th scope="col">FG</th><th scope="col">3PT</th><th scope="col">FT</th><th scope="col">+/-</th></tr></thead>
                  <tbody>
                    {[...espn.oppPlayers].sort((a: any, b: any) => b.minutes - a.minutes).map((r: any) => (
                      <tr key={r.name}><th scope="row" className="pl">{r.name}</th><td>{r.minutes}</td><td><b>{r.pts}</b></td><td>{r.reb}</td><td>{r.ast}</td><td>{r.stl}</td><td>{r.blk}</td><td>{r.tov}</td><td>{r.fgm}-{r.fga}</td><td>{r.fg3m}-{r.fg3a}</td><td>{r.ftm}-{r.fta}</td><td>{pm(r.plus_minus)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : null}
        </section>

        {/* ---------- What decided it ---------- */}
        {tor && opp ? (
          <section style={{ paddingTop: 64 }} aria-labelledby="dec-h">
            <div className="k gold" style={{ marginBottom: 10 }}>The stat take</div>
            <h2 id="dec-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)" }}>What <span className="se" style={{ fontSize: "1.08em" }}>decided it</span></h2>
            {dec.length ? (
              <ol style={{ margin: "18px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
                {dec.map((d, i) => (
                  <li key={d.key} className="glass" style={{ padding: "14px 18px", borderRadius: 16, display: "flex", gap: 14, alignItems: "baseline" }}>
                    <span className="mono gold" style={{ fontSize: 13 }}>{i + 1}</span><span style={{ fontSize: 17 }}>{d.line}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="soft" style={{ marginTop: 14 }}>No single team stat stood out. This one came down to a handful of possessions.</p>}
            <div className="scroll" style={{ marginTop: 18 }}>
              <table className="bx" aria-label="Team stats">
                <thead><tr><th scope="col" className="pl">Team stats</th><th scope="col">Raptors</th><th scope="col">{oppName}</th></tr></thead>
                <tbody>
                  {([
                    ["Field goals", `${T("FGM")}-${T("FGA")} (${pct(T("FGM"), T("FGA"))})`, `${O("FGM")}-${O("FGA")} (${pct(O("FGM"), O("FGA"))})`, T("FGM") / (T("FGA") || 1) - O("FGM") / (O("FGA") || 1)],
                    ["Threes", `${T("FG3M")}-${T("FG3A")} (${pct(T("FG3M"), T("FG3A"))})`, `${O("FG3M")}-${O("FG3A")} (${pct(O("FG3M"), O("FG3A"))})`, T("FG3M") - O("FG3M")],
                    ["Free throws", `${T("FTM")}-${T("FTA")}`, `${O("FTM")}-${O("FTA")}`, T("FTM") - O("FTM")],
                    ["Rebounds", T("REB"), O("REB"), T("REB") - O("REB")],
                    ["Offensive rebounds", T("OREB"), O("OREB"), T("OREB") - O("OREB")],
                    ["Assists", T("AST"), O("AST"), T("AST") - O("AST")],
                    ["Turnovers", T("TOV"), O("TOV"), O("TOV") - T("TOV")],
                    ["Steals", T("STL"), O("STL"), T("STL") - O("STL")],
                    ["Blocks", T("BLK"), O("BLK"), T("BLK") - O("BLK")],
                  ] as [string, any, any, number][]).map(([k, a, b, edge]) => (
                    <tr key={k}><th scope="row" className="pl">{k}</th><td className={edge > 0 ? "gold" : ""}>{a}</td><td className={edge < 0 ? "gold" : ""}>{b}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {/* ---------- Game flow ---------- */}
        {flow ? (
          <section style={{ paddingTop: 64 }} aria-labelledby="flow-h">
            <div className="k gold" style={{ marginBottom: 10 }}>Game flow</div>
            <h2 id="flow-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)" }}>How it <span className="se" style={{ fontSize: "1.08em" }}>played out</span></h2>
            <div className="stat-strip row-fill" style={{ marginTop: 18, "--min": "160px" } as React.CSSProperties}>
              {[
                ["Largest Raptors lead", flow.maxLead || "–"],
                [`Largest ${oppName} lead`, flow.maxDef || "–"],
                ["Lead changes", flow.changes], ["Times tied", flow.ties],
                ["Best Raptors run", flow.runTor.pts ? `${flow.runTor.pts}-0` : "–"],
                [`Best ${oppName} run`, flow.runOpp.pts ? `${flow.runOpp.pts}-0` : "–"],
              ].map(([k, v]) => (
                <div key={String(k)} className="glass" style={{ padding: "14px 16px", borderRadius: 16 }}>
                  <div className="k muted" style={{ fontSize: 10.5 }}>{k}</div>
                  <div className="mono" style={{ fontSize: 26, marginTop: 6 }}>{v}</div>
                </div>
              ))}
            </div>
            <MarginChart flow={flow} opp={oppName} />
            {flow.runTor.pts >= 8 ? <p className="soft" style={{ margin: "12px 0 0" }}>Toronto&apos;s biggest burst was a {flow.runTor.pts}-0 run that started with {clock(flow.runTor.secs)} left in the {flow.runTor.q <= 4 ? `${["first", "second", "third", "fourth"][flow.runTor.q - 1]} quarter` : "overtime"}.</p> : null}
          </section>
        ) : null}

        {/* ---------- Milestones ---------- */}
        {ms.length ? (
          <section style={{ paddingTop: 64 }} aria-labelledby="ms-h">
            <div className="k gold" style={{ marginBottom: 10 }}>Worth remembering</div>
            <h2 id="ms-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)" }}>Season and <span className="se" style={{ fontSize: "1.08em" }}>career highs</span></h2>
            <ul style={{ margin: "18px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
              {ms.slice(0, 6).map((m) => (
                <li key={`${m.player}-${m.stat}`} className="glass" style={{ padding: "14px 18px", borderRadius: 16, fontSize: 17 }}>
                  <Link href={playerHref(m.player)} className="ul" style={{ color: "var(--ink)", fontWeight: 700 }}>{m.player}</Link>: {m.val} {m.stat}, {m.tie
                    ? <b className="gold">{m.kind === "career" ? "tying his most in a Raptors regular-season game" : "tying his season high"}</b>
                    : <>{m.kind === "career" ? <b className="gold">his most in a Raptors regular-season game</b> : <b className="gold">a season high</b>} (previous best {m.prev})</>}.
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* ---------- Grades ---------- */}
        <section id="grade" style={{ paddingTop: 64, scrollMarginTop: 80 }} aria-labelledby="gr-h">
          <div className="k gold" style={{ marginBottom: 10 }}>Jurassic Park Grades · {open ? "Voting open" : "Voting closed"}</div>
          <h2 id="gr-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)" }}>Fans vs <span className="se" style={{ fontSize: "1.08em" }}>the numbers</span></h2>
          {open && grades ? (
            <>
              <p className="soft" style={{ margin: "12px 0 20px", maxWidth: "44em" }}>Grade every Raptor, then post your report card next to the Lab&apos;s. Agree with the numbers or call them out.</p>
              <GradeBoard gameId={game.game_id} rows={grades.rows} open jerseys={jerseys} title={`the Raptors ${vs}`} />
            </>
          ) : (
            <div style={{ marginTop: 16 }}>
              {Number(p.voters) >= SHOW_COUNTS_FROM ? <p className="soft">{p.voters} fans graded this game.</p> : null}
              {fanFav ? <p style={{ fontSize: 17 }}>Fans&apos; top grade: <b>{fanFav.full_name}</b> ({fanFav.fan}). The Lab gave him {fanFav.lab}.</p> : null}
              {beef.length ? (
                <ul style={{ margin: "12px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
                  {beef.map((r: any) => (
                    <li key={r.player_id} className="glass" style={{ padding: "14px 18px", borderRadius: 16, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                      <GradeBadge g={r.lab} kind="lab" size={38} /><GradeBadge g={r.fan} kind="fan" size={38} />
                      <span><b>{r.full_name}</b>: fans say {r.fan}, the Lab says {r.lab}. {GR.indexOf(r.fan) < GR.indexOf(r.lab) ? "Fans saw more than the box score did." : "The numbers liked him more than the fans did."}</span>
                    </li>
                  ))}
                </ul>
              ) : !fanFav ? <p className="soft">Fewer than five fans graded this one, so there&apos;s no fan grade. Grade the next game and help get one.</p> : null}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
                {latest ? <Link className="btn btn-g sm" href={gameHref(latest.game)}>Grade the latest game →</Link> : null}
              </div>
            </div>
          )}
          <div style={{ marginTop: 22 }}>
            <ShareActions src={`/games/${p.slug}/opengraph-image`} filename={`raptors-${p.slug}.png`} text={shareText} url={url} />
          </div>
          <div style={{ marginTop: 28 }}><DailyAsk band source="game_page" title="Get the next game's grades at 9&nbsp;AM." sub="The score, the Lab's grades and the numbers behind them, the morning after. Every other day, the Raptors news in two minutes." /></div>
        </section>

        {/* ---------- Did the Lab call it ---------- */}
        {preview?.graded ? (
          <section style={{ paddingTop: 64 }} aria-labelledby="called-h">
            <div className="k gold" style={{ marginBottom: 10 }}>From the preview · {preview.graded.hits}/{preview.graded.total}</div>
            <h2 id="called-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)" }}>Did the Lab <span className="se" style={{ fontSize: "1.08em" }}>call it?</span></h2>
            <div className="row-fill" style={{ "--min": "240px", gap: 12, marginTop: 18 } as React.CSSProperties}>
              {(preview.picks as any[]).map((pk) => {
                const r = (preview.graded.results as any[]).find((x) => x.id === pk.id);
                const big = pk.line == null ? (pk.call === "yes" ? "YES" : "NO") : `${pk.call === "over" ? "OVER" : "UNDER"} ${pk.line}`;
                return (
                  <div key={pk.id} className="glass" style={{ padding: 18, borderRadius: 18, display: "flex", flexDirection: "column", gap: 6, ...(r?.hit ? { borderColor: "rgba(217,184,120,.55)" } : {}) }}>
                    <span className="k muted" style={{ fontSize: 10.5 }}>{pk.label}</span>
                    <span className="mono" style={{ fontSize: 20, color: "var(--gold)" }}>{big}</span>
                    <span style={{ fontWeight: 700 }}>{r?.hit == null ? "Void" : r.hit ? "Called it" : "Missed"} <span className="mono muted" style={{ fontWeight: 400, fontSize: 13 }}>· actual {r?.actual ?? "–"}</span></span>
                  </div>
                );
              })}
            </div>
            <Link href={`/preview/${preview.game_date}`} className="ul gold" style={{ display: "inline-block", marginTop: 14 }}>Read the preview →</Link>
          </section>
        ) : null}

        {/* ---------- Fan mood ---------- */}
        {vibe ? (
          <section style={{ paddingTop: 64 }} aria-labelledby="vibe-h">
            <div className="k gold" style={{ marginBottom: 10 }}>Vibe Check · {vibe.check_date === game.game_date ? "after the final" : `${shortDay(vibe.check_date)} morning`}</div>
            <h2 id="vibe-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)" }}>How fans <span className="se" style={{ fontSize: "1.08em" }}>took it</span></h2>
            <div className="glass" style={{ padding: "20px 22px", marginTop: 18, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ textAlign: "center" }}><div className="mono gold" style={{ fontSize: 44, lineHeight: 1 }}>{vibe.score}</div><div className="k muted" style={{ fontSize: 10 }}>of 100</div></div>
              <div style={{ flex: "1 1 280px" }}><div style={{ fontWeight: 800, fontSize: 19 }}>{vibe.label}</div><p className="soft" style={{ margin: "6px 0 0" }}>{vibe.summary}</p></div>
            </div>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>A 0 to 100 mood score read from Raptors fan posts and beat writers on X.</p>
          </section>
        ) : null}

        {/* ---------- Clips ---------- */}
        {clips.length ? (
          <section style={{ paddingTop: 64 }} aria-labelledby="plays-h">
            <div className="k gold" style={{ marginBottom: 10 }}>The tape</div>
            <h2 id="plays-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)", marginBottom: 18 }}>The plays behind <span className="se" style={{ fontSize: "1.08em" }}>the grades</span></h2>
            <FillGrid max={4} gap={18}>{clips.slice(0, 8).map((c) => <ClipCard key={c.id} c={c} width="100%" />)}</FillGrid>
          </section>
        ) : null}

        {/* ---------- Quick answers ---------- */}
        <section style={{ paddingTop: 64 }} aria-labelledby="qa-h">
          <div className="k gold" style={{ marginBottom: 10 }}>Quick answers</div>
          <h2 id="qa-h" className="h2" style={{ fontSize: "clamp(30px,4vw,48px)" }}>Raptors {vs}, <span className="se" style={{ fontSize: "1.08em" }}>{shortDay(game.game_date)}</span></h2>
          <dl style={{ margin: "18px 0 0", display: "grid", gap: 14 }}>
            {qa.map((x) => (
              <div key={x.q} style={{ borderTop: "1px solid rgba(243,238,230,.1)", paddingTop: 14 }}>
                <dt style={{ fontWeight: 700, fontSize: 17 }}>{x.q}</dt>
                <dd className="soft" style={{ margin: "6px 0 0" }}>{x.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ---------- Around the season ---------- */}
        <nav aria-label="More games" className="row-fill" style={{ "--min": "240px", paddingTop: 56, gap: 12 } as React.CSSProperties}>
          {ctx.prev ? <Link href={gameHref(ctx.prev)} className="glass row" style={{ padding: "16px 18px", textDecoration: "none", color: "var(--ink)" }}><div className="k muted" style={{ fontSize: 10.5 }}>← Previous game</div><div style={{ fontWeight: 700, marginTop: 6 }}>{ctx.prev.wl} {ctx.prev.team_pts}–{ctx.prev.opp_pts} {ctx.prev.is_home ? "vs" : "at"} {teamName(ctx.prev.opponent_abbr)}</div><div className="muted mono" style={{ fontSize: 12 }}>{shortDay(ctx.prev.game_date)}</div></Link> : null}
          {ctx.next ? <Link href={gameHref(ctx.next)} className="glass row" style={{ padding: "16px 18px", textDecoration: "none", color: "var(--ink)" }}><div className="k muted" style={{ fontSize: 10.5 }}>Next game →</div><div style={{ fontWeight: 700, marginTop: 6 }}>{ctx.next.wl} {ctx.next.team_pts}–{ctx.next.opp_pts} {ctx.next.is_home ? "vs" : "at"} {teamName(ctx.next.opponent_abbr)}</div><div className="muted mono" style={{ fontSize: 12 }}>{shortDay(ctx.next.game_date)}</div></Link>
            : <Link href="/schedule" className="glass row" style={{ padding: "16px 18px", textDecoration: "none", color: "var(--ink)" }}><div className="k muted" style={{ fontSize: 10.5 }}>Up next</div><div style={{ fontWeight: 700, marginTop: 6 }}>Full {game.season_id} schedule and results →</div></Link>}
          <Link href="/raptordle" className="glass row" style={{ padding: "16px 18px", textDecoration: "none", color: "var(--ink)", borderColor: "rgba(217,184,120,.45)" }}><div className="k gold" style={{ fontSize: 10.5 }}>Raptordle</div><div style={{ fontWeight: 700, marginTop: 6 }}>Guess today&apos;s mystery Raptor from his numbers →</div></Link>
        </nav>
        <p className="muted" style={{ fontSize: 13, marginTop: 28 }}>
          Box scores from the NBA, with ESPN as a backup. Lab grades and the recap are calculated from those numbers; nothing here is written by hand or guessed. <Link href="/schedule" className="ul muted">All {game.season_id} games</Link> · <a href={X_URL} className="ul muted">@PurpleDinosTO</a>
        </p>
      </main>
      <Footer />
    </div>
  );
}

// Score margin over the game: above the line is Toronto ahead.
function MarginChart({ flow, opp }: { flow: NonNullable<GamePage["flow"]>; opp: string }) {
  const W = 960, H = 200, pad = 6;
  const end = Math.max(2880, ...flow.margins.map((m) => m.t));
  const lim = Math.max(10, ...flow.margins.map((m) => Math.abs(m.m)));
  const x = (t: number) => pad + (t / end) * (W - 2 * pad);
  const y = (m: number) => H / 2 - (m / lim) * (H / 2 - pad);
  const pts = [[0, 0], ...flow.margins.map((m) => [m.t, m.m])];
  const d = pts.map(([t, m], i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(m).toFixed(1)}`).join(" ");
  const qs = [720, 1440, 2160, ...(end > 2880 ? [2880] : [])];
  return (
    <figure style={{ margin: "22px 0 0" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Score margin through the game. Toronto's largest lead was ${flow.maxLead}; ${opp}'s was ${flow.maxDef}.`} style={{ display: "block", background: "rgba(255,255,255,.03)", borderRadius: 16 }}>
        <defs>
          <clipPath id="up"><rect x="0" y="0" width={W} height={H / 2} /></clipPath>
          <clipPath id="dn"><rect x="0" y={H / 2} width={W} height={H / 2} /></clipPath>
        </defs>
        {qs.map((q) => <line key={q} x1={x(q)} x2={x(q)} y1={0} y2={H} stroke="rgba(243,238,230,.1)" />)}
        <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="rgba(243,238,230,.3)" />
        <path d={`${d} L${x(end)},${H / 2} L${x(0)},${H / 2} Z`} fill="rgba(217,184,120,.35)" clipPath="url(#up)" />
        <path d={`${d} L${x(end)},${H / 2} L${x(0)},${H / 2} Z`} fill="rgba(107,63,212,.45)" clipPath="url(#dn)" />
        <path d={d} fill="none" stroke="#F3EEE6" strokeWidth={1.5} />
      </svg>
      <figcaption className="k muted" style={{ fontSize: 10.5, marginTop: 8, display: "flex", justifyContent: "space-between", gap: 10 }}>
        <span><span className="gold">Gold</span>: Raptors ahead · <span style={{ color: "#B9A4F0" }}>purple</span>: {opp} ahead</span><span>Q1 · Q2 · Q3 · Q4</span>
      </figcaption>
    </figure>
  );
}
