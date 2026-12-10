/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import Countdown from "./Countdown";
import { playerHref } from "@/lib/slug";
import { ShareActions, ShareKit } from "./ShareCard";
import { availableCards, shareText, PREVIEW_CARD_NAMES, type PreviewCardKind } from "@/lib/previewCards";
import { oneBig } from "@/lib/oneNumber";
import { PickRow } from "./QuickPicks";
import { toSlate, type PickSlate } from "@/lib/picks";

const when = (iso: string) => new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).replace(/\./g, "");
const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }).replace(/\./g, "");

function Bar({ v, max, gold }: { v: number; max: number; gold?: boolean }) {
  return (
    <div style={{ height: 8, borderRadius: 4, background: "rgba(243,238,230,.08)", display: "flex" }}>
      <div style={{ width: `${Math.max(4, Math.min(100, (v / max) * 100))}%`, borderRadius: 4, background: gold ? "linear-gradient(90deg,#6B3FD4,#D9B878)" : "rgba(155,123,234,.55)" }} />
    </div>
  );
}

function Form({ team, games }: { team: string; games: any[] }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <span className="mono" style={{ width: 44, fontSize: 13, color: "var(--soft)" }}>{team}</span>
      <div style={{ display: "flex", gap: 6 }}>
        {games.slice(0, 5).map((g, i) => (
          <span key={i} title={`${g.result} ${g.where} ${g.opp} ${g.score}`} className="mono" style={{ width: 30, height: 30, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, background: g.result === "W" ? "rgba(217,184,120,.18)" : "rgba(243,238,230,.06)", color: g.result === "W" ? "var(--gold)" : "var(--muted)", border: `1px solid ${g.result === "W" ? "rgba(217,184,120,.45)" : "rgba(243,238,230,.12)"}` }}>{g.result}</span>
        ))}
      </div>
    </div>
  );
}

function Call({ p, res, slate }: { p: any; res?: any; slate?: PickSlate | null }) {
  const big = p.line == null ? (p.call === "yes" ? "YES" : "NO") : `${p.call === "over" ? "OVER" : "UNDER"} ${p.line}`;
  const graded = res && res.hit !== null && res.hit !== undefined;
  return (
    <article className="glass" style={{ padding: 24, borderRadius: 24, display: "flex", flexDirection: "column", gap: 10, position: "relative", ...(graded ? { borderColor: res.hit ? "rgba(217,184,120,.55)" : "rgba(243,238,230,.12)" } : {}) }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <span className="k muted" style={{ fontSize: 11 }}>{p.label}</span>
        {graded ? (
          <span className="k" style={{ padding: "5px 10px", borderRadius: 999, fontSize: 10.5, background: res.hit ? "var(--gold)" : "rgba(243,238,230,.08)", color: res.hit ? "#0B0A0F" : "var(--muted)" }}>{res.hit ? "Called it" : "Missed"} · {res.actual}</span>
        ) : res && res.hit === null ? <span className="k muted" style={{ fontSize: 10.5 }}>Void · didn&apos;t play</span> : null}
      </div>
      <div className="mono" style={{ fontSize: 34, fontWeight: 600, color: "var(--gold)", letterSpacing: "-.02em", lineHeight: 1 }}>{big}</div>
      <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: "-.015em" }}>{p.text}</div>
      {p.why ? <p className="soft" style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>{p.why}</p> : null}
      {slate ? (() => { const item = slate.picks.find((x) => x.id === String(p.id)); return item ? <div style={{ marginTop: "auto" }}><PickRow slate={slate} p={item} /></div> : null; })() : null}
    </article>
  );
}

