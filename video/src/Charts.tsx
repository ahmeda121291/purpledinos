// Chart Reels (Dec 6, 2026): Record Watch pace, Duel, Countdown, Trend, Count-up.
// Data comes from web/lib/video/charts.ts; the Monday and Sunday races use Race.tsx.
import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { Box, fadeUp, Frame, GOLD, GREEN, INK, K, LILAC, MONO, MUTED, PURPLE, RED, SOFT, useIn } from "./kit";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.inOut(Easing.cubic);
const comma = (n: number) => Math.round(n).toLocaleString("en-US");
const last = (n: string) => String(n).split(" ").slice(-1)[0];

function Head({ sub, title, at = 0, size = 72 }: { sub: string; title: string; at?: number; size?: number }) {
  const p = useIn(at);
  return (
    <div style={fadeUp(p)}>
      <K size={24}>{sub}</K>
      <div style={{ fontWeight: 800, fontSize: size, letterSpacing: -2, lineHeight: 1.05, marginTop: 10 }}>{title}</div>
    </div>
  );
}

function End({ lines, at }: { lines: string[]; at: number }) {
  const f = useCurrentFrame();
  const p = useIn(at);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, minHeight: 120, ...fadeUp(f >= at ? p : 0) }}>
      {lines.map((l, k) => <span key={k} style={{ fontSize: k ? 34 : 40, lineHeight: 1.3, color: k ? SOFT : INK, fontWeight: k ? 400 : 600 }}>{l}</span>)}
    </div>
  );
}

// ---------- Record Watch: two running totals, game by game ----------
export type PaceData = {
  title: string; sub: string; unit: string; rank: number; end: string[];
  a: { name: string; total: number; games: number; series: number[] };
  b: { name: string; total: number; games: number; series: number[] };
};
export const PACE_LEN = 480;
const DRAW = [24, 300];

