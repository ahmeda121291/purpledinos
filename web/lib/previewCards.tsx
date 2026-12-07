/* eslint-disable @typescript-eslint/no-explicit-any */
// Share-ready versions of the game preview sections: 1080x1350 (4:5), the tallest
// image X shows uncropped in a phone feed. One per section, built to be posted as-is.
import { GOLD, INK, MUTED, SOFT, PURPLE, MONO, SANS, K, Serif, Logo } from "./cardkit";
import { oneBig } from "@/lib/oneNumber";

export const PW = 1080, PH = 1350;
export const PREVIEW_CARDS = ["number", "matchup", "things", "calls"] as const;
export type PreviewCardKind = (typeof PREVIEW_CARDS)[number];
export const PREVIEW_CARD_NAMES: Record<PreviewCardKind, string> = { number: "The one number", matchup: "The matchup", things: "3 things to know", calls: "The Lab's 3 calls" };

const tipLabel = (iso: string) => new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).replace(/\./g, "").toUpperCase();

function Portrait({ pv, label, children }: { pv: any; label: string; children: any }) {
  const g = pv.facts.game;
  return (
    <div style={{ width: PW, height: PH, display: "flex", flexDirection: "column", position: "relative", background: "#0A090C", color: INK, fontFamily: SANS, padding: "60px 64px 48px" }}>
      <div style={{ position: "absolute", left: -320, top: -380, width: 1100, height: 1100, borderRadius: 550, background: "radial-gradient(circle, rgba(107,63,212,.55), rgba(107,63,212,0) 65%)", display: "flex" }} />
      <div style={{ position: "absolute", right: -300, bottom: -460, width: 1000, height: 1000, borderRadius: 500, background: "radial-gradient(circle, rgba(217,184,120,.18), rgba(217,184,120,0) 65%)", display: "flex" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Logo size={58} />
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontWeight: 800, fontSize: 32, letterSpacing: -1, color: "#A88BF8" }}>PURPLE</span>
            <Serif size={38}>Dinos</Serif>
          </div>
        </div>
        <div style={{ display: "flex", padding: "11px 22px", borderRadius: 999, border: "1.5px solid rgba(217,184,120,.55)", background: "rgba(10,9,12,.55)" }}><K size={17}>{label}</K></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 52 }}>
        <K size={20}>{`Game preview · ${tipLabel(g.tip)} ET`}</K>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 10 }}>
          <span style={{ fontSize: 92, fontWeight: 800, letterSpacing: -4, lineHeight: 0.95 }}>Raptors</span>
          <Serif size={84}>{`${g.home ? "vs" : "at"} ${g.opponent}`}</Serif>
        </div>
      </div>
      <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", position: "relative" }}>{children}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1.5px solid rgba(217,184,120,.35)", paddingTop: 20 }}>
        <K size={19}>{`purpledinos.ca/preview`}</K>
        <div style={{ display: "flex", fontFamily: MONO, fontSize: 19, letterSpacing: 2, color: SOFT }}>@PurpleDinosTO</div>
      </div>
    </div>
  );
}

const Bar = ({ v, max, gold }: { v: number; max: number; gold?: boolean }) => (
  <div style={{ display: "flex", flex: 1, height: 16, borderRadius: 8, background: "rgba(243,238,230,.08)" }}>
    <div style={{ display: "flex", width: `${Math.max(4, Math.min(100, (v / max) * 100))}%`, height: 16, borderRadius: 8, background: gold ? `linear-gradient(90deg, ${PURPLE}, ${GOLD})` : "rgba(155,123,234,.6)" }} />
  </div>
);

function NumberCard({ pv }: { pv: any }) {
  const on = pv.content.one_number;
  const opp = pv.facts.game.opponent;
  const max = Math.max(Number(on.them ?? 0), Number(on.us ?? 0), Number(on.league ?? 0)) * 1.12 || 1;
  return (
    <Portrait pv={pv} label="The one number">
      <div style={{ display: "flex", flexDirection: "column", padding: "44px 44px 40px", borderRadius: 36, border: "2px solid rgba(217,184,120,.45)", background: "rgba(20,17,28,.8)" }}>
        <span style={{ fontFamily: MONO, fontSize: 190, lineHeight: 0.9, color: GOLD, letterSpacing: -6 }}>{oneBig(on)}</span>
        <span style={{ fontSize: 50, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05, marginTop: 14 }}>{on.label}</span>
        {on.why ? <span style={{ fontSize: 28, color: SOFT, lineHeight: 1.4, marginTop: 20 }}>{on.why}</span> : null}
        {on.them != null && on.league ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 32 }}>
            {([[opp, on.them, true], ["Raptors", on.us, false], ["League avg", on.league, false]] as any[]).map(([l, v, gold]) => (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 20 }}>
                <span style={{ fontFamily: MONO, fontSize: 22, color: MUTED, width: 190 }}>{l}</span>
                <Bar v={Number(v)} max={max} gold={gold} />
                <span style={{ fontFamily: MONO, fontSize: 30, width: 100, justifyContent: "flex-end", display: "flex" }}>{v}</span>
              </div>
            ))}
            {on.unit ? <span style={{ fontFamily: MONO, fontSize: 19, color: MUTED }}>{on.unit}</span> : null}
          </div>
        ) : null}
      </div>
    </Portrait>
  );
}