export default function PreviewView({ pv }: { pv: any }) {
  const f = pv.facts, c = pv.content, g = f.game;
  const opp = g.opponent;
  const graded = pv.graded;
  const slate = toSlate(pv);
  const resById = new Map(((graded?.results as any[]) ?? []).map((r) => [r.id, r]));
  const torForm = (f.last5 as any[]).find((t) => t.team === "TOR")?.games ?? [];
  const oppForm = (f.last5 as any[]).find((t) => t.team !== "TOR")?.games ?? [];
  const oppTag = (f.last5 as any[]).find((t) => t.team !== "TOR")?.team ?? g.opponent_abbr;
  const win = f.espn_win_probability_raptors;
  const on = c.one_number;
  const upcoming = Date.parse(g.tip) > Date.now();
  const inj = (f.injuries as any[]) ?? [];
  const pageUrl = `https://www.purpledinos.ca/preview/${pv.game_date}`;
  const oppSlug = String(opp).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const card = (k: PreviewCardKind) => ({
    kind: k, name: PREVIEW_CARD_NAMES[k], url: pageUrl, text: shareText(k, pv),
    src: `/api/preview-card/${pv.game_date}/${k}?v=${encodeURIComponent(String(pv.updated_at ?? ""))}`,
    filename: `raptors-${oppSlug}-${k}-${pv.game_date}.png`,
  });
  const kit = availableCards(pv).map(card);
  const share = (k: PreviewCardKind) => { const c = card(k); return <div style={{ marginTop: 8 }}><ShareActions src={c.src} filename={c.filename} text={c.text} url={c.url} compact /></div>; };

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Article", headline: c.headline, description: c.dek, datePublished: pv.updated_at, dateModified: pv.updated_at, inLanguage: "en-CA", author: { "@type": "Organization", name: "Purple Dinos", url: "https://www.purpledinos.ca" }, publisher: { "@id": "https://www.purpledinos.ca/#org" }, mainEntityOfPage: `https://www.purpledinos.ca/preview/${pv.game_date}`, about: { "@id": "#game" } },
      { "@type": "SportsEvent", "@id": "#game", name: `${g.home ? `${opp} at Raptors` : `Raptors at ${opp}`}`, startDate: g.tip, sport: "Basketball", eventStatus: "https://schema.org/EventScheduled",
        location: g.venue ? { "@type": "Place", name: g.venue } : undefined,
        homeTeam: { "@type": "SportsTeam", name: g.home ? "Toronto Raptors" : opp }, awayTeam: { "@type": "SportsTeam", name: g.home ? opp : "Toronto Raptors" } },
    ],
  };
  return (
    <main className="wrap" style={{ paddingTop: 64, position: "relative" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -240, top: -200, width: 680, height: 680, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.34), rgba(107,63,212,0) 65%)", pointerEvents: "none" }} />
      <div style={{ position: "relative" }}>
        <div className="rise" style={{ display: "flex", alignItems: "center", gap: "8px 14px", flexWrap: "wrap", marginBottom: 14 }}>
          <span className="k gold">Game preview · {when(g.tip)} ET{g.venue ? ` · ${g.venue}` : ""}{g.tv ? ` · ${g.tv}` : ""}</span>
          {upcoming ? <span className="k" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 12px", borderRadius: 999, border: "1px solid rgba(217,184,120,.4)", background: "rgba(217,184,120,.07)", fontSize: 11 }}>Tip-off in <span style={{ fontSize: 14, letterSpacing: 0 }}><Countdown tipISO={g.tip} compact /></span></span> : null}
        </div>
        <h1 className="rise" style={{ margin: 0, fontWeight: 800, fontSize: "clamp(48px,7.4vw,108px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>
          Raptors <span className="se" style={{ fontSize: "1.02em" }}>{g.home ? "vs" : "at"} {opp}</span>
        </h1>
        <p className="rise" style={{ margin: "26px 0 0", maxWidth: "26em", fontSize: "clamp(22px,2.4vw,30px)", fontWeight: 700, letterSpacing: "-.02em", lineHeight: 1.2 }}>{c.headline}</p>
        {c.dek ? <p className="soft rise" style={{ margin: "12px 0 0", maxWidth: "38em", fontSize: 18 }}>{c.dek}</p> : null}
      </div>

      {kit.length ? (
        <section aria-labelledby="kit-h" style={{ marginTop: 48, position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, flexWrap: "wrap", marginBottom: 16 }}>
            <h2 id="kit-h" style={{ margin: 0, fontWeight: 800, fontSize: 24, letterSpacing: "-.02em" }}>Share the <span className="se" style={{ fontSize: "1.15em" }}>preview</span></h2>
            <span className="k muted" style={{ fontSize: 11 }}>Post it before tip-off</span>
          </div>
          <ShareKit cards={kit} />
        </section>
      ) : null}

      {/* The one number + matchup board */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))", gap: 20, marginTop: 56, position: "relative" }}>
        {on ? (
          <article className="glass" style={{ padding: "30px 30px 28px", borderRadius: 28, borderColor: "rgba(217,184,120,.4)", display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="k gold">The one number</span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 16, flexWrap: "wrap" }}>
              <span className="mono" style={{ fontSize: "clamp(72px,9vw,120px)", lineHeight: 0.9, color: "var(--gold)", letterSpacing: "-.04em" }}>{oneBig(on)}</span>
              <span style={{ fontWeight: 800, fontSize: 24, letterSpacing: "-.02em", maxWidth: "11em" }}>{on.label}</span>
            </div>
            {on.why ? <p className="soft" style={{ margin: 0, fontSize: 17, lineHeight: 1.5 }}>{on.why}</p> : null}
            {on.them != null && on.league ? (
              <div style={{ display: "grid", gap: 10, marginTop: 6 }}>
                {[[`${opp}`, on.them, true], ["Raptors allow / commit", on.us, false], ["League average", on.league, false]].map(([l, v, gld]: any) => (
                  <div key={l} style={{ display: "grid", gridTemplateColumns: "150px 1fr 56px", alignItems: "center", gap: 12 }}>
                    <span className="mono muted" style={{ fontSize: 12 }}>{l}</span>
                    <Bar v={Number(v)} max={Math.max(on.them, on.us, on.league) * 1.15} gold={gld} />
                    <span className="mono" style={{ fontSize: 14, textAlign: "right" }}>{v}</span>
                  </div>
                ))}
                <span className="mono muted" style={{ fontSize: 11 }}>{on.unit}</span>
              </div>
            ) : null}
            {share("number")}
          </article>
        ) : null}

        <article className="glass" style={{ padding: 30, borderRadius: 28, display: "flex", flexDirection: "column", gap: 22 }}>
          {win != null && !Number.isNaN(win) ? (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <span className="k muted">ESPN matchup predictor</span>
                <span className="mono" style={{ fontSize: 13 }}><span className="gold">TOR {win}%</span> · {oppTag} {(100 - win).toFixed(1)}%</span>
              </div>
              <div style={{ display: "flex", height: 14, borderRadius: 8, overflow: "hidden", background: "rgba(243,238,230,.08)" }}>
                <div style={{ width: `${win}%`, background: "linear-gradient(90deg,#6B3FD4,#D9B878)" }} />
              </div>
            </div>
          ) : null}
          <div style={{ display: "grid", gap: 12 }}>
            <span className="k muted">Last five</span>
            <Form team="TOR" games={torForm} />
            <Form team={oppTag} games={oppForm} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            {[["Raptors", f.raptors.record, f.raptors.ppg, f.raptors.allowed_ppg], [opp, f.opponent.record, f.opponent.ppg, f.opponent.allowed_ppg]].map(([n, rec, pf, pa]) => (
              <div key={n as string} style={{ padding: "14px 16px", borderRadius: 16, border: "1px solid rgba(243,238,230,.1)" }}>
                <div style={{ fontWeight: 700 }}>{n}</div>
                <div className="mono muted" style={{ fontSize: 12.5, marginTop: 4 }}>{rec ?? "–"} · {pf} for · {pa} against</div>
              </div>
            ))}
          </div>
          {f.season_series?.summary ? <div className="mono muted" style={{ fontSize: 12.5 }}>Season series: {f.season_series.summary}</div> : null}
          {share("matchup")}
        </article>
      </section>

      {/* The story */}
      {c.sections?.length ? (
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))", gap: 20, marginTop: 20 }}>
          {(c.sections as any[]).map((s) => (
            <article key={s.title} className="glass" style={{ padding: 26, borderRadius: 24 }}>
              <div className="k gold" style={{ marginBottom: 10 }}>{s.title}</div>
              <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6 }}>{s.body}</p>
            </article>
          ))}
          <div style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <span className="k muted" style={{ fontSize: 11 }}>All three, one image</span>
            {share("things")}
          </div>
        </section>
      ) : null}

      {/* The Lab's calls */}
      <section className="sec" style={{ paddingBottom: 0 }} aria-labelledby="calls-h">
        <div className="sechead" style={{ marginBottom: 22 }}>
          <div>
            <div className="k gold" style={{ marginBottom: 12 }}>{graded ? `Graded · ${graded.hits}/${graded.total}` : "On the record"}</div>
            <h2 id="calls-h" className="h2">The Lab&apos;s <span className="se" style={{ fontSize: "1.1em" }}>three calls</span></h2>
          </div>
          <p className="soft" style={{ margin: 0, maxWidth: "26em" }}>{graded ? "Checked against the box score after the final. No take-backs." : "Pick your side on each call before tip. After the final we find out who was right: you or the Lab."}</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(280px,100%),1fr))", gap: 20 }}>
          {((pv.picks as any[]) ?? []).map((p) => <Call key={p.id} p={p} res={resById.get(p.id)} slate={slate} />)}
        </div>
        {(pv.picks as any[])?.length ? share("calls") : null}
      </section>

      {/* History, milestones, injuries */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))", gap: 20, marginTop: 56 }}>
        <article className="glass" style={{ padding: 26, borderRadius: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <span className="k gold">Since 1995</span>
          <div style={{ display: "flex", gap: 26 }}>
            <div><div className="mono" style={{ fontSize: 34, color: "var(--gold)", whiteSpace: "nowrap" }}>{f.history.all_time}</div><div className="mono muted" style={{ fontSize: 12 }}>all-time vs {opp}</div></div>
            <div><div className="mono" style={{ fontSize: 34, whiteSpace: "nowrap" }}>{f.history.at_home}</div><div className="mono muted" style={{ fontSize: 12 }}>at home</div></div>
          </div>
          {f.history.last_meeting ? <div className="soft" style={{ fontSize: 15 }}>Last time: {f.history.last_meeting.result === "W" ? "won" : "lost"} {f.history.last_meeting.score}, {day(f.history.last_meeting.date)}</div> : null}
          {f.history.best_raptor_game ? (
            <div style={{ fontSize: 15 }}>
              <span className="muted">Best Raptors game vs them: </span>
              <Link href={playerHref(f.history.best_raptor_game.player)} className="gold" style={{ textDecoration: "none", fontWeight: 700 }}>{f.history.best_raptor_game.player}</Link>
              <span className="soft">, {f.history.best_raptor_game.line} ({day(f.history.best_raptor_game.date)})</span>
            </div>
          ) : null}
        </article>

        <article className="glass" style={{ padding: 26, borderRadius: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <span className="k gold">Milestones in play</span>
          {(f.milestones as any[]).length ? (f.milestones as any[]).map((m) => (
            <div key={m.player + m.stat} style={{ fontSize: 15.5, lineHeight: 1.45 }}>
              <Link href={playerHref(m.player)} style={{ color: "var(--ink)", fontWeight: 700, textDecoration: "none" }}>{m.player}</Link>
              <span className="soft"> needs <span className="gold mono">{m.needs}</span> {m.stat} to pass {m.to_pass} for #{m.for_rank} all-time.</span>
            </div>
          )) : <p className="muted" style={{ margin: 0 }}>No franchise marks within reach tonight.</p>}
        </article>

        <article className="glass" style={{ padding: 26, borderRadius: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <span className="k gold">Injury report</span>
          {inj.length ? inj.map((t) => (
            <div key={t.team}>
              <div className="mono muted" style={{ fontSize: 12, marginBottom: 4 }}>{t.team}</div>
              {t.players.length ? t.players.map((p: any) => <div key={p.name} style={{ fontSize: 15 }}>{p.name} <span className="muted">· {p.status}</span></div>) : <div className="muted" style={{ fontSize: 15 }}>Nobody listed</div>}
            </div>
          )) : <p className="muted" style={{ margin: 0 }}>No report yet.</p>}
        </article>
      </section>

      {/* The room */}
      {(f.room as any[])?.length ? (
        <section className="sec" aria-labelledby="room-h">
          <div className="k gold" style={{ marginBottom: 12 }}>The room</div>
          <h2 id="room-h" className="h2" style={{ marginBottom: 14 }}>What the beat <span className="se" style={{ fontSize: "1.1em" }}>is saying</span></h2>
          {c.room ? <p className="soft" style={{ margin: "0 0 24px", maxWidth: "40em", fontSize: 18 }}>{c.room}</p> : null}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(320px,100%),1fr))", gap: 14 }}>
            {(f.room as any[]).map((p) => (
              <a key={p.id} href={`https://x.com/${p.handle}/status/${p.id}`} target="_blank" rel="noopener" className="glass row" style={{ padding: 18, borderRadius: 18, textDecoration: "none", color: "var(--ink)", display: "flex", flexDirection: "column", gap: 8 }}>
                <span className="mono muted" style={{ fontSize: 12 }}>{p.name} · @{p.handle}</span>
                <span style={{ fontSize: 15, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical" as any, overflow: "hidden" }}>{p.text}</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}

      <p className="mono muted" style={{ margin: "40px 0 0", fontSize: 12, maxWidth: "60em" }}>
        Written by the Lab from our database and ESPN&apos;s pregame data. Every number on this page comes straight from the data; anything we couldn&apos;t back up was cut before publishing.
      </p>
    </main>
  );
}
