import DailyAsk from "./DailyAsk";
import { ClipCard, type Clip } from "./Highlight";
import { GradeBadge } from "./GradeBoard";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Header, Footer } from "@/components/Chrome";
import GradeBoard from "@/components/GradeBoard";
import FillGrid from "./FillGrid";
import { teamName } from "@/lib/teams";
import { tagShare } from "@/lib/slug";
import { SHOW_COUNTS_FROM } from "@/lib/counts";
import { gameHref } from "@/lib/gameHref";

const day = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

export default function GradesView({ g, history, latestId, jerseys = {}, clips = [], preview = null }: { g: any; history: any[]; latestId: string; jerseys?: Record<string, string>; clips?: Clip[]; preview?: any }) {
  const game = g.game;
  const open = game.game_id === latestId;
  const ld = {
    "@context": "https://schema.org", "@type": "SportsEvent",
    name: game.is_home ? `${teamName(game.opponent_abbr)} at Toronto Raptors` : `Toronto Raptors at ${teamName(game.opponent_abbr)}`,
    startDate: game.game_date, sport: "Basketball",
    description: `Final: Raptors ${game.team_pts}, ${teamName(game.opponent_abbr)} ${game.opp_pts}.`,
    homeTeam: { "@type": "SportsTeam", name: game.is_home ? "Toronto Raptors" : teamName(game.opponent_abbr) },
    awayTeam: { "@type": "SportsTeam", name: game.is_home ? teamName(game.opponent_abbr) : "Toronto Raptors" },
  };
  const shareText = `Grading the Raptors ${game.is_home ? "vs" : "at"} ${teamName(game.opponent_abbr)} on @PurpleDinosTO 🦖 What did you give them?`;
  const shareUrl = `https://www.purpledinos.ca${gameHref(game)}`;
  return (
    <div style={{ overflow: "hidden" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Header active="grades" />
      <main className="wrap" style={{ paddingTop: 64 }}>
        <div className="k gold rise" style={{ marginBottom: 14 }}>Jurassic Park Grades · {open ? "Voting open" : "Final grades"}</div>
        <h1 className="rise" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(42px,6vw,84px)", lineHeight: 0.95, letterSpacing: "-.045em" }}>
          Raptors {game.team_pts}–{game.opp_pts} <span className="se" style={{ fontSize: "1.02em" }}>{game.is_home ? "vs" : "at"} {teamName(game.opponent_abbr)}</span>
        </h1>
        <p className="soft" style={{ maxWidth: "44em", fontSize: 17, margin: "16px 0 8px" }}>
          {day(game.game_date)} · {game.wl === "W" ? "Win" : "Loss"}. The <b style={{ color: "#B9A4F0" }}>Lab grade</b> is pure numbers, graded per minute so role players are judged on their role: production, shooting efficiency and a little plus-minus. Under 8 minutes is incomplete. The <b className="gold">Fan consensus</b> is every fan&apos;s grade averaged together. Grade every guy, then see where you and the numbers disagree.
        </p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", margin: "20px 0 36px" }}>
          {open ? <a className="btn btn-g" href="#board">Grade them, then share your card ↓</a> : <a className="btn btn-g" href={`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(tagShare(shareUrl, "x", "grades"))}`}>Share on X</a>}
          <Link className="btn btn-o" href={gameHref(game)}>Box score &amp; recap →</Link>
        </div>
        <div className="glass" style={{ padding: "18px 22px", marginBottom: 28, display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", borderColor: open ? "rgba(217,184,120,.5)" : undefined }}>
          {open ? (
            <>
              <span className="gb gb-fan" style={{ width: 44, height: 36, fontSize: 18 }}>B+</span>
              <p style={{ margin: 0, flex: "1 1 280px", fontSize: 16 }}><b>Voting is open.</b> Tap a grade under each player. Once five fans grade a player, the <b className="gold">fan grade</b> shows next to the Lab&apos;s. Send this to a friend and help get it there.</p>
            </>
          ) : (
            <>
              <p style={{ margin: 0, flex: "1 1 280px", fontSize: 16 }}><b>This one is closed.</b> The latest game is still open.</p>
              <Link className="btn btn-g" href="/grades">Grade the latest game →</Link>
            </>
          )}
        </div>
        <div className="grades-layout">
          <div id="board" style={{ minWidth: 0, scrollMarginTop: 80 }}>
            <GradeBoard gameId={game.game_id} rows={g.rows} open={open} jerseys={jerseys} title={`the Raptors ${game.is_home ? "vs" : "at"} ${teamName(game.opponent_abbr)}`} />
          </div>
          <aside className="glass" style={{ padding: 24 }}>
            <h2 style={{ margin: "0 0 14px", fontSize: 22, fontWeight: 800 }}>Past report cards</h2>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {history.map((h) => (
                <Link key={h.game_id} href={gameHref(h)} className={`row hist${h.game_id === game.game_id ? " on" : ""}`} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "12px 10px", textDecoration: "none", color: "var(--ink)" }}>
                  <span><b style={{ color: h.wl === "W" ? "var(--gold)" : "#B9A4F0" }}>{h.wl}</b> {h.is_home ? "vs" : "@"} {h.opponent_abbr} <span className="muted mono" style={{ fontSize: 13 }}>{h.team_pts}–{h.opp_pts}</span></span>
                  <span className="muted mono" style={{ fontSize: 12 }}>{Number(h.voters) >= SHOW_COUNTS_FROM ? `${h.voters} graded` : day(h.game_date).replace(/, \d{4}$/, "")}</span>
                </Link>
              ))}
            </div>
          </aside>
        </div>
        <div style={{ paddingTop: 28 }}><DailyAsk band source="grades" title="Get the next game's grades at 9&nbsp;AM." sub="The score, the Lab's grades and the numbers behind them, the morning after. Every other day, the Raptors news in two minutes." /></div>
        {preview?.graded ? (
          <section style={{ paddingTop: 56 }} aria-labelledby="called-h">
            <div className="sechead" style={{ marginBottom: 18 }}>
              <div>
                <div className="k gold" style={{ marginBottom: 12 }}>From the preview · {preview.graded.hits}/{preview.graded.total}</div>
                <h2 id="called-h" className="h2">Did the Lab <span className="se" style={{ fontSize: "1.1em" }}>call it?</span></h2>
              </div>
              <Link href={`/preview/${preview.game_date}`} className="btn btn-o" style={{ minHeight: 48, padding: "0 22px" }}>Read the preview →</Link>
            </div>
            <div className="row-fill" style={{ "--min": "260px", gap: 14 } as React.CSSProperties}>
              {(preview.picks as any[]).map((p) => {
                const r = (preview.graded.results as any[]).find((x) => x.id === p.id);
                const big = p.line == null ? (p.call === "yes" ? "YES" : "NO") : `${p.call === "over" ? "OVER" : "UNDER"} ${p.line}`;
                return (
                  <div key={p.id} className="glass" style={{ padding: 20, borderRadius: 20, display: "flex", flexDirection: "column", gap: 6, ...(r?.hit ? { borderColor: "rgba(217,184,120,.55)" } : {}) }}>
                    <span className="k muted" style={{ fontSize: 10.5 }}>{p.label}</span>
                    <span className="mono" style={{ fontSize: 22, color: "var(--gold)" }}>{big}</span>
                    <span style={{ fontWeight: 700 }}>{r?.hit == null ? "Void" : r.hit ? "Called it" : "Missed"} <span className="mono muted" style={{ fontWeight: 400, fontSize: 13 }}>· actual {r?.actual ?? "–"}</span></span>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}
        {clips.length ? (
          <section style={{ paddingTop: 72 }} aria-labelledby="plays-h">
            <div className="k gold" style={{ marginBottom: 12 }}>The tape</div>
            <h2 id="plays-h" className="h2" style={{ marginBottom: 8 }}>The plays behind <span className="se" style={{ fontSize: "1.1em" }}>the grades</span></h2>
            <p className="soft" style={{ margin: "0 0 28px", maxWidth: "36em" }}>Official clips from this game, filed under the player. Tap to watch, then decide if the Lab got it right.</p>
            {/* One even grid of clips, each filed under its player with his Lab grade: no one-clip rows. */}
            <FillGrid max={4} gap={18}>
              {(g.rows as any[]).flatMap((r) => clips.filter((c) => c.players?.[0] === r.full_name).map((c) => (
                <div key={c.id} style={{ display: "grid", gap: 10, minWidth: 0, alignContent: "start" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <GradeBadge g={r.lab} kind="lab" size={34} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.full_name}</div>
                      <div className="mono muted" style={{ fontSize: 12 }}>{r.pts} PTS · {r.reb} REB · {r.ast} AST</div>
                    </div>
                  </div>
                  <ClipCard c={c} width="100%" />
                </div>
              )))}
              {(() => {
                const named = new Set((g.rows as any[]).map((r) => r.full_name));
                return clips.filter((c) => !c.players?.length || !named.has(c.players[0])).map((c) => (
                  <div key={c.id} style={{ display: "grid", gap: 10, minWidth: 0, alignContent: "start" }}>
                    <div style={{ fontWeight: 700, fontSize: 16, minHeight: 34, display: "flex", alignItems: "center" }}>Team plays &amp; pressers</div>
                    <ClipCard c={c} width="100%" />
                  </div>
                ));
              })()}
            </FillGrid>
          </section>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
