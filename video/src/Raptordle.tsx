// Raptordle Reel, 10 s: one way to solve yesterday's puzzle, tile by tile, then today's is live.
import React from "react";
import { interpolate, Sequence, useCurrentFrame } from "remotion";
import { fadeUp, Frame, GOLD, INK, K, MONO, MUTED, SOFT, GREEN, useIn } from "./kit";

type P = { name: string; debut: number; seasons: number; gp: number; ppg: number; rpg: number; apg: number };
export type RaptordleData = { no: number; today: number; answer: P; guesses: P[] };

// Same columns and "close" ranges as the game (web/lib/raptordle.ts).
const COLS: { key: keyof P; label: string; close: number; fmt: (v: number) => string }[] = [
  { key: "debut", label: "Debut", close: 2, fmt: (v) => `'${String(v).slice(2)}` },
  { key: "seasons", label: "Yrs", close: 1, fmt: (v) => String(v) },
  { key: "gp", label: "Games", close: 40, fmt: (v) => String(v) },
  { key: "ppg", label: "PPG", close: 2, fmt: (v) => v.toFixed(1) },
  { key: "rpg", label: "RPG", close: 1.5, fmt: (v) => v.toFixed(1) },
  { key: "apg", label: "APG", close: 1, fmt: (v) => v.toFixed(1) },
];
const AMBER = "#E8C15A";
function cell(g: P, a: P, c: (typeof COLS)[number]) {
  const gv = Number(g[c.key]), av = Number(a[c.key]), diff = av - gv;
  const exact = Math.abs(diff) < 0.05;
  return { v: c.fmt(gv), hit: exact ? "exact" : Math.abs(diff) <= c.close ? "close" : "miss", dir: exact ? "" : diff > 0 ? "↑" : "↓" };
}
const fill = { exact: GREEN, close: AMBER, miss: "rgba(243,238,230,.10)" } as Record<string, string>;
const ink = { exact: "#0A090C", close: "#0A090C", miss: INK } as Record<string, string>;

const ROW0 = 26, ROW_GAP = 30, TILE_GAP = 4;

function Board({ d }: { d: RaptordleData }) {
  const f = useCurrentFrame();
  const solvedAt = ROW0 + (d.guesses.length - 1) * ROW_GAP + COLS.length * TILE_GAP + 8;
  const done = useIn(solvedAt, 12);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
      <div style={fadeUp(useIn(0))}>
        <K size={26}>Raptordle #{d.no} · yesterday</K>
        <div style={{ fontWeight: 800, fontSize: 76, letterSpacing: -2, lineHeight: 1.05, marginTop: 10 }}>One way to solve it</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 12, ...fadeUp(useIn(10)) }}>
        {COLS.map((c) => <K key={c.key} size={20} color={MUTED} style={{ textAlign: "center", letterSpacing: 1 }}>{c.label}</K>)}
      </div>
      {d.guesses.map((g, r) => {
        const at = ROW0 + r * ROW_GAP;
        const name = useIn(at - 4);
        return (
          <div key={g.name} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 32, fontWeight: 600, color: SOFT, ...fadeUp(name, 20) }}>{g.name}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 12 }}>
              {COLS.map((c, i) => {
                const x = cell(g, d.answer, c);
                const t = interpolate(f, [at + i * TILE_GAP, at + i * TILE_GAP + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                const shown = t > 0.5;
                return (
                  <div key={c.key} style={{ height: 92, borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
                    transform: `rotateX(${(1 - t) * 90}deg)`, opacity: t === 0 ? 0 : 1,
                    background: shown ? fill[x.hit] : "rgba(243,238,230,.06)", color: ink[x.hit], fontFamily: MONO, fontSize: 32, fontWeight: 500 }}>
                    {shown ? <>{x.v}<span style={{ fontSize: 26 }}>{x.dir}</span></> : null}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div style={{ fontSize: 44, fontWeight: 800, color: GREEN, ...fadeUp(done) }}>{d.answer.name}, in {d.guesses.length}.</div>
    </div>
  );
}

function Today({ d }: { d: RaptordleData }) {
  const a = useIn(0), b = useIn(10), c = useIn(22);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      <div style={fadeUp(a)}><K size={26}>Today</K></div>
      <div style={{ fontWeight: 800, fontSize: 116, letterSpacing: -4, lineHeight: 1, ...fadeUp(b, 60) }}>Raptordle<br /><span style={{ color: GOLD, fontFamily: MONO, fontWeight: 500 }}>#{d.today}</span> is live</div>
      <div style={{ fontSize: 42, lineHeight: 1.35, color: SOFT, ...fadeUp(c) }}>One mystery Raptor from 1995 to today. Eight guesses. Green is exact, yellow is close, arrows point the way.</div>
      <div style={{ fontSize: 44, color: GOLD, fontWeight: 600, ...fadeUp(useIn(34)) }}>Play free: link in bio</div>
    </div>
  );
}

export const RAPTORDLE_LEN = 330;
export function RaptordleReel(d: RaptordleData) {
  const boardLen = 225;
  return (
    <Frame label={`Raptordle #${d.today}`}>
      <Sequence durationInFrames={boardLen} layout="none"><Fade len={boardLen}><Board d={d} /></Fade></Sequence>
      <Sequence from={boardLen} layout="none"><Today d={d} /></Sequence>
    </Frame>
  );
}
function Fade({ len, children }: { len: number; children: React.ReactNode }) {
  const f = useCurrentFrame();
  return <div style={{ opacity: interpolate(f, [len - 12, len], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>{children}</div>;
}
