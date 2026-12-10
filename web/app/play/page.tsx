/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import QuickPicks, { MyPickRecord } from "@/components/QuickPicks";
import { getPickSlates, toSlate, type PickSlate } from "@/lib/picks";
import { getNextGame } from "@/lib/feeds";
import Link from "next/link";
import { admin } from "@/lib/ingest";
import { authConfigured, getMember } from "@/lib/auth";
import { nextSlate } from "@/lib/play";
import { SHOW_BOARD_FROM } from "@/lib/counts";
import { sharePreview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Lab vs You · Raptors picks · Purple Dinos",
  description: "Three calls every Raptors game. Make yours, see if you beat the Lab. Free, no sign-in needed.",
  alternates: { canonical: "/play" }, ...sharePreview("Lab vs You: beat the Lab’s Raptors calls", "Three calls every Raptors game. Make yours, see if you beat the Lab.", "/opengraph-image"),
};


export default async function PlayPage() {
  const db = admin();
  const [member, slate, { data: board }, { data: lab }, slates, { data: past }, nextGame] = await Promise.all([
    getMember(), nextSlate(db),
    db.from("v_play_board").select("*").limit(200),
    db.from("v_lab_record").select("*").maybeSingle(),
    getPickSlates(db).catch(() => ({ next: null, last: null })),
    db.from("v_previews").select("game_date, opponent, is_home, tip, picks, graded").not("graded", "is", null).order("game_date", { ascending: false }).limit(6),
    getNextGame().catch(() => null),
  ]);
  // The Lab's receipts: every graded slate, newest first, with what actually happened.
  const receipts = ((past as any[]) ?? []).map(toSlate).filter(Boolean) as PickSlate[];
  const labPct = lab?.total ? Math.round((100 * lab.hits) / lab.total) : null;
  let mine: any[] = [], myRec: { hits: number; total: number } | null = null;
  if (member) {
    const [{ data: p }, { data: r }] = await Promise.all([
      slate ? db.from("fan_picks").select("pick_id, call").eq("x_user_id", member.x_user_id).eq("game_date", slate.game_date) : Promise.resolve({ data: [] }),
      db.from("v_fan_pick_results").select("hit").eq("x_user_id", member.x_user_id).eq("graded", true),
    ]);
    mine = (p as any[]) ?? [];
    const rows = ((r as any[]) ?? []).filter((x) => x.hit !== null);
    myRec = { hits: rows.filter((x) => x.hit).length, total: rows.length };
  }
  const ranked = ((board as any[]) ?? []).filter((b) => b.total >= 3).map((b) => ({ ...b, pct: b.hits / b.total })).sort((a, b) => b.hits - a.hits || b.pct - a.pct).slice(0, 25);
  const seed = member ? Object.fromEntries(mine.map((x) => [String(x.pick_id), String(x.call)])) : undefined;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="play" />
      <main className="wrap" style={{ paddingTop: 56 }}>
        <div className="play-top">
          <section className="pt-title">
            <div className="k gold" style={{ marginBottom: 14 }}>Three calls a game</div>
            <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(52px,8vw,112px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>Lab <span className="se" style={{ fontSize: "1.04em" }}>vs</span> You</h1>
            <p className="soft" style={{ margin: "22px 0 0", maxWidth: "32em", fontSize: 19 }}>
              Before every game the Lab makes three calls from the numbers. You see them, you pick your side. After the final we grade both of you.
            </p>
          </section>

          <section className="pt-more" aria-label="How it works">
            <div className="play-score" aria-label="Season records">
              <div>
                <span className="k" style={{ fontSize: 10.5, color: "#B9A4F0" }}>The Lab this season</span>
                <span className="mono play-big">{lab?.total ? `${lab.hits}–${lab.total - lab.hits}` : "0–0"}</span>
                <span className="muted" style={{ fontSize: 13 }}>{labPct != null ? `${labPct}% of its calls right` : "First calls go up with the next preview"}</span>
              </div>
              <div>
                <span className="k gold" style={{ fontSize: 10.5 }}>You</span>
                {myRec?.total ? (
                  <><span className="mono play-big gold">{myRec.hits}–{myRec.total - myRec.hits}</span><span className="muted" style={{ fontSize: 13 }}>on the season board</span></>
                ) : <MyPickRecord />}
              </div>
            </div>

            <ol className="play-how">
              <li><b>The Lab calls it.</b> <span className="soft">Three calls in every game preview, each with the numbers behind it.</span></li>
              <li><b>You pick a side.</b> <span className="soft">Agree or go against it. No sign-in, and picks lock at tip-off.</span></li>
              <li><b>We grade it after the final.</b> <span className="soft">Your score shows next to the Lab&apos;s, here and on the home page.</span></li>
            </ol>
            {member ? <form action="/api/auth/logout" method="post" className="chip" style={{ margin: "18px 0 0" }}>Signed in as {member.kind === "email" ? member.display_name : `@${member.handle}`} · <button type="submit" style={{ background: "none", border: 0, color: "var(--gold)", cursor: "pointer", font: "inherit", padding: 0 }}>sign out</button></form> : null}
          </section>

          <section className="pt-picks" aria-label="Tonight's picks">
            {slate ? (
              <>
                <QuickPicks next={toSlate(slate)} last={slates.last} where="play" seed={seed} showBoardLink={false} />
                <p className="muted" style={{ fontSize: 13.5, margin: "12px 0 0" }}>
                  The full case for each call is in the <Link className="ul" href={`/preview/${slate.game_date}`}>game preview</Link>. Pushes and players who sit don&apos;t count.
                </p>
              </>
            ) : (
              <div style={{ display: "grid", gap: 16 }}>
                {slates.last ? <QuickPicks next={null} last={slates.last} where="play" showBoardLink={false} /> : null}
                <div className="glass" style={{ padding: "22px 24px", borderRadius: 22, display: "grid", gap: 10 }}>
                  <span className="k gold" style={{ fontSize: 11 }}>Next slate</span>
                  {nextGame ? (
                    <span style={{ fontWeight: 800, fontSize: 24, letterSpacing: "-.02em" }}>
                      Raptors {nextGame.isHome ? "vs" : "at"} {nextGame.opponent} · {new Date(nextGame.tipISO).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "long", hour: "numeric", minute: "2-digit" })} ET
                    </span>
                  ) : null}
                  <p className="soft" style={{ margin: 0 }}>The Lab&apos;s three calls go up with the game preview, usually the morning of the game. Come back then and pick your side.</p>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                    <Link className="btn btn-g sm" href="/raptordle">Play today&apos;s Raptordle</Link>
                    <Link className="btn btn-o sm" href="/grades">Grade the last game</Link>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {receipts.length ? (
          <section className="sec" aria-labelledby="receipts-h">
            <div className="sechead" style={{ marginBottom: 18 }}>
              <div><div className="k gold" style={{ marginBottom: 12 }}>Every call, graded</div><h2 id="receipts-h" className="h2">The Lab&apos;s <span className="se" style={{ fontSize: "1.1em" }}>receipts</span></h2></div>
            </div>
            <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(min(320px,100%), 1fr))" }}>
              {receipts.map((g) => (
                <article key={g.game_date} className="glass" style={{ padding: "18px 20px", borderRadius: 20, display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                    <Link className="ul" href={`/preview/${g.game_date}`} style={{ fontWeight: 800, color: "var(--ink)" }}>{g.is_home ? "vs" : "at"} {g.opponent}</Link>
                    <span className="k muted" style={{ fontSize: 10.5 }}>{new Date(g.game_date + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric" })}</span>
                  </div>
                  <span className="mono" style={{ fontSize: 30, lineHeight: 1, color: g.graded && g.graded.hits * 2 > g.graded.total ? "var(--gold)" : "var(--ink)" }}>{g.graded?.hits}/{g.graded?.total}</span>
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
                    {g.picks.map((p) => {
                      const r = g.graded?.results.find((x) => x.id === p.id);
                      return (
                        <li key={p.id} style={{ fontSize: 14, display: "flex", gap: 8 }}>
                          <span aria-label={r?.hit == null ? "void" : r.hit ? "right" : "wrong"} style={{ width: 16, flex: "none", color: r?.hit ? "var(--gold)" : "var(--muted)" }}>{r?.hit == null ? "–" : r.hit ? "✓" : "✗"}</span>
                          <span><span className="soft">{p.label}{p.line != null ? ` ${p.line}` : ""}:</span> <b>{p.line != null ? p.lab.toUpperCase() : p.lab === "yes" ? "YES" : "NO"}</b>{r?.actual != null ? <span className="muted"> · actual {r.actual}</span> : null}</span>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="sec" aria-labelledby="board-h">
          <h2 id="board-h" className="h2" style={{ marginBottom: 18 }}>The season <span className="se" style={{ fontSize: "1.1em" }}>board</span></h2>
          {ranked.length >= SHOW_BOARD_FROM ? (
            <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8, maxWidth: 640 }}>
              {ranked.map((r, i) => (
                <li key={r.handle} className="glass" style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 16px", borderRadius: 16 }}>
                  <span className="k gold" style={{ width: 26 }}>{i + 1}</span>
                  {r.avatar_url ? <img src={r.avatar_url} alt="" width={32} height={32} style={{ borderRadius: "50%" }} /> : null}
                  {r.kind === "email" ? <span style={{ flex: 1, fontWeight: 700 }}>{r.display_name}</span> : <a href={`https://x.com/${r.handle}`} target="_blank" rel="noopener" style={{ flex: 1, fontWeight: 700 }}>@{r.handle}</a>}
                  <span className="mono">{r.hits}–{r.total - r.hits}</span>
                  {lab?.total ? <span className="k" style={{ fontSize: 11, color: r.pct > lab.hits / lab.total ? "var(--gold)" : "var(--muted)" }}>{r.pct > lab.hits / lab.total ? "beating the Lab" : ""}</span> : null}
                </li>
              ))}
            </ol>
          ) : (
            <div className="glass" style={{ padding: "20px 22px", borderRadius: 20, maxWidth: 640, display: "grid", gap: 10 }}>
              <p className="soft" style={{ margin: 0 }}>The board is open. It ranks everyone with three or more graded picks, and it shows once five people are on it. {lab?.total ? `To top it, beat the Lab's ${lab.hits}–${lab.total - lab.hits}.` : ""}</p>
              {!member && authConfigured() ? <p className="soft" style={{ margin: 0 }}>Picks already count on this device. To put your name on the board, <a className="ul gold" href="/api/auth/x/login?next=/play">sign in with X</a>. We only read your handle and avatar.</p> : null}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
