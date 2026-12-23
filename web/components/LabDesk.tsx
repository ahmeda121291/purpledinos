/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import Link from "next/link";
import MarginChart from "./MarginChart";
import { rowSize } from "./FillGrid";
import Tip from "./Tip";
import CopyText from "./CopyText";
import { ShareActions } from "./ShareCard";
import { ordinal, type Team } from "@/lib/teamPulse";
import type { FormRow, Unit } from "@/lib/labDesk";

const TZ = "America/Toronto";
const URL = "https://www.purpledinos.ca/stats-lab";
const sign = (n: number, d = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(d)}`;
const pct3 = (p: number) => `.${String(Math.round(p * 1000)).padStart(3, "0")}`;
const when = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-CA", { timeZone: TZ, weekday: "long", month: "short", day: "numeric" });
  const t = d.toLocaleTimeString("en-CA", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).replace(/\s?([ap])\.?m\.?/i, (_, x) => ` ${x.toUpperCase()}M`);
  return `${day} · ${t} ET`;
};

function Head({ id, k, a, b, note }: { id: string; k: string; a: string; b: string; note?: React.ReactNode }) {
  return (
    <div className="lab-head">
      <div>
        <div className="k gold" style={{ marginBottom: 10 }}>{k}</div>
        <h2 id={id} className="lab-h2">{a} <span className="se">{b}</span></h2>
      </div>
      {note ? <div className="lab-note">{note}</div> : null}
    </div>
  );
}

const Arrow = ({ d, unit = "" }: { d: number; unit?: string }) => (
  <span className="mono" style={{ color: d > 0 ? "var(--gold)" : d < 0 ? "#B9A4F0" : "var(--muted)", whiteSpace: "nowrap" }}>{d > 0 ? "▲" : d < 0 ? "▼" : "·"} {Math.abs(d).toFixed(1)}{unit}</span>
);

function PlayerForm({ f, tag, i = 0, n = 1 }: { f: FormRow; tag?: "up" | "down"; i?: number; n?: number }) {
  return (
    <li className={`lab-player${tag ? " glass lab-formcard" : ""}`} style={{ "--l": rowSize(n, i, 3), "--m": rowSize(n, i, 2), "--s": 1 } as React.CSSProperties}>
      {tag ? <span className="k" style={{ fontSize: 10.5, color: tag === "up" ? "var(--gold)" : "#B9A4F0" }}>{tag === "up" ? "▲ Heating up" : "▼ Cooling off"}</span> : null}
      <div className="lab-player-top">
        <b>{f.name}</b>
        <Arrow d={f.delta} />
      </div>
      <div className="lab-player-stats">
        <span><em className="mono">{f.ptsL5.toFixed(1)}</em><small>pts · season {f.pts.toFixed(1)}</small></span>
        <span><em className="mono">{f.tsL5.toFixed(1)}%</em><small>true shooting · {f.ts.toFixed(1)}%</small></span>
        <span><em className="mono">{f.minL5.toFixed(1)}</em><small>minutes · {f.min.toFixed(1)}</small></span>
      </div>
    </li>
  );
}

function UnitList({ title, units, tone }: { title: string; units: Unit[]; tone: "good" | "bad" | "plain" }) {
  if (!units.length) return null;
  return (
    <div className="lab-units">
      <div className="k muted" style={{ fontSize: 11, marginBottom: 6 }}>{title}</div>
      <ul>
        {units.map((u) => (
          <li key={u.group_id}>
            <span className="lab-unit-name">{u.name}</span>
            <span className="mono muted" style={{ fontSize: 12.5 }}>{Math.round(u.minutes)} min</span>
            <span className="mono" style={{ color: tone === "plain" ? "var(--ink)" : u.net_rtg >= 0 ? "var(--gold)" : "#B9A4F0", textAlign: "right" }}>{sign(u.net_rtg)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LabDesk({ d }: { d: any }) {
  const { points, form, out, hot, cold, lineups, nextGame: ng, pulse } = d;
  const { tor, ranks, series, east, teams, ahead } = pulse;
  const allText = points.map((p: any, i: number) => `${i + 1}. ${p.text}`).join("\n") + `\n\nvia purpledinos.ca/stats-lab`;
  const power = [...teams].sort((a: Team, b: Team) => a.powerRank - b.powerRank);
  const seedIdx = east.findIndex((t: Team) => t.abbr === "TOR");
  const lead = east[Math.max(0, seedIdx - 1)];
  const sixth = east.find((t: Team) => t.seed === 6);
  const back = (t?: Team) => (t && tor ? (t.wins - tor.wins + tor.losses - t.losses) / 2 : null);

  return (
    <>
      <nav className="lab-jump wrap" aria-label="Stats Lab sections">
        {[["points", "Talking points"], ["form", "Hot & cold"], ["lineups", "Lineups"], ...(ng ? [["next", "Next game"]] : []), ["stand", "Where we stand"], ["explorer", "Dig in"]].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="chip">{label}</a>
        ))}
      </nav>

      {points.length ? (
        <section id="points" className="wrap lab-sec" aria-labelledby="points-h">
          <Head id="points-h" k="For your show, your post, your group chat" a="Five things to" b="know" note={<>Updated after every game. Copy one or post it as an image.<div style={{ marginTop: 12 }}><CopyText text={allText} label="Copy all five" event="lab_points_copy_all" primary /></div></>} />
          <ol className="lab-points">
            {points.map((p: any, i: number) => (
              <li key={p.id} className="glass lab-point">
                <div className="lab-point-big">
                  <span className="mono">{p.big}</span>
                  <small>{p.sub}</small>
                </div>
                <div className="lab-point-body">
                  <div className="k gold" style={{ fontSize: 11 }}>{i + 1} · {p.kicker}</div>
                  <p>{p.text}</p>
                  <div className="lab-point-act">
                    <CopyText text={`${p.text} (via purpledinos.ca)`} event="lab_point_copy" />
                    <ShareActions compact src={`/api/pulse-card/point?i=${i}`} filename={`raptors-${p.id}.png`} text={p.text} url={URL} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {form.length ? (
        <section id="form" className="wrap lab-sec" aria-labelledby="form-h">
          <Head id="form-h" k="Last 5 games against the season" a="Who's hot," b="who's cold" note="Form moves before the season averages do. Minutes are the tell: a rising role usually shows up there first." />
          {/* One list, sized to what's there: hot players then cold ones, no equal-height empty boxes. */}
          {hot.length || cold.length ? (
            <ul className="lab-plist fill-grid">
              {hot.map((f: FormRow, i: number) => <PlayerForm key={f.id} f={f} tag="up" i={i} n={hot.length + cold.length} />)}
              {cold.map((f: FormRow, i: number) => <PlayerForm key={f.id} f={f} tag="down" i={hot.length + i} n={hot.length + cold.length} />)}
            </ul>
          ) : <p className="soft">Nobody is playing far off his season level right now.</p>}
          <div className="glass lab-card" style={{ marginTop: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
              <div className="k muted">The whole rotation · last 5 / season</div>
              <span className="muted" style={{ fontSize: 13 }}>Sorted by change in Game Score<Tip term="gmsc" /></span>
            </div>
            <div className="scroll">
              <table className="t lab-form-t">
                <thead><tr><th>Player</th><th>Min</th><th>Pts</th><th>TS%</th><th>GmSc</th><th>Change</th></tr></thead>
                <tbody>
                  {form.map((f: FormRow) => (
                    <tr key={f.id}>
                      <td>{f.name}{f.missed > 0 ? <span className="muted" style={{ fontSize: 12 }}> · missed {f.missed} of last 5</span> : null}</td>
                      <td><b>{f.minL5.toFixed(1)}</b><span className="muted"> / {f.min.toFixed(1)}</span></td>
                      <td><b>{f.ptsL5.toFixed(1)}</b><span className="muted"> / {f.pts.toFixed(1)}</span></td>
                      <td><b>{f.tsL5.toFixed(1)}</b><span className="muted"> / {f.ts.toFixed(1)}</span></td>
                      <td><b>{f.gmscL5.toFixed(1)}</b><span className="muted"> / {f.gmsc.toFixed(1)}</span></td>
                      <td><Arrow d={f.delta} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {out?.length ? <p className="muted" style={{ margin: "10px 0 0", fontSize: 13 }}>Not playing right now: {out.join(", ")}.</p> : null}
          </div>
        </section>
      ) : null}

      {lineups.trios.length || lineups.duos.length ? (
        <section id="lineups" className="wrap lab-sec" aria-labelledby="lineups-h">
          <Head id="lineups-h" k="Points per 100 possessions, this season" a="Lineups that" b="work" note={<>Net rating<Tip term="net" /> when these players share the floor. Updated minutes after every final, from the play-by-play.</>} />
          {/* Best and worst side by side, row by row (duos with duos, trios with trios) so the columns line up. */}
          <div className="glass lab-card lab-units-grid">
            <div className="k gold">▲ Working</div>
            <div className="k" style={{ color: "#B9A4F0" }}>▼ Not working</div>
            <div><UnitList title="Best duos · 100+ minutes" units={lineups.duos} tone="good" /></div>
            <div><UnitList title="Worst duos · 100+ minutes" units={lineups.worstDuos} tone="bad" /></div>
            <div><UnitList title="Best trios · 60+ minutes" units={lineups.trios} tone="good" /></div>
            <div><UnitList title="Worst trios · 60+ minutes" units={lineups.worstTrios} tone="bad" /></div>
          </div>
          {lineups.fives.length ? (
            <div className="glass lab-card" style={{ marginTop: 14 }}>
              <UnitList title="Most-used five-man groups" units={lineups.fives} tone="plain" />
              <p className="muted" style={{ margin: "10px 0 0", fontSize: 13 }}>Injuries have kept any one five together for short stretches, so these swing a lot. Treat the duos and trios as the real signal.</p>
            </div>
          ) : null}
          <Link href="/stats-lab?tab=lineups#explorer" className="lab-more">Every lineup, any size, any season →</Link>
        </section>
      ) : null}

      {ng ? (
        <section id="next" className="wrap lab-sec" aria-labelledby="next-h">
          <Head id="next-h" k={when(ng.tipISO) + (ng.tv ? ` · ${ng.tv}` : "")} a={ng.home ? "Next up: vs" : "Next up: at"} b={ng.oppShort} note={<Link href="/preview">Full game preview and the Lab&apos;s three calls →</Link>} />
          <div className="lab-two">
            <div className="glass lab-card">
              <div className="k muted" style={{ marginBottom: 6 }}>Tale of the tape</div>
              {ng.us && ng.them ? (
                <table className="t lab-tape">
                  <thead><tr><th>Raptors</th><th></th><th>{ng.oppShort}</th></tr></thead>
                  <tbody>
                    {[
                      ["Record", ng.us.record, ng.them.record],
                      ["Conference seed", `${ordinal(ng.us.seed)} East`, `${ordinal(ng.them.seed)} ${ng.them.conf}`],
                      ["Power rank", `#${ng.us.power}`, `#${ng.them.power}`],
                      ["Point differential", sign(ng.us.diff), sign(ng.them.diff)],
                      ["Last 10", ng.us.l10, ng.them.l10],
                      ["Points scored", ng.us.ppg.toFixed(1), ng.them.ppg.toFixed(1)],
                      ["Points allowed", ng.us.oppg.toFixed(1), ng.them.oppg.toFixed(1)],
                      ["Streak", ng.us.streak || "–", ng.them.streak || "–"],
                    ].map(([label, a, b]) => (
                      <tr key={label}><td className="mono">{a}</td><td className="muted">{label}</td><td className="mono">{b}</td></tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="soft">Standings aren&apos;t available right now.</p>}
            </div>
            <div className="glass lab-card lab-facts">
              {ng.rest ? <div><div className="k muted">Rest</div><p>{ng.rest}</p></div> : null}
              <div>
                <div className="k muted">This season&apos;s series</div>
                {ng.meetings.length ? ng.meetings.map((g: any) => (
                  <p key={g.date}>{new Date(`${g.date}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}: {g.wl === "W" ? "won" : "lost"} {g.us}–{g.them} {g.home ? "at home" : "on the road"}</p>
                )) : <p>First meeting this season.</p>}
              </div>
              <div>
                <div className="k muted">Raptors injury report</div>
                {ng.injuries.length ? <p>{ng.injuries.map((x: any) => `${x.name} (${String(x.status).toLowerCase()})`).join(", ")}</p> : <p>Nobody listed.</p>}
              </div>
              {ng.watch.length ? (
                <div>
                  <div className="k muted">Milestone watch</div>
                  {ng.watch.map((w: any) => <p key={w.text}>{w.text}</p>)}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {tor && ranks ? (
        <section id="stand" className="wrap lab-sec" aria-labelledby="stand-h">
          <Head id="stand-h" k="Standings refreshed every 10 minutes" a="Where they" b="stand" note={<ShareActions compact src="/api/pulse-card/overview" filename="raptors-pulse.png" text={`Raptors right now: ${tor.wins}-${tor.losses}, power rank #${ranks.power} 🦖`} url={URL} />} />
          <div className="lab-strip">
            <div><small className="k muted">Record</small><b className="mono">{tor.wins}–{tor.losses}</b><span>{ordinal(tor.seed)} in the East{back(lead) && lead.abbr !== "TOR" ? ` · ${String(back(lead)).replace(".0", "")} back of ${ordinal(lead.seed)}` : ""}</span></div>
            <div><small className="k muted">Power rank</small><b className="mono gold">#{ranks.power}</b><span>point differential, weighted for form</span></div>
            <div><small className="k muted">Point differential</small><b className="mono">{sign(tor.diff)}</b><span>{ordinal(ranks.diff)} in the NBA</span></div>
            <div><small className="k muted">Last 10</small><b className="mono">{tor.l10.w}–{tor.l10.l}</b><span>streak {tor.streak || "–"}</span></div>
            {ahead ? <div><small className="k muted">Next {ahead.games}</small><b className="mono">{pct3(ahead.oppPct)}</b><span>opponents&apos; win rate · {ahead.oppPct > 0.53 ? "tough" : ahead.oppPct < 0.47 ? "soft" : "average"}</span></div> : null}
          </div>
          {tor.seed > 6 && sixth && back(sixth) != null ? <p className="soft" style={{ margin: "14px 0 0" }}>{String(back(sixth)).replace(".0", "")} games back of 6th, the last spot that skips the play-in.</p> : null}
          <div className="lab-stack" style={{ marginTop: 14 }}>
            <div className="glass lab-card">
              <div className="k muted" style={{ marginBottom: 8 }}>Every margin this season · bars are games, line is the 5-game average</div>
              <div className="lab-wide-only"><MarginChart games={series} wide /></div><div className="lab-narrow-only"><MarginChart games={series} /></div>
            </div>
            <div className="glass lab-card">
              <div className="k muted" style={{ marginBottom: 8 }}>The East race</div>
              <table className="t lab-east" style={{ width: "100%" }}>
                <thead><tr><th>#</th><th>Team</th><th>W-L</th><th>L10</th><th>Diff</th><th>Power</th></tr></thead>
                <tbody>
                  {east.filter((t: Team) => t.seed <= 10 || t.abbr === "TOR").map((t: Team) => (
                    <tr key={t.abbr} style={t.abbr === "TOR" ? { background: "rgba(107,63,212,.28)" } : undefined}>
                      <td>{t.seed}</td><td style={{ fontWeight: t.abbr === "TOR" ? 800 : 500 }}>{t.short}</td><td>{t.wins}-{t.losses}</td><td>{t.l10.w}-{t.l10.l}</td><td>{sign(t.diff)}</td><td>#{t.powerRank}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="muted" style={{ margin: "10px 0 0", fontSize: 12.5 }}>The top 10: seeds 1–6 make the playoffs, 7–10 the play-in. Power is our rank of all 30 teams.</p>
              <details style={{ marginTop: 10 }}>
                <summary className="k muted" style={{ cursor: "pointer", fontSize: 11 }}>Power rankings, all 30 teams</summary>
                <ol className="lab-power">{power.map((t: Team) => <li key={t.abbr} className={t.abbr === "TOR" ? "me" : ""}><span className="mono muted">{t.powerRank}</span><span>{t.short}</span><span className="mono muted">{t.wins}-{t.losses}</span><span className="mono">{sign(t.power)}</span></li>)}</ol>
              </details>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
