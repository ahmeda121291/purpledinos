// Quote Reel, 10-18 s: a postgame quote, word for word, credited to the speaker and the writer who reported it,
// then the number behind it. Text only: no audio, footage or likeness of anyone.
import React from "react";
import { interpolate, Sequence, useCurrentFrame } from "remotion";
import { Box, fadeUp, Frame, GOLD, GREEN, INK, K, LILAC, MONO, MUTED, RED, SERIF, SOFT, useIn } from "./kit";

export type QuoteData = {
  speaker: string; role: string; quote: string; context: string; credit: string; opp: string;
  rows: (string | number)[][]; // [label, Toronto, opponent, 1 = Toronto better / -1 = opponent better / 0]
  player?: { name: string; line: (string | number)[][] } | null;
};

const words = (s: string) => s.trim().split(/\s+/);
export const quoteLen = (d: QuoteData) => sayLen(d) + 165;
const sayLen = (d: QuoteData) => Math.min(390, Math.max(195, Math.round((words(d.quote).length / 2.6 + 3) * 30)));

function Credit({ d, at }: { d: QuoteData; at: number }) {
  return <div style={{ fontSize: 30, color: MUTED, ...fadeUp(useIn(at)) }}>Quote via {d.credit}</div>;
}

function Say({ d, len }: { d: QuoteData; len: number }) {
  const f = useCurrentFrame();
  const w = words(d.quote);
  const size = w.length <= 12 ? 88 : w.length <= 22 ? 72 : w.length <= 32 ? 62 : 54;
  // Words come in over the first ~55% of the scene, then the quote holds.
  const per = Math.max(2, Math.floor((len * 0.55 - 20) / w.length));
  const out = interpolate(f, [len - 12, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 34, opacity: out }}>
      <div style={fadeUp(useIn(2))}>
        <div style={{ fontWeight: 800, fontSize: 58, letterSpacing: -1.5, lineHeight: 1.05 }}>{d.speaker}</div>
        <K size={24} color={LILAC} style={{ marginTop: 10 }}>{d.role}</K>
      </div>
      <div style={{ position: "relative", paddingLeft: 8, marginTop: 50 }}>
        <div style={{ position: "absolute", left: -18, top: -95, fontFamily: SERIF, fontStyle: "italic", fontSize: 260, color: GOLD, opacity: 0.35 * useIn(6), lineHeight: 1 }}>“</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: size, lineHeight: 1.18, color: INK }}>
          {w.map((x, i) => {
            const p = interpolate(f, [14 + i * per, 22 + i * per], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return <span key={i} style={{ opacity: 0.12 + 0.88 * p }}>{x}{i < w.length - 1 ? " " : ""}</span>;
          })}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 34, color: SOFT, ...fadeUp(useIn(20)) }}>{d.context}</div>
        <Credit d={d} at={26} />
      </div>
    </div>
  );
}

const val = (v: string) => { const m = String(v).match(/^(\d+)(?: of |\/)(\d+)$/); return m ? +m[1] : parseFloat(String(v)) || 0; };

function Numbers({ d }: { d: QuoteData }) {
  const f = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
      <div style={fadeUp(useIn(0))}>
        <K size={26}>The box score</K>
        <div style={{ fontWeight: 800, fontSize: 76, letterSpacing: -2, lineHeight: 1.05, marginTop: 10 }}>The numbers behind it</div>
      </div>
      {d.rows.map(([label, tor, opp, flag], i) => {
        const p = useIn(10 + i * 14);
        const grow = interpolate(f, [16 + i * 14, 46 + i * 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const a = val(String(tor)), b = val(String(opp)), max = Math.max(a, b, 1), better = Number(flag) >= 0;
        return (
          <Box key={String(label)} style={{ gap: 18, ...fadeUp(p, 60) }}>
            <span style={{ fontWeight: 600, fontSize: 40 }}>{label}</span>
            {[["Toronto", tor, (92 * a) / max, better], [d.opp, opp, (92 * b) / max, !better]].map(([n, v, x, w]: any) => (
              <div key={n} style={{ display: "grid", gridTemplateColumns: "230px 1fr 200px", alignItems: "center", gap: 20 }}>
                <span style={{ fontSize: 32, color: SOFT }}>{n}</span>
                <div style={{ height: 26, borderRadius: 13, background: "rgba(243,238,230,.08)" }}>
                  <div style={{ height: 26, borderRadius: 13, width: `${x * grow}%`, background: w ? GREEN : n === "Toronto" ? RED : MUTED }} />
                </div>
                <span style={{ fontFamily: MONO, fontSize: 34, textAlign: "right", color: INK }}>{v}</span>
              </div>
            ))}
          </Box>
        );
      })}
      {d.player ? (
        <Box gold style={{ gap: 16, ...fadeUp(useIn(40), 60) }}>
          <span style={{ fontWeight: 600, fontSize: 40 }}>{d.player.name}</span>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            {d.player.line.map(([v, k]) => (
              <div key={String(k)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <span style={{ fontFamily: MONO, fontSize: 46, color: GOLD }}>{v}</span>
                <K size={20} color={SOFT}>{k}</K>
              </div>
            ))}
          </div>
        </Box>
      ) : null}
      <Credit d={d} at={56} />
    </div>
  );
}

export function QuoteReel(d: QuoteData) {
  const say = sayLen(d);
  return (
    <Frame label="Postgame · Quote">
      <Sequence durationInFrames={say} layout="none"><Say d={d} len={say} /></Sequence>
      <Sequence from={say} layout="none"><Numbers d={d} /></Sequence>
    </Frame>
  );
}