const Chip = ({ r }: { r: string }) => (
  <div style={{ display: "flex", width: 64, height: 64, borderRadius: 16, alignItems: "center", justifyContent: "center", fontFamily: MONO, fontSize: 28, background: r === "W" ? "rgba(217,184,120,.18)" : "rgba(243,238,230,.06)", color: r === "W" ? GOLD : MUTED, border: `2px solid ${r === "W" ? "rgba(217,184,120,.5)" : "rgba(243,238,230,.14)"}` }}>{r}</div>
);

function MatchupCard({ pv }: { pv: any }) {
  const f = pv.facts, opp = f.game.opponent;
  const last5 = (f.last5 as any[]) ?? [];
  const tor = last5.find((t) => t.team === "TOR")?.games ?? [];
  const oth = last5.find((t) => t.team !== "TOR");
  const win = f.espn_win_probability_raptors;
  return (
    <Portrait pv={pv} label="The matchup">
      <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
        {win != null && !Number.isNaN(win) ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <K size={20} color={MUTED}>Win probability</K>
              <span style={{ fontFamily: MONO, fontSize: 18, color: MUTED }}>ESPN MATCHUP PREDICTOR</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontFamily: MONO, fontSize: 72, color: GOLD }}>{`${win}%`}</span>
              <span style={{ fontFamily: MONO, fontSize: 72, color: SOFT }}>{`${(100 - win).toFixed(1)}%`}</span>
            </div>
            <div style={{ display: "flex", height: 22, borderRadius: 11, background: "rgba(243,238,230,.1)" }}>
              <div style={{ display: "flex", width: `${win}%`, height: 22, borderRadius: 11, background: `linear-gradient(90deg, ${PURPLE}, ${GOLD})` }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 22, color: MUTED }}><span>RAPTORS</span><span>{String(opp).toUpperCase()}</span></div>
          </div>
        ) : null}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <K size={20} color={MUTED}>Last five</K>
          {[["TOR", tor], [oth?.team ?? "OPP", oth?.games ?? []]].map(([t, gs]: any) => (
            <div key={t} style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span style={{ fontFamily: MONO, fontSize: 26, color: SOFT, width: 90 }}>{t}</span>
              {(gs as any[]).slice(0, 5).map((g, i) => <Chip key={i} r={g.result} />)}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {([["Raptors", f.raptors], [opp, f.opponent]] as any[]).map(([n, t]) => (
            <div key={n} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "24px 26px", borderRadius: 26, border: "1.5px solid rgba(243,238,230,.14)", background: "rgba(20,17,28,.7)" }}>
              <span style={{ fontSize: 34, fontWeight: 800 }}>{n}</span>
              <span style={{ fontFamily: MONO, fontSize: 44, color: GOLD, marginTop: 6 }}>{t.record ?? "–"}</span>
              <span style={{ fontFamily: MONO, fontSize: 21, color: MUTED, marginTop: 6 }}>{`${t.ppg} FOR · ${t.allowed_ppg} AGAINST`}</span>
            </div>
          ))}
        </div>
        {f.season_series?.summary ? <span style={{ fontFamily: MONO, fontSize: 22, color: SOFT, letterSpacing: 1 }}>{`SEASON SERIES: ${String(f.season_series.summary).toUpperCase()}`}</span> : null}
      </div>
    </Portrait>
  );
}

