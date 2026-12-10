"use client";
import { useState } from "react";

type G = { date: string; opp: string; home: boolean; wl: string; score: string; margin: number; roll: number };
const WIN = "#C8922E", LOSS = "#7F62D9", INK = "#F3EEE6", GRID = "rgba(243,238,230,.12)", SURF = "#14111C";

// Every game's final margin (bars) with the 5-game rolling average (line), one shared points axis.
export default function MarginChart({ games, wide = false }: { games: G[]; wide?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!games.length) return null;
  const W = wide ? 1040 : 520, H = wide ? 260 : 300, padL = 36, padR = 44, padT = 16, padB = 16;
  const max = Math.max(10, ...games.map((g) => Math.abs(g.margin)));
  const top = Math.ceil(max / 10) * 10;
  const y = (v: number) => padT + ((top - v) / (2 * top)) * (H - padT - padB);
  const slot = (W - padL - padR) / games.length;
  const bw = Math.min(24, slot - 2);
  const x = (i: number) => padL + slot * i + slot / 2;
  const line = games.map((g, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(g.roll).toFixed(1)}`).join(" ");
  const ticks = [top, top / 2, 0, -top / 2, -top];
  const h = hover == null ? null : games[hover];
  const fmtD = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric" });
  return (
    <figure style={{ margin: 0, position: "relative" }}>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 8, fontSize: 13 }} className="soft">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: WIN }} />Win margin</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: LOSS }} />Loss margin</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 16, height: 2, background: INK }} />5-game average</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Point margin in every game this season, with a 5-game rolling average" onMouseLeave={() => setHover(null)} style={{ display: "block", overflow: "visible" }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={t === 0 ? "rgba(243,238,230,.35)" : GRID} strokeWidth={1} />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize={13} fill="#A8A29A" fontFamily="JetBrains Mono, monospace">{t > 0 ? `+${t}` : t}</text>
          </g>
        ))}
        {games.map((g, i) => {
          const y0 = y(0), y1 = y(g.margin), top_ = Math.min(y0, y1), hgt = Math.max(2, Math.abs(y1 - y0));
          const r = Math.min(4, hgt / 2);
          // Rounded at the data end, square at the baseline.
          const up = g.margin >= 0, x0 = x(i) - bw / 2;
          const d = up
            ? `M${x0},${y0} V${top_ + r} Q${x0},${top_} ${x0 + r},${top_} H${x0 + bw - r} Q${x0 + bw},${top_} ${x0 + bw},${top_ + r} V${y0} Z`
            : `M${x0},${y0} V${y0 + hgt - r} Q${x0},${y0 + hgt} ${x0 + r},${y0 + hgt} H${x0 + bw - r} Q${x0 + bw},${y0 + hgt} ${x0 + bw},${y0 + hgt - r} V${y0} Z`;
          return <path key={i} d={d} fill={up ? WIN : LOSS} opacity={hover == null || hover === i ? 1 : 0.45} />;
        })}
        <path d={line} fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {(() => { const i = games.length - 1; return <circle cx={x(i)} cy={y(games[i].roll)} r={4.5} fill={INK} stroke={SURF} strokeWidth={2} />; })()}
        <text x={x(games.length - 1) + bw / 2 + 6} y={y(games[games.length - 1].roll) + 5} textAnchor="start" fontSize={14} fill={INK} fontFamily="JetBrains Mono, monospace">{games[games.length - 1].roll > 0 ? "+" : ""}{games[games.length - 1].roll}</text>
        {games.map((g, i) => (
          <rect key={`h${i}`} x={padL + slot * i} y={padT} width={slot} height={H - padT - padB} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} style={{ cursor: "pointer" }} />
        ))}
        {hover != null ? <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="rgba(243,238,230,.35)" strokeWidth={1} pointerEvents="none" /> : null}
      </svg>
      <div aria-live="polite" style={{ minHeight: 22, fontSize: 14, marginTop: 6 }} className="soft">
        {h ? <><b style={{ color: INK }}>{fmtD(h.date)} {h.home ? "vs" : "@"} {h.opp}</b> · {h.wl} {h.score} ({h.margin > 0 ? "+" : ""}{h.margin}) · 5-game avg {h.roll > 0 ? "+" : ""}{h.roll}</> : "Tap or hover any game."}
      </div>
      <details style={{ marginTop: 6 }}>
        <summary className="k muted" style={{ cursor: "pointer", fontSize: 11 }}>Show as table</summary>
        <div className="scroll" style={{ marginTop: 8 }}>
          <table className="t"><thead><tr><th>Date</th><th>Opponent</th><th>Result</th><th>Margin</th><th>5-game avg</th></tr></thead>
            <tbody>{games.map((g) => <tr key={g.date}><td>{fmtD(g.date)}</td><td>{g.home ? "vs" : "@"} {g.opp}</td><td>{g.wl} {g.score}</td><td>{g.margin > 0 ? "+" : ""}{g.margin}</td><td>{g.roll > 0 ? "+" : ""}{g.roll}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
