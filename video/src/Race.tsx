// Stat race, 20 s: the franchise's all-time leaders in one stat, season by season since 1995.
import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { fadeUp, Frame, GOLD, INK, K, MONO, MUTED, PURPLE, SOFT, useIn } from "./kit";

export type RaceData = {
  title: string; sub: string; unit: string; highlight: string;
  seasons: string[]; cum: Record<string, Record<string, number>>;
  end: string[]; // closing lines, shown once the race finishes
};

export const PER_SEASON = 15, HOLD = 135, SHOW = 8;
export const raceLen = (d: RaceData) => d.seasons.length * PER_SEASON + HOLD;

const BAR = 74, GAP = 14;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const last = (n: string) => n.split(" ").slice(-1)[0];

function ranks(d: RaceData, i: number) {
  const row = d.cum[d.seasons[Math.min(i, d.seasons.length - 1)]] ?? {};
  return Object.entries(row).sort((a, b) => b[1] - a[1]).map(([n]) => n);
}

export function StatRace(d: RaceData) {
  const f = useCurrentFrame();
  const n = d.seasons.length;
  const p = Math.min(f / PER_SEASON, n - 1);
  const i = Math.floor(p), t = Easing.inOut(Easing.cubic)(p - i);
  const a = d.cum[d.seasons[i]] ?? {}, b = d.cum[d.seasons[Math.min(i + 1, n - 1)]] ?? {};
  const ra = ranks(d, i), rb = ranks(d, i + 1);
  const names = [...new Set([...ra.slice(0, SHOW + 1), ...rb.slice(0, SHOW + 1)])];
  const val = (nm: string) => (a[nm] ?? 0) + ((b[nm] ?? a[nm] ?? 0) - (a[nm] ?? 0)) * t;
  const pos = (nm: string) => {
    const x = ra.indexOf(nm), y = rb.indexOf(nm);
    return (x < 0 ? SHOW + 1 : x) * (1 - t) + (y < 0 ? SHOW + 1 : y) * t;
  };
  const max = Math.max(...names.map(val), 1);
  const finished = f >= (n - 1) * PER_SEASON + 10;
  const endIn = useIn((n - 1) * PER_SEASON + 14);
  const head = useIn(0);
  return (
    <Frame label="Stat race">
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={fadeUp(head)}>
          <K size={24}>{d.sub}</K>
          <div style={{ fontWeight: 800, fontSize: 70, letterSpacing: -2, lineHeight: 1.05, marginTop: 8 }}>{d.title}</div>
          <div style={{ fontFamily: MONO, fontSize: 54, color: GOLD, marginTop: 10, whiteSpace: "nowrap" }}>{d.seasons[Math.round(p)]}{Math.round(p) === n - 1 ? <span style={{ fontSize: 30, color: MUTED }}> so far</span> : null}</div>
        </div>
        <div style={{ position: "relative", height: SHOW * (BAR + GAP) }}>
          {names.map((nm) => {
            const y = pos(nm);
            const v = val(nm);
            const w = Math.max(0.04, v / max);
            const hl = nm === d.highlight;
            const vis = interpolate(y, [SHOW - 1, SHOW], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const inside = w > 0.42;
            return (
              <div key={nm} style={{ position: "absolute", left: 0, right: 0, top: y * (BAR + GAP), height: BAR, opacity: vis, display: "flex", alignItems: "center" }}>
                <div style={{ width: `${w * 76}%`, height: BAR, borderRadius: 14, background: hl ? `linear-gradient(90deg, #B8954F, ${GOLD})` : `linear-gradient(90deg, #3A2378, ${PURPLE})`, display: "flex", alignItems: "center", paddingLeft: 22, overflow: "hidden" }}>
                  {inside ? <span style={{ fontSize: 32, fontWeight: 600, whiteSpace: "nowrap", color: hl ? "#0A090C" : INK }}>{nm}</span> : null}
                </div>
                <span style={{ marginLeft: 16, fontFamily: MONO, fontSize: 30, color: hl ? GOLD : SOFT, whiteSpace: "nowrap" }}>
                  {inside ? fmt(v) : <>{fmt(v)} <span style={{ fontFamily: "inherit", color: hl ? GOLD : MUTED }}>{last(nm)}</span></>}
                </span>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, minHeight: 130, ...fadeUp(finished ? endIn : 0) }}>
          {d.end.map((l, k) => <span key={k} style={{ fontSize: k ? 34 : 40, lineHeight: 1.3, color: k ? SOFT : INK, fontWeight: k ? 400 : 600 }}>{l}</span>)}
        </div>
      </div>
    </Frame>
  );
}
