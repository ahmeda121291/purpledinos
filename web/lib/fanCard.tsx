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
          {r.superpower ? (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 16 }}>
              <K size={13} color={MUTED}>Superpower</K>
              <span style={{ fontSize: 21, color: SOFT, lineHeight: 1.25, marginTop: 4 }}>{r.superpower}</span>
            </div>
          ) : null}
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

// Card sizes: wide 1200x675 (X, link previews), square 1080x1080 (feeds), story 1080x1920 (IG/X stories).
export const FAN_FORMATS = { wide: { w: 1200, h: 675 }, square: { w: 1080, h: 1080 }, story: { w: 1080, h: 1920 } } as const;
export type FanFormat = keyof typeof FAN_FORMATS;

const Stat = ({ k, v, color }: { k: string; v: string; color: string }) => (
  <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px 18px", borderRadius: 18, border: "1px solid rgba(243,238,230,.14)", background: "rgba(20,17,28,.7)" }}>
    <span style={{ fontFamily: MONO, fontSize: 34, color }}>{v}</span>
    <K size={13} color={MUTED}>{k}</K>
  </div>
);

// The tall layouts (square and story) carry more of the result: superpower, signature, vitals, stats.
export function FanCardTall({ r, handle, name, avatar, format }: { r: FanResult; handle: string; name?: string | null; avatar: string | null; format: "square" | "story" }) {
  const a = archetypeById(r.archetype);
  const c = compById(r.comp.id);
  const story = format === "story";
  const { w, h } = FAN_FORMATS[format];
  const s = story ? 1.12 : 1;
  const nameSize = Math.round((a.name.length > 18 ? 64 : 78) * s);
  return (
    <Frame label="Fan Diagnosis" w={w} h={h}>
      <div style={{ display: "flex", flexDirection: "column", gap: story ? 34 : 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {avatar
            ? <img src={avatar} width={Math.round(84 * s)} height={Math.round(84 * s)} style={{ borderRadius: 999, border: `3px solid ${a.color}` }} alt="" />
            : <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 84, height: 84, borderRadius: 42, border: `3px solid ${a.color}`, fontSize: 38, fontWeight: 800 }}>{handle.slice(0, 1).toUpperCase()}</div>}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontFamily: MONO, fontSize: Math.round(28 * s), color: GOLD }}>@{handle}</span>
            {name ? <span style={{ fontSize: Math.round(22 * s), color: SOFT, maxWidth: 700, overflow: "hidden", whiteSpace: "nowrap" }}>{name}</span> : null}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <K size={Math.round(17 * s)} color={MUTED}>The Lab&apos;s diagnosis</K>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 8, fontSize: nameSize, fontWeight: 800, letterSpacing: -3, lineHeight: 1, color: a.color }}>
            <span>{a.name}</span><span style={{ fontSize: Math.round(nameSize * 0.8) }}>{a.emoji}</span>
          </div>
          {r.trait ? <div style={{ display: "flex", marginTop: 8 }}><Serif size={Math.round(34 * s)}>{r.trait}</Serif></div> : null}
          <div style={{ display: "flex", marginTop: 18, fontSize: Math.round((r.headline.length > 70 ? 32 : 38) * s), fontWeight: 600, lineHeight: 1.2, letterSpacing: -0.5 }}>{r.headline}</div>
        </div>
        {r.superpower || r.signature ? (
          <div style={{ display: "flex", flexDirection: story ? "column" : "row", gap: 16 }}>
            {r.superpower ? (
              <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "18px 22px", borderRadius: 22, border: `1.5px solid ${a.color}66`, background: "rgba(20,17,28,.78)" }}>
                <K size={14}>Superpower</K>
                <span style={{ fontSize: Math.round(24 * s), lineHeight: 1.3, marginTop: 6 }}>{r.superpower}</span>
              </div>
            ) : null}
            {r.signature ? (
              <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "18px 22px", borderRadius: 22, border: "1.5px solid rgba(217,184,120,.4)", background: "rgba(20,17,28,.78)" }}>
                <K size={14}>Signature move</K>
                <span style={{ fontSize: Math.round(24 * s), lineHeight: 1.3, marginTop: 6 }}>{r.signature}</span>
              </div>
            ) : null}
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1.2, padding: "18px 22px", borderRadius: 22, border: "1.5px solid rgba(217,184,120,.4)", background: "rgba(20,17,28,.78)" }}>
            <K size={14}>Raptors comp</K>
            <span style={{ fontSize: Math.round(36 * s), fontWeight: 800, letterSpacing: -1, marginTop: 4 }}>{c.name}</span>
            <span style={{ fontSize: Math.round(19 * s), color: SOFT, lineHeight: 1.3, marginTop: 4 }}>{r.comp.line}</span>
            {r.their_guy ? <span style={{ fontSize: Math.round(19 * s), marginTop: 12 }}>{`Their guy: ${r.their_guy.name}`}</span> : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 12, padding: "18px 22px", borderRadius: 22, border: "1px solid rgba(243,238,230,.14)", background: "rgba(20,17,28,.7)" }}>
            {(["doom", "spreadsheet", "heat", "loyalty"] as const).map((k) => <Meter key={k} id={k} v={r.meters[k]} color={a.color} />)}
          </div>
        </div>
        {story && r.stats ? (
          <div style={{ display: "flex", gap: 14 }}>
            <Stat k="Posts a week" v={String(r.stats.per_week)} color={a.color} />
            <Stat k="On game nights" v={`${r.stats.game_night_pct}%`} color={a.color} />
            <Stat k="After midnight" v={`${r.stats.late_night_pct}%`} color={a.color} />
          </div>
        ) : null}
        {story ? (
          <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "18px 22px", borderRadius: 22, border: "1px solid rgba(243,238,230,.14)" }}>
            <Serif size={64}>Rx</Serif>
            <span style={{ fontSize: 26, fontWeight: 600, lineHeight: 1.25, flex: 1 }}>{r.prescription}</span>
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20, fontFamily: MONO, fontSize: Math.round(17 * s), letterSpacing: 1.5, color: SOFT }}>
        <span>GET YOURS → TAG @PURPLEDINOSTO</span>
        <span style={{ color: MUTED }}>{r.evidence.posts} POSTS READ</span>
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