function ThingsCard({ pv }: { pv: any }) {
  const s = ((pv.content.sections as any[]) ?? []).slice(0, 3);
  const long = s.reduce((n, x) => n + String(x.body ?? "").length, 0) > 700;
  return (
    <Portrait pv={pv} label="3 things to know">
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {s.map((x, i) => (
          <div key={i} style={{ display: "flex", gap: 22, padding: "26px 28px", borderRadius: 28, border: "1.5px solid rgba(243,238,230,.12)", background: "rgba(20,17,28,.72)" }}>
            <div style={{ display: "flex", width: 46, flexShrink: 0 }}><Serif size={64}>{String(i + 1)}</Serif></div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontFamily: MONO, fontSize: 20, letterSpacing: 2.5, color: GOLD, textTransform: "uppercase" }}>{x.title}</span>
              <span style={{ fontSize: long ? 26 : 29, lineHeight: 1.36, color: INK, marginTop: 8 }}>{x.body}</span>
            </div>
          </div>
        ))}
      </div>
    </Portrait>
  );
}

const trim = (t: string, n: number) => { const w = String(t ?? "").split(/\s+/); return w.length <= n ? t : w.slice(0, n).join(" ").replace(/[,;:]$/, "") + "…"; };

function CallsCard({ pv }: { pv: any }) {
  const picks = ((pv.picks as any[]) ?? []).slice(0, 3);
  const res = new Map(((pv.graded?.results as any[]) ?? []).map((r) => [r.id, r]));
  return (
    <Portrait pv={pv} label={pv.graded ? `Graded · ${pv.graded.hits}/${pv.graded.total}` : "On the record"}>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginBottom: 4 }}>
          <span style={{ fontSize: 54, fontWeight: 800, letterSpacing: -2 }}>The Lab&apos;s</span>
          <Serif size={62}>three calls</Serif>
        </div>
        {picks.map((p) => {
          const big = p.line == null ? (p.call === "yes" ? "YES" : "NO") : `${p.call === "over" ? "OVER" : "UNDER"} ${p.line}`;
          const r: any = res.get(p.id);
          const graded = r && r.hit !== null && r.hit !== undefined;
          return (
            <div key={p.id} style={{ display: "flex", flexDirection: "column", padding: "26px 30px", borderRadius: 28, border: `2px solid ${graded && r.hit ? "rgba(217,184,120,.6)" : "rgba(243,238,230,.13)"}`, background: "rgba(20,17,28,.75)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: MONO, fontSize: 19, letterSpacing: 2, color: MUTED, textTransform: "uppercase" }}>{p.label}</span>
                {graded ? <span style={{ display: "flex", fontFamily: MONO, fontSize: 17, letterSpacing: 2, padding: "6px 14px", borderRadius: 999, background: r.hit ? GOLD : "rgba(243,238,230,.1)", color: r.hit ? "#0B0A0F" : MUTED }}>{`${r.hit ? "CALLED IT" : "MISSED"} · ${r.actual}`}</span> : null}
              </div>
              <span style={{ fontFamily: MONO, fontSize: 52, color: GOLD, marginTop: 8, letterSpacing: -1 }}>{big}</span>
              <span style={{ fontSize: 24, color: SOFT, marginTop: 6, lineHeight: 1.35 }}>{trim(p.why || p.text, 30)}</span>
            </div>
          );
        })}
      </div>
    </Portrait>
  );
}

export function PreviewCard({ kind, pv }: { kind: PreviewCardKind; pv: any }) {
  if (kind === "number") return <NumberCard pv={pv} />;
  if (kind === "matchup") return <MatchupCard pv={pv} />;
  if (kind === "things") return <ThingsCard pv={pv} />;
  return <CallsCard pv={pv} />;
}

// Which cards this preview can actually fill.
export function availableCards(pv: any): PreviewCardKind[] {
  const out: PreviewCardKind[] = [];
  if (oneBig(pv?.content?.one_number)) out.push("number");
  if (pv?.facts?.last5?.length || pv?.facts?.espn_win_probability_raptors != null) out.push("matchup");
  if (pv?.content?.sections?.length) out.push("things");
  if (pv?.picks?.length) out.push("calls");
  return out;
}

// The caption that goes with a shared card.
export function shareText(kind: PreviewCardKind, pv: any) {
  const g = pv.facts.game, opp = g.opponent;
  const vs = `Raptors ${g.home ? "vs" : "at"} ${opp}`;
  if (kind === "number") return `${vs}: the one number that decides it 👀`;
  if (kind === "matchup") return `${vs}, by the numbers`;
  if (kind === "things") return `3 things to know before ${vs} 🦖`;
  return pv.graded ? `The Lab went ${pv.graded.hits}/${pv.graded.total} on ${vs}` : `The Lab's 3 calls for ${vs}. Graded tomorrow.`;
}
