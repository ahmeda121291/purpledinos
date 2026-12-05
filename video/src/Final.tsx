// Post-game Final Reel, 15 s: score, top 3 Lab grades, what decided it.
import React from "react";
import { interpolate, Sequence, useCurrentFrame } from "remotion";
import { Box, fadeUp, Frame, GOLD, gradeColor, INK, K, LILAC, MONO, MUTED, RED, GREEN, SOFT, useIn } from "./kit";

export type FinalData = {
  dateLong: string; opp: string; home: boolean; won: boolean; us: number; them: number; record: string; streak: number; venue?: string | null;
  top: { name: string; lab: string; pts: number; reb: number; ast: number; fgm: number; fga: number; min: number; normal?: string }[];
  deciders: (string | number)[][]; // [label, Toronto, opponent, optional 1 = Toronto better / -1 = opponent better]
};

// Fades a scene out over its last 12 frames.
function useOut(len: number) {
  const f = useCurrentFrame();
  return interpolate(f, [len - 12, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

function Score({ d, len }: { d: FinalData; len: number }) {
  const f = useCurrentFrame();
  const out = useOut(len);
  const count = (n: number) => Math.round(interpolate(f, [8, 50], [0, n], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const rows: [string, number, boolean][] = [["Raptors", d.us, d.won], [d.opp, d.them, !d.won]];
  const ctx = useIn(55);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 40, opacity: out }}>
      <div style={fadeUp(useIn(2))}><K size={28} color={MUTED}>{d.dateLong}</K></div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {rows.map(([n, s, w], i) => {
          const p = useIn(4 + i * 6);
          return (
            <div key={n} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", ...fadeUp(p, 60) }}>
              <span style={{ fontWeight: 800, fontSize: 118, letterSpacing: -4, color: w ? INK : MUTED }}>{n}</span>
              <span style={{ fontFamily: MONO, fontSize: 176, lineHeight: 1, color: w ? GOLD : MUTED, fontVariantNumeric: "tabular-nums" }}>{count(s)}</span>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 38, color: SOFT, lineHeight: 1.3, ...fadeUp(ctx) }}>
        {`${d.home ? "Home" : "Away"}${d.venue ? ` · ${d.venue}` : ""}`}<br />
        {`Toronto is ${d.record}${d.streak >= 2 ? `, ${d.streak} straight ${d.won ? "wins" : "losses"}` : ""}`}
      </div>
    </div>
  );
}

function Grades({ d, len }: { d: FinalData; len: number }) {
  const out = useOut(len);
  const f = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28, opacity: out }}>
      <div style={fadeUp(useIn(0))}>
        <K size={26}>The Lab's grades</K>
        <div style={{ fontWeight: 800, fontSize: 80, letterSpacing: -2, lineHeight: 1.05, marginTop: 10 }}>Top 3 tonight</div>
      </div>
      {d.top.map((p, i) => {
        const at = 14 + i * 38;
        const enter = useIn(at);
        const stamp = useIn(at + 10, 9);
        const scale = interpolate(stamp, [0, 1], [1.8, 1]);
        return (
          <Box key={p.name} style={{ flexDirection: "row", alignItems: "center", gap: 30, ...fadeUp(enter, 80) }}>
            <div style={{ width: 150, height: 150, flex: "none", borderRadius: 26, display: "flex", alignItems: "center", justifyContent: "center", border: `3px solid ${gradeColor(p.lab)}`, fontWeight: 800, fontSize: 80, color: gradeColor(p.lab), transform: `scale(${scale})`, opacity: f >= at + 10 ? 1 : 0 }}>{p.lab}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
              <span style={{ fontWeight: 800, fontSize: 50, letterSpacing: -1 }}>{p.name}</span>
              <span style={{ fontFamily: MONO, fontSize: 28, color: SOFT }}>{p.pts} PTS · {p.reb} REB · {p.ast} AST · {p.fgm}/{p.fga} FG</span>
              {p.normal ? <span style={{ fontSize: 29, color: LILAC }}>vs his normal: {p.normal}</span> : null}
            </div>
          </Box>
        );
      })}
    </div>
  );
}

// "21 of 31" and "8/21" compare by makes; "45.5%" and plain counts by value. Bars are scaled to the larger side.
const val = (v: string) => { const m = String(v).match(/^(\d+)(?: of |\/)(\d+)$/); return m ? +m[1] : parseFloat(String(v)) || 0; };

function Decided({ d }: { d: FinalData }) {
  const f = useCurrentFrame();
  const cta = useIn(62);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
      <div style={fadeUp(useIn(0))}>
        <K size={26}>What decided it</K>
        <div style={{ fontWeight: 800, fontSize: 80, letterSpacing: -2, lineHeight: 1.05, marginTop: 10 }}>{d.won ? "How they won it" : "Where it got away"}</div>
      </div>
      {d.deciders.map(([label, tor, opp, flag], i) => {
        const p = useIn(12 + i * 16);
        const grow = interpolate(f, [18 + i * 16, 48 + i * 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const a = val(String(tor)), b = val(String(opp)), max = Math.max(a, b, 1), better = flag != null ? Number(flag) >= 0 : a >= b;
        return (
          <Box key={String(label)} style={{ gap: 18, ...fadeUp(p, 60) }}>
            <span style={{ fontWeight: 600, fontSize: 40 }}>{label}</span>
            {[["Toronto", tor, (92 * a) / max, better], [d.opp, opp, (92 * b) / max, !better]].map(([n, v, x, w]: any) => (
              <div key={n} style={{ display: "grid", gridTemplateColumns: "210px 1fr 230px", alignItems: "center", gap: 20 }}>
                <span style={{ fontSize: 32, color: SOFT }}>{n}</span>
                <div style={{ height: 26, borderRadius: 13, background: "rgba(243,238,230,.08)" }}>
                  <div style={{ height: 26, borderRadius: 13, width: `${x * grow}%`, background: w ? GREEN : n === "Toronto" ? RED : MUTED }} />
                </div>
                <span style={{ fontFamily: MONO, fontSize: 32, textAlign: "right", color: INK }}>{v}</span>
              </div>
            ))}
          </Box>
        );
      })}
      <div style={{ fontSize: 40, lineHeight: 1.3, color: GOLD, fontWeight: 600, ...fadeUp(cta) }}>Every grade and the full box score: link in bio</div>
    </div>
  );
}

export const FINAL_LEN = 450;
export function FinalReel(d: FinalData) {
  return (
    <Frame label={d.won ? "Final · Win" : "Final · Loss"}>
      <Sequence durationInFrames={125} layout="none"><Score d={d} len={125} /></Sequence>
      <Sequence from={125} durationInFrames={190} layout="none"><Grades d={d} len={190} /></Sequence>
      <Sequence from={315} durationInFrames={135} layout="none"><Decided d={d} /></Sequence>
    </Frame>
  );
}
