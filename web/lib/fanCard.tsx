/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { GOLD, INK, MUTED, SOFT, PURPLE, MONO, SANS, K, Serif, Frame } from "./cardkit";
import { archetypeById, compById, METERS, type FanResult } from "./fanData";

// Fetch the avatar ourselves so a slow or missing image can't break the card.
export async function avatarData(url?: string | null) {
  if (!url) return null;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 3000);
    const r = await fetch(url, { signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const type = r.headers.get("content-type") ?? "image/jpeg";
    return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  } catch { return null; }
}

const Meter = ({ id, v, color }: { id: string; v: number; color: string }) => {
  const m = METERS.find((x) => x.id === id)!;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 13, letterSpacing: 1.5, color: MUTED, textTransform: "uppercase" }}>
        <span>{m.lo}</span><span>{m.hi}</span>
      </div>
      <div style={{ display: "flex", position: "relative", height: 10, borderRadius: 5, background: "rgba(243,238,230,.09)" }}>
        <div style={{ display: "flex", width: `${Math.max(4, v)}%`, height: 10, borderRadius: 5, background: `linear-gradient(90deg, ${PURPLE}, ${color})` }} />
        <div style={{ display: "flex", position: "absolute", left: `${Math.min(97, Math.max(0, v - 1.5))}%`, top: -4, width: 18, height: 18, borderRadius: 9, background: INK, border: `3px solid ${color}` }} />
      </div>
    </div>
  );
};

export function FanCard({ r, handle, name, avatar }: { r: FanResult; handle: string; name?: string | null; avatar: string | null }) {
  const a = archetypeById(r.archetype);
  const c = compById(r.comp.id);
  const long = a.name.length > 18;
  return (
    <Frame label="Fan Diagnosis">
      <div style={{ display: "flex", gap: 40, alignItems: "stretch" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 610 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", position: "relative", width: 84, height: 84 }}>
              {avatar
                ? <img src={avatar} width={76} height={76} style={{ borderRadius: 38, border: `3px solid ${a.color}` }} alt="" />
                : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 76, height: 76, borderRadius: 38, border: `3px solid ${a.color}`, fontSize: 36, fontWeight: 800 }}>{handle.slice(0, 1).toUpperCase()}</div>}
              <div style={{ display: "flex", position: "absolute", right: -4, bottom: -2, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", background: "#15121C", border: `2px solid ${a.color}`, fontSize: 22 }}>{a.emoji}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontFamily: MONO, fontSize: 24, color: GOLD }}>@{handle}</span>
              {name ? <span style={{ fontSize: 20, color: SOFT, maxWidth: 480, overflow: "hidden", whiteSpace: "nowrap" }}>{name}</span> : null}
            </div>
          </div>
          <div style={{ display: "flex", marginTop: 26 }}><K size={16} color={MUTED}>The Lab&apos;s diagnosis</K></div>
          <div style={{ display: "flex", marginTop: 6, fontSize: long ? 56 : 66, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1.02, color: a.color }}>
            {a.name}
          </div>
          {r.trait ? <div style={{ display: "flex", marginTop: 6 }}><Serif size={30}>{r.trait}</Serif></div> : null}
          <div style={{ display: "flex", marginTop: 20, fontSize: r.headline.length > 70 ? 28 : 32, fontWeight: 600, lineHeight: 1.2, letterSpacing: -0.5, color: INK }}>
            {r.headline}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 16, padding: "22px 26px", borderRadius: 26, border: "1.5px solid rgba(217,184,120,.4)", background: "rgba(20,17,28,.78)" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <K size={14}>Raptors comp</K>
            <span style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1, marginTop: 4 }}>{c.name}</span>
            <span style={{ fontSize: 18, color: SOFT, lineHeight: 1.3, marginTop: 4 }}>{c.line}</span>
          </div>
          {r.their_guy ? (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: "1px solid rgba(243,238,230,.12)", paddingTop: 12 }}>
              <K size={14} color={MUTED}>Their guy</K>
              <span style={{ fontSize: 22, fontWeight: 700 }}>{r.their_guy.name}</span>
            </div>
          ) : null}
          <div style={{ display: "flex", flexDirection: "column", gap: 12, borderTop: "1px solid rgba(243,238,230,.12)", paddingTop: 14 }}>
            {(["doom", "spreadsheet", "heat", "loyalty"] as const).map((k) => <Meter key={k} id={k} v={r.meters[k]} color={a.color} />)}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 22, fontFamily: MONO, fontSize: 17, letterSpacing: 1.5, color: SOFT }}>
        <span>GET YOURS → TAG @PURPLEDINOSTO &quot;DIAGNOSE ME&quot;</span>
        <span style={{ color: MUTED }}>{r.evidence.posts} RAPTORS POST{r.evidence.posts === 1 ? "" : "S"} READ</span>
      </div>
    </Frame>
  );
}

export function MoodCard({ m, week }: { m: any; week: string }) {
  const top = m.mix.slice(0, 5);
  const max = Math.max(1, ...top.map((x: any) => x.pct));
  return (
    <Frame label={`Mood Index · ${week}`}>
      <div style={{ display: "flex", gap: 56, alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 400 }}>
          <K size={18}>Raptors Twitter</K>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800, letterSpacing: -2.5, lineHeight: 0.95, marginTop: 8 }}>Mood Index</div>
          <div style={{ display: "flex", marginTop: 18, alignItems: "baseline", gap: 12 }}>
            <span style={{ fontFamily: MONO, fontSize: 104, lineHeight: 1, color: GOLD }}>{m.meters.doom}</span>
            <span style={{ fontFamily: MONO, fontSize: 30, color: MUTED }}>/100</span>
          </div>
          <K size={18} color={SOFT}>Doom level</K>
          <div style={{ display: "flex", marginTop: 18, fontSize: 22, color: SOFT }}>{m.n} fans diagnosed this week</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 12 }}>
          {top.map((x: any) => (
            <div key={x.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>
                <span style={{ display: "flex" }}>{`${x.emoji}  ${x.name}`}</span>
                <span style={{ fontFamily: MONO, color: x.color }}>{x.pct}%</span>
              </div>
              <div style={{ display: "flex", height: 10, borderRadius: 5, background: "rgba(243,238,230,.08)" }}>
                <div style={{ display: "flex", width: `${Math.max(4, (x.pct / max) * 100)}%`, height: 10, borderRadius: 5, background: `linear-gradient(90deg, ${PURPLE}, ${x.color})` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", marginTop: 18, fontFamily: MONO, fontSize: 16, letterSpacing: 1.5, color: SOFT }}>GET COUNTED → TAG @PURPLEDINOSTO &quot;DIAGNOSE ME&quot;</div>
    </Frame>
  );
}

export const FONT_FAMILY = SANS;
