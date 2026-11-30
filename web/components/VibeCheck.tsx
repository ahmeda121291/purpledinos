/* eslint-disable @typescript-eslint/no-explicit-any */
// Daily Raptors Twitter Vibe Check. Server component: give it the latest row and the one before.
import { vibeDelta } from "@/lib/vibeDelta";

const tone = (s: number) => (s >= 70 ? "#D9B878" : s >= 45 ? "#B9A4F0" : s >= 25 ? "#8C8CB8" : "#6E7390");

export default function VibeCheck({ v, prev, compact = false }: { v: any; prev?: any; compact?: boolean }) {
  if (!v) return null;
  const c = tone(v.score);
  const d = vibeDelta(v, prev);
  const delta = d?.delta ?? null;
  const day = new Date(`${v.check_date}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" });
  return (
    <section className="wrap sec" aria-labelledby="vibe-h" style={compact ? { paddingTop: 40 } : undefined}>
      <div className="glass" style={{ position: "relative", overflow: "hidden", padding: "clamp(24px,4vw,44px)", background: `linear-gradient(140deg, ${c}26, rgba(107,63,212,.16) 45%, rgba(255,255,255,.02))` }}>
        <div aria-hidden="true" className="drift2" style={{ position: "absolute", right: -160, top: -160, width: 480, height: 480, borderRadius: "50%", background: `radial-gradient(circle, ${c}33, transparent 65%)`, pointerEvents: "none" }} />
        <div style={{ position: "relative", display: "grid", gap: "28px 48px", gridTemplateColumns: "repeat(auto-fit,minmax(min(380px,100%),1fr))", alignItems: "start" }}>
          <div>
            <div className="k gold" style={{ marginBottom: 14 }}>Raptors Twitter · Vibe Check · {day}</div>
            <h2 id="vibe-h" className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Today&apos;s Raptors vibe check</h2>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <span className="mono" style={{ fontSize: "clamp(84px,11vw,148px)", lineHeight: 0.85, color: c }}>{v.score}</span>
              <span className="mono muted" style={{ fontSize: 26 }}>/100</span>
              {delta !== null && delta !== 0 ? (
                <span className="chip mono" style={{ marginLeft: 6, fontSize: 13, color: delta > 0 ? "var(--gold)" : "#B9A4F0", borderColor: "rgba(243,238,230,.22)" }}>
                  {delta > 0 ? "▲" : "▼"} {Math.abs(delta)} since {d?.since}
                </span>
              ) : null}
            </div>
            <div style={{ fontWeight: 800, fontSize: "clamp(36px,5vw,64px)", lineHeight: 1, letterSpacing: "-.04em", marginTop: 14 }}>
              {v.label} <span aria-hidden="true">{v.emoji}</span>
            </div>
            <div style={{ marginTop: 26, maxWidth: 520 }}>
              <div className="track" style={{ position: "relative", height: 12 }} role="meter" aria-valuenow={v.score} aria-valuemin={0} aria-valuemax={100} aria-label="Vibe score">
                <span className="bar" style={{ height: 12, width: `${Math.max(3, v.score)}%`, background: `linear-gradient(90deg, #3B2A7A, var(--purple), ${c})` }} />
                <span style={{ position: "absolute", top: -6, left: `calc(${Math.min(100, Math.max(0, v.score))}% - 12px)`, width: 24, height: 24, borderRadius: "50%", background: "var(--ink)", border: `4px solid ${c}` }} />
              </div>
              <div className="k muted" style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 11 }}><span>Lottery tabs open</span><span>Parade on Bay St.</span></div>
            </div>
            {v.words?.length ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 22 }}>
                {v.words.map((w: string) => <span key={w} className="chip" style={{ textTransform: "lowercase" }}>{w}</span>)}
              </div>
            ) : null}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {v.summary ? <p style={{ margin: 0, fontSize: "clamp(18px,1.8vw,22px)", lineHeight: 1.45, fontWeight: 600 }}>{v.summary}</p> : null}
            {!compact && v.themes?.length ? (
              <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column" }}>
                {v.themes.map((t: any, i: number) => (
                  <li key={i} style={{ display: "flex", gap: 14, padding: "13px 0", borderTop: "1px solid rgba(243,238,230,.1)" }}>
                    <span className="se" style={{ fontSize: 26, lineHeight: 1, minWidth: 22 }}>{i + 1}</span>
                    <span><strong style={{ display: "block", fontSize: 16 }}>{t.title}</strong><span className="soft" style={{ fontSize: 15 }}>{t.take}</span></span>
                  </li>
                ))}
              </ol>
            ) : null}
            {v.hot || v.cold ? (
              <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(min(200px,100%),1fr))" }}>
                {v.hot ? (
                  <div style={{ padding: "14px 16px", borderRadius: 16, border: "1px solid rgba(217,184,120,.35)", background: "rgba(217,184,120,.07)" }}>
                    <div className="k gold" style={{ fontSize: 11, marginBottom: 4 }}>🔥 Getting the love</div>
                    <div style={{ fontWeight: 800, fontSize: 18 }}>{v.hot.name}</div>
                    <div className="soft" style={{ fontSize: 14 }}>{v.hot.why}</div>
                  </div>
                ) : null}
                {v.cold ? (
                  <div style={{ padding: "14px 16px", borderRadius: 16, border: "1px solid rgba(185,164,240,.35)", background: "rgba(107,63,212,.1)" }}>
                    <div className="k" style={{ fontSize: 11, marginBottom: 4, color: "#B9A4F0" }}>🧊 Taking the heat</div>
                    <div style={{ fontWeight: 800, fontSize: 18 }}>{v.cold.name}</div>
                    <div className="soft" style={{ fontSize: 14 }}>{v.cold.why}</div>
                  </div>
                ) : null}
              </div>
            ) : null}
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {v.reading === "postgame" ? "Post-game read" : "Morning read"}, {new Date(v.updated_at ?? v.created_at).toLocaleTimeString("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" })}: {v.sample?.fans ?? 0} of the most-engaged fan posts{v.reading === "postgame" ? " since tip-off" : " from the last 24 hours"} and {v.sample?.writers ?? 0} from our writers. Updated every morning and again after every game.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
