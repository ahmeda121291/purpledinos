/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import PlayPicks from "@/components/PlayPicks";
import { admin } from "@/lib/ingest";
import { authConfigured, getMember } from "@/lib/auth";
import { nextSlate, optionsFor, promptFor } from "@/lib/play";
import { SHOW_BOARD_FROM } from "@/lib/counts";
import { sharePreview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Lab vs You · Raptors picks · Purple Dinos",
  description: "Three calls every Raptors game. Make yours, see if you beat the Lab. Free, sign in with X.",
  alternates: { canonical: "/play" }, ...sharePreview("Lab vs You: beat the Lab’s Raptors calls", "Three calls every Raptors game. Make yours, see if you beat the Lab.", "/opengraph-image"),
};

const tipText = (iso: string) => new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", hour: "numeric", minute: "2-digit" });

export default async function PlayPage() {
  const db = admin();
  const [member, slate, { data: board }, { data: lab }] = await Promise.all([
    getMember(), nextSlate(db),
    db.from("v_play_board").select("*").limit(200),
    db.from("v_lab_record").select("*").maybeSingle(),
  ]);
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
  const picks = slate ? (slate.picks as any[]).slice(0, 3).map((p) => {
    const m = mine.find((x) => x.pick_id === p.id);
    return { id: p.id, prompt: promptFor(p), options: optionsFor(p), mine: m?.call ?? null, lab: m ? p.call : null };
  }) : [];
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="play" />
      <main className="wrap" style={{ paddingTop: 72 }}>
        <div style={{ display: "grid", gap: 40, gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))", alignItems: "start" }}>
          <section>
            <div className="k gold" style={{ marginBottom: 14 }}>Three calls a game</div>
            <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(52px,8vw,112px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>Lab <span className="se" style={{ fontSize: "1.04em" }}>vs</span> You</h1>
            <p className="soft" style={{ margin: "24px 0 0", maxWidth: "32em", fontSize: 19 }}>
              Before every game the Lab makes three calls in the preview. Make yours. We grade everyone after the final buzzer, and the Lab shows its record too.
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 22 }}>
              {lab?.total ? <span className="chip">The Lab this season: {lab.hits}–{lab.total - lab.hits}</span> : null}
              {myRec?.total ? <span className="chip">You: {myRec.hits}–{myRec.total - myRec.hits}</span> : null}
              {member ? <form action="/api/auth/logout" method="post" className="chip" style={{ margin: 0 }}>Signed in as {member.kind === "email" ? member.display_name : `@${member.handle}`} · <button type="submit" style={{ background: "none", border: 0, color: "var(--gold)", cursor: "pointer", font: "inherit", padding: 0 }}>sign out</button></form> : null}
            </div>
          </section>
          <section aria-label="Tonight's picks">
            {slate ? (
              <>
                <div className="k gold" style={{ marginBottom: 12 }}>{slate.is_home ? "vs" : "at"} {slate.opponent} · locks at tip, {tipText(slate.tip)} ET</div>
                <PlayPicks date={slate.game_date} picks={picks} signedIn={Boolean(member)} authOn={authConfigured()} />
                <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>The Lab&apos;s reasoning is in the <a href="/preview">game preview</a>. Pushes and players who sit don&apos;t count.</p>
              </>
            ) : <div className="glass" style={{ padding: 22, borderRadius: 22 }}><p className="soft" style={{ margin: 0 }}>The next slate opens when the game preview goes up, usually the morning of the game.</p></div>}
          </section>
        </div>
        <section className="sec" aria-labelledby="board-h">
          <h2 id="board-h" className="h2" style={{ marginBottom: 18 }}>The <span className="se" style={{ fontSize: "1.1em" }}>board</span></h2>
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
          ) : <p className="soft">The board fills in after a few graded games. Get your picks in.</p>}
        </section>
      </main>
      <Footer />
    </div>
  );
}
