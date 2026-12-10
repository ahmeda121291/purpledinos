/* eslint-disable @typescript-eslint/no-explicit-any */
import { ImageResponse } from "next/og";
import { CARD_META, CARD_TYPES, CardType, getCard } from "@/lib/cards";
import { catWord, fmt } from "@/lib/data";

import { W, H, GOLD, INK, MUTED, SOFT, LILAC, PURPLE, MONO, SANS, fonts, fallbackCard, K, Serif, Frame } from "@/lib/cardkit";

export const runtime = "nodejs";

function Empty({ type }: { type: CardType }) {
  return <Frame label={CARD_META[type].name}><div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>Raptors basketball from the 6ix.</div></Frame>;
}

function render(type: CardType, d: any) {
  switch (type) {
    case "gameday":
      if (d.preview) return (
        <Frame label="Game Day · Preview">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "stretch", gap: 44 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 560 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
                <span style={{ fontWeight: 800, fontSize: 76, letterSpacing: -3, lineHeight: 0.9 }}>Raptors</span>
                <Serif size={56}>{d.isHome ? "vs" : "at"} {d.opponent}</Serif>
              </div>
              <div style={{ display: "flex", fontSize: 24, color: SOFT }}>{d.when}{d.venue ? ` · ${d.venue}` : ""}</div>
              <div style={{ display: "flex", fontWeight: 800, fontSize: 44, lineHeight: 1.08, letterSpacing: -1.5, marginTop: 18 }}>{d.preview.headline}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 420 }}>
              <div style={{ display: "flex", flexDirection: "column", padding: "22px 26px", borderRadius: 24, border: "1.5px solid rgba(217,184,120,.45)", background: "rgba(217,184,120,.07)" }}>
                <K size={15}>The one number</K>
                <span style={{ fontFamily: MONO, fontSize: 84, lineHeight: 1, color: GOLD, marginTop: 6 }}>{d.preview.one.big}</span>
                <span style={{ display: "flex", fontSize: 22, fontWeight: 700, lineHeight: 1.2, marginTop: 6 }}>{d.preview.one.label}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "18px 26px", borderRadius: 24, border: "1.5px solid rgba(243,238,230,.14)", background: "rgba(30,26,40,.7)" }}>
                <K size={14} color={MUTED}>The Lab&apos;s calls</K>
                {(d.preview.picks as any[]).slice(0, 3).map((p) => (
                  <div key={p.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 21 }}>
                    <span style={{ color: SOFT }}>{p.label}</span>
                    <span style={{ fontFamily: MONO, color: GOLD }}>{p.big}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Frame>
      );
      return (
        <Frame label="Game Day">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", fontWeight: 800, fontSize: 150, lineHeight: 0.85, letterSpacing: -7 }}>Raptors</div>
              <div style={{ display: "flex" }}><Serif size={84}>{d.isHome ? "vs" : "at"} {d.opponent}</Serif></div>
              <div style={{ display: "flex", fontSize: 28, color: SOFT, marginTop: 8 }}>{d.when}{d.venue ? ` · ${d.venue}` : ""}</div>
            </div>
            {d.l10 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "28px 32px", borderRadius: 28, border: "1.5px solid rgba(243,238,230,.16)", background: "rgba(30,26,40,.7)", minWidth: 330 }}>
                <K size={16} color={MUTED}>Last 10 games</K>
                {[["Net rating", fmt.signed(d.l10.net)], ["Offence", fmt.n1(d.l10.ortg)], ["Defence", fmt.n1(d.l10.drtg)], ["Record", `${d.l10.wins}–${Number(d.l10.games) - Number(d.l10.wins)}`]].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 26 }}><span style={{ color: SOFT }}>{k}</span><span style={{ fontFamily: MONO, color: k === "Net rating" ? GOLD : INK }}>{v}</span></div>
                ))}
                {d.out?.length ? <div style={{ display: "flex", fontSize: 20, color: MUTED, marginTop: 6, maxWidth: 330 }}>Out: {d.out.slice(0, 3).join(", ")}</div> : null}
              </div>
            ) : null}
          </div>
        </Frame>
      );
    case "final":
      return (
        <Frame label={`Final · ${d.date}`}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <K size={20} color={d.wl === "W" ? GOLD : LILAC}>{d.wl === "W" ? "Raptors win" : "Raptors fall"}</K>
              <div style={{ display: "flex", alignItems: "baseline", gap: 26 }}>
                <span style={{ fontFamily: MONO, fontSize: 116, lineHeight: 1, color: d.wl === "W" ? GOLD : INK }}>{d.team_pts}</span>
                <Serif size={56} color={MUTED}>{d.is_home ? "vs" : "at"}</Serif>
                <span style={{ fontFamily: MONO, fontSize: 116, lineHeight: 1, color: d.wl === "W" ? INK : GOLD }}>{d.opp_pts}</span>
              </div>
              <div style={{ display: "flex", fontSize: 30, color: SOFT }}>Toronto vs the {d.opponent}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "26px 30px", borderRadius: 28, border: "1.5px solid rgba(243,238,230,.16)", background: "rgba(30,26,40,.7)", width: 470 }}>
              <K size={16} color={MUTED}>Top 3 · Game Score</K>
              {d.top.map((p: any, i: number) => (
                <div key={p.full_name} style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 0", borderTop: i ? "1px solid rgba(243,238,230,.1)" : "none" }}>
                  <Serif size={36} color={i ? MUTED : GOLD}>{i + 1}</Serif>
                  <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                    <span style={{ fontSize: 26, fontWeight: 600 }}>{p.full_name}</span>
                    <span style={{ fontSize: 17, color: MUTED, fontFamily: MONO, whiteSpace: "nowrap" }}>{p.pts} PTS · {p.reb} REB · {p.ast} AST</span>
                  </div>
                  <span style={{ fontFamily: MONO, fontSize: 28, color: GOLD }}>{fmt.n1(p.game_score)}</span>
                </div>
              ))}
            </div>
          </div>
        </Frame>
      );
    case "gradesopen":
    case "grades": {
      const Badge = ({ g, fan }: any) => (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 62, height: 50, borderRadius: 14, fontWeight: 800, fontSize: 28,
          background: fan ? (g ? GOLD : "rgba(243,238,230,.06)") : "rgba(107,63,212,.32)", color: fan ? (g ? "#0A090C" : MUTED) : INK,
          border: fan ? "none" : "1.5px solid rgba(168,139,248,.6)" }}>{g ?? "–"}</div>
      );
      return (
        <Frame label={d.open ? "Grades are open" : "Jurassic Park Grades"}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
              <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: -1.5 }}>Raptors {d.game.team_pts}–{d.game.opp_pts}</span>
              <Serif size={40}>{d.game.is_home ? "vs" : "at"} {d.game.opponent}</Serif>
            </div>
            <div style={{ display: "flex", gap: 22 }}><K size={15} color={LILAC}>Lab</K>{d.open || d.rows.some((r: any) => r.fan) ? <K size={15}>{d.open ? "You?" : `Fan consensus · ${d.voters}`}</K> : null}</div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: 28 }}>
            {d.rows.map((r: any) => (
              <div key={r.full_name} style={{ display: "flex", alignItems: "center", gap: 12, width: 530, padding: "8px 0", borderTop: "1px solid rgba(243,238,230,.1)" }}>
                <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                  <span style={{ fontSize: 24, fontWeight: 600 }}>{r.full_name}</span>
                  <span style={{ fontFamily: MONO, fontSize: 15, color: MUTED, whiteSpace: "nowrap" }}>{r.pts} PTS · {r.reb} REB · {r.ast} AST · {Number(r.plus_minus) > 0 ? "+" : ""}{r.plus_minus}</span>
                </div>
                <Badge g={r.lab} />
                {d.open ? <Badge g="?" fan /> : r.fan ? <Badge g={r.fan} fan /> : d.rows.some((x: any) => x.fan) ? <div style={{ display: "flex", width: 64 }} /> : null}
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    case "trivia":
      return (
        <Frame label="Raptors Trivia">
          <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
            <div style={{ display: "flex", fontSize: 50, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1.5, maxWidth: 1000 }}>{d.q}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
              {d.options.map((o: string, i: number) => (
                <div key={o} style={{ display: "flex", alignItems: "center", gap: 14, width: 520, padding: "16px 22px", borderRadius: 18, border: "1.5px solid rgba(243,238,230,.18)", background: "rgba(30,26,40,.7)" }}>
                  <span style={{ fontFamily: MONO, fontSize: 22, color: GOLD }}>{"ABCD"[i]}</span><span style={{ fontSize: 28, fontWeight: 600 }}>{o}</span>
                </div>
              ))}
            </div>
          </div>
        </Frame>
      );
    case "record": {
      const r = d.lead;
      return (
        <Frame label="Record Watch">
          <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 330 }}>
              <span style={{ fontFamily: MONO, fontSize: 230, lineHeight: 0.9, color: GOLD }}>{fmt.int(r.gap)}</span>
              <K size={24} color={SOFT}>{catWord(r.category, Number(r.gap))} to go</K>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>
              <div style={{ display: "flex", flexWrap: "wrap", fontSize: 54, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
                {r.full_name} is chasing {r.next_name}
              </div>
              <div style={{ display: "flex", fontSize: 30, color: SOFT }}>for #{Number(r.rank_now) - 1} on the Raptors&apos; all-time {r.category} list.</div>
              <div style={{ display: "flex", gap: 30, marginTop: 6 }}>
                <div style={{ display: "flex", flexDirection: "column" }}><K size={15} color={MUTED}>{r.full_name.split(" ").pop()}</K><span style={{ fontFamily: MONO, fontSize: 40 }}>{fmt.int(r.total)}</span></div>
                <div style={{ display: "flex", flexDirection: "column" }}><K size={15} color={MUTED}>{r.next_name.split(" ").pop()}</K><span style={{ fontFamily: MONO, fontSize: 40, color: GOLD }}>{fmt.int(r.next_total)}</span></div>
              </div>
            </div>
          </div>
        </Frame>
      );
    }
    case "growth": {
      const max = Math.max(...d.ladder.map((x: any) => x.delta));
      return (
        <Frame label="Growth Chart">
          <div style={{ display: "flex", gap: 56, alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", width: 520, gap: 10 }}>
              <K size={20}>{d.label}</K>
              <div style={{ display: "flex", fontSize: 58, fontWeight: 800, lineHeight: 1, letterSpacing: -2 }}>{d.player}</div>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 22, marginTop: 18 }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <K size={15} color={MUTED}>{d.prevSeason}</K>
                  <span style={{ fontFamily: MONO, fontSize: 62, color: SOFT }}>{d.prev}</span>
                </div>
                <span style={{ fontSize: 54, color: MUTED, paddingBottom: 6 }}>→</span>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <K size={15} color={GOLD}>{d.season}</K>
                  <span style={{ fontFamily: MONO, fontSize: 96, lineHeight: 1, color: GOLD }}>{d.now}</span>
                </div>
              </div>
              <div style={{ display: "flex", marginTop: 14 }}><Serif size={36}>{`#${d.rank} biggest one-year jump in team history`}</Serif></div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 12 }}>
              <K size={15} color={MUTED}>Biggest jumps all-time</K>
              {d.ladder.map((x: any) => (
                <div key={x.rank} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 20, color: x.me ? GOLD : SOFT, fontWeight: x.me ? 800 : 500 }}>
                    <span>{`${x.rank}. ${x.name} ’${String(x.season).slice(5)}`}</span>
                    <span style={{ fontFamily: MONO }}>{`+${Number(x.delta).toFixed(1)}`}</span>
                  </div>
                  <div style={{ display: "flex", height: 8, borderRadius: 4, background: "rgba(243,238,230,.08)" }}>
                    <div style={{ display: "flex", width: `${Math.max(6, (x.delta / max) * 100)}%`, height: 8, borderRadius: 4, background: x.me ? `linear-gradient(90deg, ${PURPLE}, ${GOLD})` : "rgba(155,123,234,.45)" }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Frame>
      );
    }
    case "onthisday":
      return (
        <Frame label="On This Day">
          <div style={{ position: "absolute", right: -10, top: -60, display: "flex" }}><Serif size={420} color="rgba(243,238,230,.08)">&apos;{String(d.game_date).slice(2, 4)}</Serif></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 900 }}>
            <K size={22}>{d.date}{d.season_type === "Playoffs" ? " · Playoffs" : ""}</K>
            <div style={{ display: "flex", fontSize: 70, fontWeight: 800, lineHeight: 1, letterSpacing: -3 }}>{`Raptors ${d.verb} the ${d.opponent}`}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
              <span style={{ fontFamily: MONO, fontSize: 64, color: d.team_pts > d.opp_pts ? GOLD : INK }}>{`${d.team_pts}–${d.opp_pts}`}</span>
            </div>
            {d.top_name ? <div style={{ display: "flex", fontSize: 34, color: SOFT }}>{d.top_name} led the way with {d.top_pts} points.</div> : null}
            <div style={{ display: "flex", marginTop: 4 }}><Serif size={40}>Here since the purple days.</Serif></div>
          </div>
        </Frame>
      );
    case "report": {
      const Row = ({ r, up }: any) => (
        <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 0" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 300 }}>
            <span style={{ fontSize: 27, fontWeight: 600 }}>{r.full_name}</span>
            <span style={{ fontFamily: MONO, fontSize: 17, color: MUTED }}>{fmt.n1(r.ts_last5)}% TS last 5</span>
          </div>
          <div style={{ display: "flex", flex: 1, height: 10, borderRadius: 5, background: "rgba(243,238,230,.1)" }}>
            <div style={{ display: "flex", width: `${Math.max(8, (Math.abs(Number(r.ts_delta)) / d.max) * 100)}%`, height: 10, borderRadius: 5, background: up ? `linear-gradient(90deg, ${PURPLE}, ${GOLD})` : PURPLE }} />
          </div>
          <span style={{ fontFamily: MONO, fontSize: 28, width: 90, textAlign: "right", color: up ? GOLD : LILAC }}>{fmt.signed(r.ts_delta)}</span>
        </div>
      );
      return (
        <Frame label="The 401 Report">
          <div style={{ display: "flex", gap: 56 }}>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <K size={20}>↑ Express lane</K>
              {d.up.map((r: any) => <Row key={r.full_name} r={r} up />)}
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <K size={20} color={LILAC}>↓ Collectors</K>
              {d.down.map((r: any) => <Row key={r.full_name} r={r} />)}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 22, color: MUTED, marginTop: 14 }}>True shooting, last 5 games vs season</div>
        </Frame>
      );
    }
    case "lineup":
      return (
        <Frame label="Lineup Lab">
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 12 }}>
              <span style={{ fontSize: 52, fontWeight: 800, letterSpacing: -2 }}>Trios that win their</span><Serif size={60}>minutes</Serif>
            </div>
            {d.best.map((u: any, i: number) => (
              <div key={u.group_id} style={{ display: "flex", alignItems: "center", gap: 20, padding: "14px 0", borderTop: i ? "1px solid rgba(243,238,230,.1)" : "none" }}>
                <Serif size={40} color={i ? MUTED : GOLD}>{i + 1}</Serif>
                <span style={{ flex: 1, fontSize: 32, fontWeight: 600 }}>{u.name}</span>
                <span style={{ fontFamily: MONO, fontSize: 20, color: MUTED, width: 120, textAlign: "right" }}>{Math.round(u.minutes)} min</span>
                <span style={{ fontFamily: MONO, fontSize: 40, color: GOLD, width: 150, textAlign: "right" }}>{fmt.signed(u.net_rtg)}</span>
              </div>
            ))}
            {d.worst ? (
              <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 14, padding: "14px 20px", borderRadius: 18, background: "rgba(107,63,212,.18)" }}>
                <K size={15} color={LILAC}>Bleeding</K>
                <span style={{ flex: 1, fontSize: 26 }}>{d.worst.name}</span>
                <span style={{ fontFamily: MONO, fontSize: 30, color: LILAC }}>{fmt.signed(d.worst.net_rtg)}</span>
              </div>
            ) : null}
          </div>
        </Frame>
      );
    case "raptordle": {
      const y = d.y;
      const showDist = y && y.played >= 5;
      const max = showDist ? Math.max(1, ...y.dist) : 1;
      const EX = "#3E9B5C", CL = "#C8922E", MS = "rgba(243,238,230,.08)";
      const demo = [[MS, CL, MS, MS, CL, MS], [CL, EX, MS, CL, EX, MS], [EX, EX, CL, EX, EX, CL], [EX, EX, EX, EX, EX, EX]];
      return (
        <Frame label="Daily game">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 560 }}>
              <span style={{ fontSize: 96, fontWeight: 800, letterSpacing: -4.5, lineHeight: 0.9 }}>{`Raptordle #${d.no}`}</span>
              <Serif size={52}>is live</Serif>
              <span style={{ fontSize: 26, color: SOFT, lineHeight: 1.3, marginTop: 6 }}>Guess the mystery Raptor from his numbers. Eight tries. Every Raptor since 1995.</span>
              {y?.answer ? <div style={{ display: "flex", marginTop: 10, gap: 10, alignItems: "baseline" }}><K size={16} color={MUTED}>Yesterday</K><span style={{ fontSize: 30, fontWeight: 700, color: GOLD }}>{y.answer}</span></div> : null}
            </div>
            {showDist ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 7, width: 420 }}>
                <K size={15} color={MUTED}>{`#${y.no}: guesses to solve`}</K>
                {y.dist.map((n: number, i: number) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontFamily: MONO, fontSize: 20, color: SOFT, width: 18 }}>{i + 1}</span>
                    <div style={{ display: "flex", height: 26, width: `${Math.max(3, (n / max) * 300)}px`, borderRadius: "0 6px 6px 0", background: i + 1 === y.fastest ? EX : PURPLE }} />
                    <span style={{ fontFamily: MONO, fontSize: 18, color: INK }}>{n}</span>
                  </div>
                ))}
                <span style={{ fontFamily: MONO, fontSize: 18, color: SOFT, marginTop: 4 }}>{`${y.played} played · ${y.solved} solved`}</span>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {demo.map((row, i) => <div key={i} style={{ display: "flex", gap: 10 }}>{row.map((c, j) => <div key={j} style={{ display: "flex", width: 60, height: 60, borderRadius: 14, background: c, border: c === MS ? "1.5px solid rgba(243,238,230,.14)" : "0" }} />)}</div>)}
              </div>
            )}
          </div>
        </Frame>
      );
    }
    case "rdweek":
      return (
        <Frame label="Raptordle · weekly leaders">
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 14 }}>
              <span style={{ fontSize: 60, fontWeight: 800, letterSpacing: -2.5 }}>Raptor knowledge</span>
              <Serif size={54}>leaders</Serif>
            </div>
            {(d.rows as any[]).map((r) => (
              <div key={r.rank} style={{ display: "flex", alignItems: "center", gap: 22, padding: "10px 20px", borderRadius: 16, background: r.rank === 1 ? "rgba(217,184,120,.14)" : "rgba(243,238,230,.04)" }}>
                <span style={{ fontFamily: MONO, fontSize: 30, color: r.rank === 1 ? GOLD : MUTED, width: 40 }}>{r.rank}</span>
                <span style={{ fontSize: 34, fontWeight: 700, flex: 1 }}>{r.tag ? `@${r.tag}` : r.name}</span>
                <span style={{ fontFamily: MONO, fontSize: 30, color: GOLD }}>{`${r.points} pts`}</span>
                <span style={{ fontFamily: MONO, fontSize: 22, color: SOFT, width: 120, textAlign: "right" }}>{`${r.solved}/${r.played}`}</span>
              </div>
            ))}
          </div>
        </Frame>
      );
    case "company": {
      const others = (d.club ?? []).filter((m: any) => m.name !== d.full_name);
      const date = (x: string) => new Date(x + "T12:00:00Z").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
      const mline = (m: any) => (d.label.line as any[]).map((x: any) => {
        const key = ({ PTS: "pts", REB: "reb", AST: "ast", STL: "stl", BLK: "blk", "3PM": "fg3m", TOV: "tov", "TS%": "ts" } as any)[x.k];
        return key === "ts" ? `${Math.round(Number(m.ts) * 1000) / 10}` : m[key];
      }).join(" / ");
      const first = d.full_name.split(" ")[0], last = d.full_name.split(" ").slice(1).join(" ");
      const rows = [{ name: d.full_name, date: d.game_date, line: mline(d.stats), now: true }, ...others.slice(0, 4).map((m: any) => ({ name: m.name, date: m.date, line: mline(m), times: m.times }))];
      return (
        <Frame label="Raptors History · The Company">
          <div style={{ display: "flex", gap: 48, alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", width: 560 }}>
              <span style={{ fontSize: 30, color: SOFT, fontWeight: 600 }}>{first}</span>
              <span style={{ fontSize: last.length > 12 ? 64 : 80, fontWeight: 800, letterSpacing: -3, lineHeight: 0.95 }}>{last}</span>
              <div style={{ display: "flex", gap: 22, marginTop: 22 }}>
                {(d.label.line as any[]).map((x: any) => (
                  <div key={x.k} style={{ display: "flex", flexDirection: "column" }}>
                    <span style={{ fontFamily: MONO, fontSize: 76, lineHeight: 1, color: GOLD }}>{x.v}</span>
                    <span style={{ fontFamily: MONO, fontSize: 16, letterSpacing: 2, color: MUTED, marginTop: 6 }}>{x.k}</span>
                  </div>
                ))}
              </div>
              <span style={{ fontFamily: MONO, fontSize: 16, letterSpacing: 1.5, color: MUTED, marginTop: 14 }}>{`${d.home ? "VS" : "AT"} ${String(d.opp).toUpperCase()} · ${date(d.game_date).toUpperCase()}`}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontSize: 58, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1 }}>{d.head.big}</span>
              <div style={{ display: "flex", marginTop: 6 }}><Serif size={30}>{d.head.small}</Serif></div>
              <div style={{ display: "flex", flexDirection: "column", marginTop: 22, borderRadius: 22, border: "1.5px solid rgba(217,184,120,.4)", background: "rgba(20,17,28,.8)", padding: "8px 20px" }}>
                {rows.map((r: any, i: number) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderTop: i ? "1px solid rgba(243,238,230,.1)" : "none" }}>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: 22, fontWeight: 800, color: r.now ? GOLD : INK }}>{r.name}{r.times > 1 ? ` ×${r.times}` : ""}</span>
                      <span style={{ fontFamily: MONO, fontSize: 13, letterSpacing: 1.5, color: MUTED }}>{r.now ? "THE NEWEST MEMBER" : date(r.date).toUpperCase()}</span>
                    </div>
                    <span style={{ fontFamily: MONO, fontSize: 24, color: r.now ? GOLD : SOFT }}>{r.line}</span>
                  </div>
                ))}
              </div>
              <span style={{ fontFamily: MONO, fontSize: 13, letterSpacing: 1.5, color: MUTED, marginTop: 12 }}>{d.label.req}{d.season_type === "Playoffs" ? " · PLAYOFFS" : " · SINCE 1995–96"}</span>
            </div>
          </div>
        </Frame>
      );
    }
    case "vibes": {
      const c = d.score >= 70 ? GOLD : d.score >= 45 ? LILAC : d.score >= 25 ? "#8C8CB8" : "#6E7390";
      const day = new Date(`${d.check_date}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" });
      return (
        <Frame label={`Vibe Check · ${day}`}>
          <div style={{ display: "flex", gap: 52, alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", width: 520 }}>
              <K size={18}>Raptors Twitter</K>
              <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 4 }}>
                <span style={{ fontFamily: MONO, fontSize: 168, lineHeight: 0.95, color: c }}>{d.score}</span>
                <span style={{ fontFamily: MONO, fontSize: 34, color: MUTED }}>/100</span>
              </div>
              {d.delta ? <div style={{ display: "flex", fontFamily: MONO, fontSize: 20, color: d.delta > 0 ? GOLD : LILAC, letterSpacing: 1.5 }}>{d.delta > 0 ? "▲" : "▼"} {Math.abs(d.delta)} FROM YESTERDAY</div> : null}
              <div style={{ display: "flex", fontSize: d.label.length > 20 ? 50 : 60, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1, marginTop: 18 }}>{`${d.label} ${d.emoji ?? ""}`}</div>
              <div style={{ display: "flex", flexDirection: "column", marginTop: 24, gap: 8 }}>
                <div style={{ display: "flex", position: "relative", height: 12, borderRadius: 6, background: "rgba(243,238,230,.09)" }}>
                  <div style={{ display: "flex", width: `${Math.max(3, d.score)}%`, height: 12, borderRadius: 6, background: `linear-gradient(90deg, #3B2A7A, ${PURPLE}, ${c})` }} />
                  <div style={{ display: "flex", position: "absolute", left: `${Math.min(96, Math.max(0, d.score - 2))}%`, top: -6, width: 24, height: 24, borderRadius: 12, background: INK, border: `4px solid ${c}` }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 14, letterSpacing: 1.5, color: MUTED }}><span>LOTTERY TABS OPEN</span><span>PARADE ON BAY ST.</span></div>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 14 }}>
              {(d.themes ?? []).slice(0, 3).map((t: any, i: number) => (
                <div key={i} style={{ display: "flex", gap: 14, paddingTop: i ? 14 : 0, borderTop: i ? "1px solid rgba(243,238,230,.12)" : "none" }}>
                  <div style={{ display: "flex", width: 26, flexShrink: 0 }}><Serif size={32}>{i + 1}</Serif></div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}>
                    <span style={{ fontSize: 23, fontWeight: 800 }}>{t.title}</span>
                    <span style={{ fontSize: 18, color: SOFT, lineHeight: 1.3 }}>{t.take}</span>
                  </div>
                </div>
              ))}
              {d.hot || d.cold ? (
                <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
                  {d.hot ? <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "12px 16px", borderRadius: 16, border: "1.5px solid rgba(217,184,120,.45)", background: "rgba(217,184,120,.08)" }}><K size={13}>🔥 Getting the love</K><span style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{d.hot.name}</span></div> : null}
                  {d.cold ? <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "12px 16px", borderRadius: 16, border: "1.5px solid rgba(185,164,240,.45)", background: "rgba(107,63,212,.12)" }}><K size={13} color={LILAC}>🧊 Taking the heat</K><span style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{d.cold.name}</span></div> : null}
                </div>
              ) : null}
            </div>
          </div>
        </Frame>
      );
    }
    case "legends":
      return (
        <Frame label="Same Age, Same Jersey">
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginBottom: 10 }}>
              <span style={{ fontSize: 48, fontWeight: 800, letterSpacing: -2 }}>First {d.games} games as a Raptor</span>
            </div>
            <div style={{ display: "flex", fontFamily: MONO, fontSize: 16, color: MUTED, letterSpacing: 2, padding: "8px 0", borderBottom: "1px solid rgba(243,238,230,.15)" }}>
              <span style={{ flex: 1 }}>PLAYER</span><span style={{ width: 120, textAlign: "right" }}>PPG</span><span style={{ width: 120, textAlign: "right" }}>RPG</span><span style={{ width: 120, textAlign: "right" }}>APG</span><span style={{ width: 130, textAlign: "right" }}>TS%</span>
            </div>
            {d.rows.map((r: any) => {
              const me = r.full_name === "Scottie Barnes";
              return (
                <div key={r.full_name} style={{ display: "flex", alignItems: "center", padding: "9px 0", fontSize: 27, color: me ? GOLD : INK, fontWeight: me ? 800 : 400 }}>
                  <span style={{ flex: 1 }}>{r.full_name}</span>
                  <span style={{ width: 120, textAlign: "right", fontFamily: MONO }}>{fmt.n1(r.ppg)}</span>
                  <span style={{ width: 120, textAlign: "right", fontFamily: MONO }}>{fmt.n1(r.rpg)}</span>
                  <span style={{ width: 120, textAlign: "right", fontFamily: MONO }}>{fmt.n1(r.apg)}</span>
                  <span style={{ width: 130, textAlign: "right", fontFamily: MONO }}>{fmt.n1(r.ts_pct)}</span>
                </div>
              );
            })}
          </div>
        </Frame>
      );
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!(CARD_TYPES as readonly string[]).includes(type)) return new Response("Not found", { status: 404 });
  const t = type as CardType;
  const card = await getCard(t).catch(() => null);
  if (card?.image) return Response.redirect(card.image, 302);
  try {
    return new ImageResponse(card ? render(t, card.data)! : <Empty type={t} />, {
      width: W,
      height: H,
      fonts: await fonts(),
      headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400" },
    });
  } catch (e) {
    // Used as the share image for /grades, /preview and /c/*: never answer a link preview with an error.
    console.error(`card ${t}: render failed`, e);
    return fallbackCard();
  }
}