export function PaceReel(d: PaceData) {
  const f = useCurrentFrame();
  const W = 936, H = 600, PADL = 8, PADB = 10;
  const maxG = Math.max(d.a.games, d.b.games);
  const maxV = Math.max(d.a.total, d.b.total) * 1.04;
  const prog = ease(interpolate(f, DRAW, [0, 1], clamp));
  const gNow = 1 + prog * (maxG - 1);
  const pts = (s: { games: number; series: number[] }) => s.series.map((v, i) => [1 + (i * (s.games - 1)) / Math.max(1, s.series.length - 1), v] as [number, number]);
  const X = (g: number) => PADL + ((g - 1) / Math.max(1, maxG - 1)) * (W - PADL * 2);
  const Y = (v: number) => H - PADB - (v / maxV) * (H - PADB * 2);
  // The line up to the current game, ending exactly at gNow.
  function path(s: { games: number; series: number[] }) {
    const p = pts(s);
    const out: [number, number][] = [];
    for (let i = 0; i < p.length; i++) {
      if (p[i][0] <= gNow) out.push(p[i]);
      else { if (i > 0) { const [g0, v0] = p[i - 1], [g1, v1] = p[i]; out.push([gNow, v0 + ((v1 - v0) * (gNow - g0)) / (g1 - g0)]); } break; }
    }
    return out;
  }
  const pa = path(d.a), pb = path(d.b);
  const d3 = (p: [number, number][]) => p.map(([g, v], i) => `${i ? "L" : "M"}${X(g).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  const tip = (p: [number, number][]) => p[p.length - 1];
  const ta = tip(pa), tb = tip(pb);
  const chart = useIn(14);
  const legend = (name: string, color: string, v: number | undefined, done: boolean, total: number) => (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ width: 34, height: 8, borderRadius: 4, background: color }} />
      <span style={{ fontSize: 36, fontWeight: 600, color: INK }}>{name}</span>
      <span style={{ fontFamily: MONO, fontSize: 34, color, marginLeft: "auto" }}>{comma(done ? total : v ?? 0)}</span>
    </div>
  );
  const done = f >= DRAW[1];
  return (
    <Frame label="Record Watch">
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <Head sub={d.sub} title={d.title} size={64} />
        <div style={{ display: "flex", flexDirection: "column", gap: 10, ...fadeUp(chart) }}>
          {legend(d.a.name, GOLD, ta?.[1], done && d.a.games <= gNow, d.a.total)}
          {legend(d.b.name, LILAC, tb?.[1], done && d.b.games <= gNow, d.b.total)}
        </div>
        <Box style={{ padding: "26px 22px 18px", ...fadeUp(chart) }}>
          <svg width={W} height={H} style={{ overflow: "visible" }}>
            {[0.25, 0.5, 0.75, 1].map((q) => (
              <g key={q}>
                <line x1={0} x2={W} y1={Y(maxV * q / 1.04)} y2={Y(maxV * q / 1.04)} stroke="rgba(243,238,230,.08)" strokeWidth={2} />
                <text x={W} y={Y(maxV * q / 1.04) - 10} textAnchor="end" fill={MUTED} fontFamily={MONO} fontSize={22}>{comma((maxV * q) / 1.04)}</text>
              </g>
            ))}
            <path d={d3(pb)} fill="none" stroke={LILAC} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />
            <path d={d3(pa)} fill="none" stroke={GOLD} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" />
            {tb ? <circle cx={X(tb[0])} cy={Y(tb[1])} r={11} fill={LILAC} /> : null}
            {ta ? <circle cx={X(ta[0])} cy={Y(ta[1])} r={14} fill={GOLD} stroke="#0A090C" strokeWidth={4} /> : null}
          </svg>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
            <K size={20} color={MUTED}>Game 1</K>
            <K size={20} color={SOFT}>Game {comma(gNow)}</K>
          </div>
        </Box>
        <End lines={d.end} at={DRAW[1] + 12} />
      </div>
    </Frame>
  );
}

// ---------- Duel: two careers, seven numbers ----------
export type DuelData = {
  title: string; sub: string; winsA: number; winsB: number;
  a: { name: string; span: string; gp: number }; b: { name: string; span: string; gp: number };
  rows: { label: string; a: number; b: number; fa: string; fb: string; win: number }[];
};
export const DUEL_LEN = 450;

export function DuelReel(d: DuelData) {
  const f = useCurrentFrame();
  const side = (s: DuelData["a"], align: "left" | "right", at: number) => {
    const p = useIn(at);
    return (
      <div style={{ flex: 1, textAlign: align, ...fadeUp(p, 50) }}>
        <div style={{ fontWeight: 800, fontSize: 52, letterSpacing: -1, lineHeight: 1.05 }}>{s.name}</div>
        <K size={20} color={MUTED} style={{ marginTop: 10 }}>{s.span} · {comma(s.gp)} games</K>
      </div>
    );
  };
  const tally = useIn(40 + d.rows.length * 26 + 10);
  const tallyOn = f >= 40 + d.rows.length * 26 + 10;
  return (
    <Frame label="This or that">
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <Head sub={d.sub} title={d.title} size={84} />
        <div style={{ display: "flex", gap: 30, alignItems: "flex-start" }}>
          {side(d.a, "left", 8)}
          <div style={{ fontFamily: "Instrument Serif", fontStyle: "italic", fontSize: 54, color: GOLD, paddingTop: 2 }}>vs</div>
          {side(d.b, "right", 14)}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {d.rows.map((r, i) => {
            const at = 40 + i * 26;
            const p = useIn(at);
            const fill = ease(interpolate(f, [at + 4, at + 26], [0, 1], clamp));
            const max = Math.max(Math.abs(r.a), Math.abs(r.b), 0.001);
            const bar = (v: number, w: boolean, dir: "l" | "r") => (
              <div style={{ flex: 1, height: 20, display: "flex", justifyContent: dir === "l" ? "flex-end" : "flex-start" }}>
                <div style={{ width: `${Math.max(3, (Math.abs(v) / max) * 100 * fill)}%`, height: 20, borderRadius: 10, background: w ? GOLD : "rgba(107,63,212,.7)" }} />
              </div>
            );
            return (
              <div key={r.label} style={{ display: "flex", flexDirection: "column", gap: 8, ...fadeUp(p, 30) }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: MONO, fontSize: 40, color: r.win > 0 ? GOLD : SOFT }}>{r.fa}</span>
                  <K size={22} color={MUTED}>{r.label}</K>
                  <span style={{ fontFamily: MONO, fontSize: 40, color: r.win < 0 ? GOLD : SOFT }}>{r.fb}</span>
                </div>
                <div style={{ display: "flex", gap: 12 }}>{bar(r.a, r.win > 0, "l")}{bar(r.b, r.win < 0, "r")}</div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", ...fadeUp(tallyOn ? tally : 0) }}>
          <span style={{ fontFamily: MONO, fontSize: 64, color: d.winsA >= d.winsB ? GOLD : MUTED }}>{d.winsA}</span>
          <span style={{ fontSize: 40, fontWeight: 600 }}>Who's your pick?</span>
          <span style={{ fontFamily: MONO, fontSize: 64, color: d.winsB >= d.winsA ? GOLD : MUTED }}>{d.winsB}</span>
        </div>
      </div>
    </Frame>
  );
}

// ---------- Countdown: #5 to #1 ----------
export type CountdownData = {
  title: string; sub: string; unit: string;
  items: { rank: number; name: string; sub: string; v: number; label: string; detail: string }[];
};
const STEP = 48, FIRST = 36;
export const COUNTDOWN_LEN = FIRST + 5 * STEP + 150;

export function CountdownReel(d: CountdownData) {
  const f = useCurrentFrame();
  const max = Math.max(...d.items.map((x) => x.v), 0.001);
  const min = Math.min(...d.items.map((x) => x.v));
  // Shown top to bottom as #1..#5, revealed from the bottom up.
  return (
    <Frame label="Countdown">
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <Head sub={d.sub} title={d.title} size={66} />
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {d.items.map((it, i) => {
            const at = FIRST + (d.items.length - 1 - i) * STEP;
            const p = useIn(at, 14);
            const top = it.rank === 1;
            const w = 0.35 + 0.65 * ((it.v - min * 0.9) / Math.max(0.001, max - min * 0.9));
            const fill = ease(interpolate(f, [at + 6, at + 30], [0, 1], clamp));
            return (
              <Box key={it.rank} gold={top} style={{ flexDirection: "row", alignItems: "center", gap: 24, padding: top ? "30px 30px" : "22px 28px", opacity: f >= at ? 1 : 0, ...(f >= at ? fadeUp(p, 70) : {}) }}>
                <span style={{ fontFamily: MONO, fontSize: top ? 76 : 56, color: top ? GOLD : MUTED, width: top ? 92 : 72 }}>{it.rank}</span>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
                    <span style={{ fontWeight: 800, fontSize: top ? 50 : 40, letterSpacing: -1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.name}</span>
                    <span style={{ fontFamily: MONO, fontSize: top ? 52 : 40, color: top ? GOLD : INK, whiteSpace: "nowrap" }}>{it.label}</span>
                  </div>
                  <span style={{ fontSize: 26, color: SOFT, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.sub} · {it.detail}</span>
                  <div style={{ height: 10, borderRadius: 5, background: "rgba(243,238,230,.08)" }}>
                    <div style={{ width: `${w * fill * 100}%`, height: 10, borderRadius: 5, background: top ? GOLD : PURPLE }} />
                  </div>
                </div>
              </Box>
            );
          })}
        </div>
        <K size={22} color={MUTED} style={{ opacity: f >= FIRST + 5 * STEP ? 1 : 0 }}>Ranked by {d.unit} · regular season, as a Raptor</K>
      </div>
    </Frame>
  );
}

// ---------- Trend: season vs last 10 ----------
export type TrendData = {
  title: string; sub: string; unit: string; pct: boolean; sign: boolean; dp: number; end: string[];
  rows: { name: string; season: number; last: number; delta: number; fs: string; fl: string; fd: string }[];
};
export const TREND_LEN = 450;

export function TrendReel(d: TrendData) {
  const f = useCurrentFrame();
  const vals = d.rows.flatMap((r) => [r.season, r.last]);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = Math.max(0.5, (hi - lo) * 0.12);
  const S = (v: number) => (v - (lo - pad)) / (hi - lo + 2 * pad);
  const move = ease(interpolate(f, [70, 190], [0, 1], clamp));
  return (
    <Frame label="Trend">
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <Head sub={d.sub} title={d.title} size={70} />
        <div style={{ display: "flex", gap: 28, ...fadeUp(useIn(10)) }}>
          <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 28, color: SOFT }}><span style={{ width: 22, height: 22, borderRadius: 11, border: `3px solid ${MUTED}` }} />Season</span>
          <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 28, color: SOFT }}><span style={{ width: 22, height: 22, borderRadius: 11, background: GOLD }} />Last 10</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {d.rows.map((r, i) => {
            const p = useIn(16 + i * 6);
            const up = r.delta > 0;
            const c = r.delta === 0 ? SOFT : up ? GREEN : RED;
            const x0 = S(r.season), x1 = S(r.last), xn = x0 + (x1 - x0) * move;
            return (
              <div key={r.name} style={{ display: "flex", flexDirection: "column", gap: 8, ...fadeUp(p, 30) }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontSize: 34, fontWeight: 600 }}>{r.name}</span>
                  <span style={{ fontFamily: MONO, fontSize: 30, color: SOFT }}>{r.fs} → <span style={{ color: f >= 190 ? c : SOFT }}>{r.fl}</span></span>
                </div>
                <div style={{ position: "relative", height: 30 }}>
                  <div style={{ position: "absolute", left: 0, right: 0, top: 13, height: 4, borderRadius: 2, background: "rgba(243,238,230,.1)" }} />
                  <div style={{ position: "absolute", top: 11, height: 8, borderRadius: 4, background: c, opacity: 0.6, left: `${Math.min(x0, xn) * 100}%`, width: `${Math.abs(xn - x0) * 100}%` }} />
                  <div style={{ position: "absolute", top: 3, left: `calc(${x0 * 100}% - 12px)`, width: 24, height: 24, borderRadius: 12, border: `3px solid ${MUTED}`, background: "#0A090C" }} />
                  <div style={{ position: "absolute", top: 1, left: `calc(${xn * 100}% - 14px)`, width: 28, height: 28, borderRadius: 14, background: GOLD, opacity: f >= 60 ? 1 : 0 }} />
                </div>
              </div>
            );
          })}
        </div>
        <End lines={d.end} at={205} />
      </div>
    </Frame>
  );
}

// ---------- Count-up: one big number, then the top five ----------
export type CountupData = { title: string; sub: string; unit: string; sign: string; items: { name: string; v: number }[] };
export const COUNTUP_LEN = 420;

export function CountupReel(d: CountupData) {
  const f = useCurrentFrame();
  const top = d.items[0];
  const n = Math.round(top.v * Easing.out(Easing.cubic)(interpolate(f, [24, 120], [0, 1], clamp)));
  const who = useIn(118);
  const max = Math.max(...d.items.map((x) => x.v), 1);
  return (
    <Frame label="Franchise leaders">
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <Head sub={d.sub} title={d.title} size={70} />
        <Box gold style={{ padding: "34px 34px" }}>
          <div style={{ fontFamily: MONO, fontSize: 200, lineHeight: 1, color: GOLD, fontVariantNumeric: "tabular-nums", letterSpacing: -6 }}>{d.sign}{comma(n)}</div>
          <div style={{ fontSize: 40, fontWeight: 600, marginTop: 14, ...fadeUp(f >= 118 ? who : 0) }}>{top.name}, {d.unit}</div>
        </Box>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {d.items.map((it, i) => {
            const at = 150 + i * 16;
            const p = useIn(at);
            const fill = ease(interpolate(f, [at + 2, at + 30], [0, 1], clamp));
            return (
              <div key={it.name} style={{ display: "flex", alignItems: "center", gap: 18, opacity: f >= at ? 1 : 0, ...(f >= at ? fadeUp(p, 30) : {}) }}>
                <span style={{ fontFamily: MONO, fontSize: 30, color: MUTED, width: 40 }}>{i + 1}</span>
                <div style={{ flex: 1, position: "relative", height: 64, borderRadius: 14, overflow: "hidden", background: "rgba(243,238,230,.05)" }}>
                  <div style={{ position: "absolute", inset: 0, width: `${(it.v / max) * fill * 100}%`, borderRadius: 14, background: i ? `linear-gradient(90deg, #3A2378, ${PURPLE})` : `linear-gradient(90deg, #B8954F, ${GOLD})` }} />
                  <span style={{ position: "absolute", left: 22, top: 12, fontSize: 32, fontWeight: 600, color: i ? INK : "#0A090C", whiteSpace: "nowrap" }}>{it.name}</span>
                </div>
                <span style={{ fontFamily: MONO, fontSize: 32, color: i ? SOFT : GOLD, width: 130, textAlign: "right" }}>{d.sign}{comma(it.v)}</span>
              </div>
            );
          })}
        </div>
        <K size={22} color={MUTED} style={{ opacity: f >= 240 ? 1 : 0 }}>{last(d.items[1].name)} is {comma(top.v - d.items[1].v)} back</K>
      </div>
    </Frame>
  );
}
