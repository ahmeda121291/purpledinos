/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import Link from "next/link";
import MarginChart from "./MarginChart";
import Tip from "./Tip";
import { ShareActions } from "./ShareCard";
import { ordinal, type Team } from "@/lib/teamPulse";

const WIN = "#C8922E", LOSS = "#7F62D9";
const sign = (n: number, d = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(d)}`;
const pct = (w: number, l: number) => (w + l ? Math.round((w / (w + l)) * 1000) / 10 : 0);

function Tile({ k, v, sub, tone }: { k: string; v: string; sub?: string; tone?: "gold" | "lilac" }) {
  return (
    <div className="glass" style={{ padding: "18px 20px", borderRadius: 22, display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
      <span className="k muted" style={{ fontSize: 11 }}>{k}</span>
      <span className="mono" style={{ fontSize: "clamp(30px,4vw,44px)", lineHeight: 1, color: tone === "gold" ? "var(--gold)" : tone === "lilac" ? "#B9A4F0" : "var(--ink)" }}>{v}</span>
      {sub ? <span className="soft" style={{ fontSize: 13.5 }}>{sub}</span> : null}
    </div>
  );
}

function PowerRow({ t, max }: { t: Team; max: number }) {
  const me = t.abbr === "TOR";
  const w = Math.min(50, (Math.abs(t.power) / max) * 50);
  return (
    <li title={`${t.name}: power score ${sign(t.power)} · ${t.wins}-${t.losses} · last 10 ${t.l10.w}-${t.l10.l}`} style={{ display: "grid", gridTemplateColumns: "30px 24px minmax(0,1fr) 64px minmax(90px,1.3fr)", alignItems: "center", gap: 10, padding: "7px 10px", borderRadius: 12, background: me ? "rgba(107,63,212,.28)" : "transparent", border: me ? "1px solid rgba(185,164,240,.5)" : "1px solid transparent" }}>
      <span className="mono muted" style={{ fontSize: 13 }}>{t.powerRank}</span>
      {t.logo ? <img src={t.logo} alt="" width={22} height={22} loading="lazy" /> : <span />}
      <span style={{ fontWeight: me ? 800 : 600, fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.short} <span className="mono muted" style={{ fontSize: 12, fontWeight: 400 }}>{t.wins}-{t.losses}</span></span>
      <span className="mono" style={{ fontSize: 13, textAlign: "right" }}>{sign(t.power)}</span>
      <span aria-hidden="true" style={{ position: "relative", height: 10, display: "block" }}>
        <span style={{ position: "absolute", left: "50%", top: -3, bottom: -3, width: 1, background: "rgba(243,238,230,.25)" }} />
        <span style={{ position: "absolute", top: 1, height: 8, borderRadius: t.power >= 0 ? "0 4px 4px 0" : "4px 0 0 4px", background: t.power >= 0 ? WIN : LOSS, left: t.power >= 0 ? "50%" : `${50 - w}%`, width: `${w}%` }} />
      </span>
    </li>
  );
}

// Every card can go to X as an image (rendered by /api/pulse-card/[kind]).
function Share({ kind, text }: { kind: string; text: string }) {
  return (
    <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid rgba(243,238,230,.08)" }}>
      <ShareActions compact src={`/api/pulse-card/${kind}`} filename={`raptors-${kind}.png`} text={text} url="https://www.purpledinos.ca/stats-lab" />
    </div>
  );
}

export default function TeamPulse({ p }: { p: any }) {
  const { tor, ranks, series, ups, downs, splits, east, teams, ahead, sp, l10 } = p;
  if (!tor && !sp) return null;
  const max = Math.max(1, ...teams.map((t: Team) => Math.abs(t.power)));
  const power = [...teams].sort((a: Team, b: Team) => a.powerRank - b.powerRank);
  const torIdx = power.findIndex((t: Team) => t.abbr === "TOR");
  const top = power.slice(0, 8);
  const around = torIdx >= 8 ? power.slice(Math.max(8, torIdx - 2), torIdx + 3) : [];
  const seedIdx = east.findIndex((t: Team) => t.abbr === "TOR");
  const eastWin = east.slice(Math.max(0, seedIdx - 3), seedIdx + 4);
  const lead = east[Math.max(0, seedIdx - 1)];
  const line = (m: any, dir: "up" | "down") => {
    const amt = Math.abs(m.delta).toFixed(1);
    const what: Record<string, string> = {
      ortg: `Scoring ${amt} more points per 100 than their season average`,
      drtg: dir === "up" ? `Allowing ${amt} fewer points per 100` : `Allowing ${amt} more points per 100`,
      ts_pct: dir === "up" ? `Shooting ${amt} points better (true shooting)` : `Shooting ${amt} points worse (true shooting)`,
      tov_pct: dir === "up" ? `Turning it over on ${amt}% fewer possessions` : `Turning it over on ${amt}% more possessions`,
      fg3_pct: dir === "up" ? `Hitting ${amt}% more of their threes` : `Hitting ${amt}% fewer of their threes`,
      fta: dir === "up" ? `Getting to the line ${amt} more times a game` : `Getting to the line ${amt} fewer times a game`,
      oreb: dir === "up" ? `Grabbing ${amt} more offensive boards a game` : `Grabbing ${amt} fewer offensive boards a game`,
    };
    return m.key === "ortg" && dir === "down" ? `Scoring ${amt} fewer points per 100 than their season average` : what[m.key] ?? `${m.label} ${dir === "up" ? "up" : "down"} ${amt}`;
  };
  return (
    <section className="wrap sec" style={{ paddingTop: 72 }} aria-labelledby="pulse-h">
      <div className="sechead">
        <h2 id="pulse-h" className="h2">Team <span className="se" style={{ fontSize: "1.1em" }}>pulse</span></h2>
        <span className="k muted">League table refreshed every 10 min · our numbers update after every game</span>
      </div>

      {tor && ranks ? (
        <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(min(200px,100%),1fr))", marginBottom: 28 }}>
          <Tile k="Record" v={`${tor.wins}–${tor.losses}`} sub={`${ordinal(tor.seed)} in the East${lead && lead.abbr !== "TOR" ? ` · ${((lead.wins - tor.wins + tor.losses - lead.losses) / 2).toFixed(1).replace(".0", "")} back of ${ordinal(lead.seed)}` : ""}`} />
          <Tile k="Power rank" v={`#${ranks.power}`} sub="of 30 · point differential, weighted for recent form" tone="gold" />
          <Tile k="Point differential" v={sign(tor.diff)} sub={`${ordinal(ranks.diff)} in the NBA`} tone={tor.diff >= 0 ? "gold" : "lilac"} />
          <Tile k="Last 10" v={`${tor.l10.w}–${tor.l10.l}`} sub={`Streak: ${tor.streak || "–"}`} />
          <div style={{ gridColumn: "1 / -1", marginTop: -4 }}><ShareActions compact src="/api/pulse-card/overview" filename="raptors-pulse.png" text={`Raptors right now: ${tor.wins}-${tor.losses}, power rank #${ranks.power} 🦖`} url="https://www.purpledinos.ca/stats-lab" /></div>
        </div>
      ) : null}

      {ups.length || downs.length ? (
        <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(min(320px,100%),1fr))", marginBottom: 28 }}>
          {[["What's up", ups, "up"], ["What's down", downs, "down"]].map(([title, list, dir]: any) => (
            <div key={title} className="glass" style={{ padding: "20px 22px", borderRadius: 22 }}>
              <div className="k" style={{ color: dir === "up" ? "var(--gold)" : "#B9A4F0", marginBottom: 10 }}>{dir === "up" ? "▲" : "▼"} {title} · last 10 vs season</div>
              {list.length ? (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
                  {list.map((m: any) => (
                    <li key={m.key} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                      <span style={{ fontSize: 15.5 }}>{line(m, dir)}</span>
                      <span className="mono muted" style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>{m.season.toFixed(1)} → {m.last10.toFixed(1)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="soft" style={{ margin: 0 }}>{dir === "up" ? "Nothing meaningfully better lately." : "Nothing meaningfully worse lately."}</p>}
            </div>
          ))}
          <div style={{ gridColumn: "1 / -1", marginTop: -4 }}><ShareActions compact src="/api/pulse-card/trends" filename="raptors-trends.png" text="Raptors over the last 10: what's up, what's down 🦖" url="https://www.purpledinos.ca/stats-lab" /></div>
        </div>
      ) : null}

      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(min(460px,100%),1fr))", alignItems: "start" }}>
        <div className="glass" style={{ padding: "20px 22px", borderRadius: 22, minWidth: 0 }}>
          <div className="k gold" style={{ marginBottom: 4 }}>Game by game</div>
          <h3 style={{ margin: "0 0 12px", fontSize: 20 }}>Every margin this season</h3>
          <MarginChart games={series} />
          <Share kind="margins" text="Every Raptors margin this season 🦖" />
        </div>

        <div className="glass" style={{ padding: "20px 22px", borderRadius: 22, minWidth: 0 }}>
          <div className="k gold" style={{ marginBottom: 4 }}>Purple Dinos power rankings</div>
          <h3 style={{ margin: "0 0 6px", fontSize: 20 }}>Where the Raptors really rank</h3>
          <p className="muted" style={{ margin: "0 0 12px", fontSize: 13 }}>Point differential per game, nudged by the last 10. Better than the standings at telling who&apos;s actually good.</p>
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 2 }}>
            {top.map((t: Team) => <PowerRow key={t.abbr} t={t} max={max} />)}
            {around.length ? <li aria-hidden="true" className="muted" style={{ textAlign: "center", fontSize: 12 }}>···</li> : null}
            {around.map((t: Team) => <PowerRow key={t.abbr} t={t} max={max} />)}
          </ol>
          <details style={{ marginTop: 8 }}>
            <summary className="k muted" style={{ cursor: "pointer", fontSize: 11 }}>All 30 teams</summary>
            <ol style={{ listStyle: "none", margin: "8px 0 0", padding: 0, display: "grid", gap: 2 }}>{power.map((t: Team) => <PowerRow key={t.abbr} t={t} max={max} />)}</ol>
          </details>
          <Share kind="power" text={`Purple Dinos power rankings: Raptors at #${tor?.powerRank ?? "?"} 🦖`} />
        </div>
      </div>

      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(min(320px,100%),1fr))", marginTop: 14, alignItems: "start" }}>
        {ranks && tor ? (
          <div className="glass" style={{ padding: "20px 22px", borderRadius: 22 }}>
            <div className="k gold" style={{ marginBottom: 12 }}>League ranks</div>
            {[
              ["Points scored", `${tor.ppg.toFixed(1)} a game`, ranks.ppg],
              ["Points allowed", `${tor.oppg.toFixed(1)} a game`, ranks.oppg],
              ["Point differential", sign(tor.diff), ranks.diff],
              ["Win percentage", `.${String(Math.round(tor.pct * 1000)).padStart(3, "0")}`, ranks.record],
            ].map(([label, val, r]: any) => (
              <div key={label} style={{ display: "grid", gridTemplateColumns: "1fr auto 48px", gap: 12, alignItems: "center", padding: "9px 0", borderTop: "1px solid rgba(243,238,230,.08)" }}>
                <span>{label}</span><span className="mono soft" style={{ fontSize: 13.5 }}>{val}</span>
                <span className="mono" style={{ textAlign: "right", color: r <= 10 ? "var(--gold)" : r >= 21 ? "#B9A4F0" : "var(--ink)" }}>{ordinal(r)}</span>
              </div>
            ))}
            {sp && l10 ? (
              <p className="muted" style={{ margin: "12px 0 0", fontSize: 13 }}>
                Per 100 possessions: offence {Number(sp.ortg).toFixed(1)}<Tip term="ortg" />, defence {Number(sp.drtg).toFixed(1)}<Tip term="drtg" />, net {sign(Number(sp.net))}<Tip term="net" /> this season ({sign(Number(l10.net))} over the last 10).
              </p>
            ) : null}
            <Share kind="ranks" text="Where the Raptors rank in the NBA 🦖" />
          </div>
        ) : null}

        {eastWin.length ? (
          <div className="glass" style={{ padding: "20px 22px", borderRadius: 22 }}>
            <div className="k gold" style={{ marginBottom: 12 }}>The East race</div>
            <table className="t" style={{ width: "100%" }}>
              <thead><tr><th>#</th><th>Team</th><th>W-L</th><th>L10</th><th>Diff</th></tr></thead>
              <tbody>
                {eastWin.map((t: Team) => (
                  <tr key={t.abbr} style={t.abbr === "TOR" ? { background: "rgba(107,63,212,.28)" } : undefined}>
                    <td>{t.seed}</td><td style={{ fontWeight: t.abbr === "TOR" ? 800 : 500 }}>{t.short}</td><td>{t.wins}-{t.losses}</td><td>{t.l10.w}-{t.l10.l}</td><td>{sign(t.diff)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted" style={{ margin: "10px 0 0", fontSize: 12.5 }}>Seeds 1–6 make the playoffs, 7–10 the play-in.</p>
            <Share kind="east" text="The East race 🦖" />
          </div>
        ) : null}

        {splits.length ? (
          <div className="glass" style={{ padding: "20px 22px", borderRadius: 22 }}>
            <div className="k gold" style={{ marginBottom: 12 }}>Splits</div>
            {splits.map((s: any) => {
              const v = pct(s.w, s.l);
              return (
                <div key={s.label} style={{ padding: "8px 0", borderTop: "1px solid rgba(243,238,230,.08)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}><span>{s.label}</span><span className="mono soft" style={{ fontSize: 13.5 }}>{s.w}–{s.l}</span></div>
                  <div aria-hidden="true" style={{ display: "flex", gap: 2, height: 6 }}>
                    <span style={{ width: `${v}%`, background: WIN, borderRadius: "4px 0 0 4px" }} />
                    <span style={{ flex: 1, background: LOSS, borderRadius: "0 4px 4px 0", opacity: 0.85 }} />
                  </div>
                </div>
              );
            })}
            <Share kind="splits" text="Raptors splits this season 🦖" />
          </div>
        ) : null}

        {ahead ? (
          <div className="glass" style={{ padding: "20px 22px", borderRadius: 22 }}>
            <div className="k gold" style={{ marginBottom: 12 }}>The road ahead · next {ahead.games}</div>
            <div className="mono" style={{ fontSize: 36, lineHeight: 1, color: ahead.oppPct > 0.53 ? "#B9A4F0" : ahead.oppPct < 0.47 ? "var(--gold)" : "var(--ink)" }}>.{String(Math.round(ahead.oppPct * 1000)).padStart(3, "0")}</div>
            <p className="soft" style={{ margin: "6px 0 12px", fontSize: 14 }}>Opponents&apos; combined win rate · {ahead.oppPct > 0.53 ? "a tough stretch" : ahead.oppPct < 0.47 ? "a soft stretch" : "about average"} · {ahead.home} at home</p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {ahead.list.map((g: any, i: number) => (
                <span key={i} className="chip mono" style={{ fontSize: 12, borderColor: g.pct != null && g.pct > 0.5 ? "rgba(185,164,240,.55)" : "rgba(217,184,120,.4)" }} title={g.pct != null ? `${g.opp} win rate .${String(Math.round(g.pct * 1000)).padStart(3, "0")}` : g.opp}>{g.home ? "vs" : "@"} {g.opp}</span>
              ))}
            </div>
            <Link href="/schedule" className="k gold" style={{ display: "inline-block", marginTop: 12, fontSize: 11 }}>Full schedule →</Link>
            <Share kind="ahead" text="The Raptors' next 10 🦖" />
          </div>
        ) : null}
      </div>
    </section>
  );
}
