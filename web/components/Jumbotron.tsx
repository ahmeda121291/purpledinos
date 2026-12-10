"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// The homepage hero: one square that plays like a centre-hung scoreboard.
// Screens auto-advance like stories (tap, swipe, arrows, hold to pause), the first screen is
// whatever matters most right now (set on the server from the Raptors calendar), every screen
// lets you do something right here, and the fanbase's mood (the Vibe Check) colours the glow.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Countdown from "./Countdown";
import { track } from "./Analytics";
import { SHOW_COUNTS_FROM } from "@/lib/counts";
import { MOMENT_LABEL, type Moment } from "@/lib/heroPlan";

export type Screen =
  | { kind: "next"; oppName: string; isHome: boolean; tipISO: string; when: string; venue?: string | null; tv?: string | null; one?: { big: string; label: string } | null; calls?: string[]; previewHref?: string | null; injuries?: { name: string; status: string }[] }
  | { kind: "live"; oppName: string; isHome: boolean }
  | { kind: "grades"; gameId: string; oppName: string; isHome: boolean; wl: string; tor: number; opp: number; date: string; top: { player_id: number; name: string; lab: string; line: string } | null; voters: number; open: boolean; recap?: string | null; href?: string | null }
  | { kind: "raptordle"; no: number; played: number; solved: number }
  | { kind: "vibe"; score: number; label: string; emoji: string; summary: string; delta: number | null; since: string | null }
  | { kind: "pulse"; record: string; seed: number | null; power: number | null; diff: number; l10: string; margins: { m: number; opp: string }[] }
  | { kind: "record"; items: { name: string; gap: number; category: string; next: string; rank: number; href: string }[] };

const NAMES: Record<Screen["kind"], string> = { next: "Next game", live: "Live", grades: "Last game", raptordle: "Raptordle", vibe: "Vibe Check", pulse: "Team Pulse", record: "Record Watch" };
const DUR = 7000;
const GRADES = ["A+", "A", "B+", "B", "C+", "C", "D", "F"];
const GOLD = "#D9B878", LILAC = "#B9A4F0", EX = "#3E9B5C";

// Mood colour: deep purple when fans are miserable, warm gold when they're planning the parade.
function moodRGB(score: number) {
  const t = Math.max(0, Math.min(1, score / 100));
  const a = [91, 52, 196], b = [226, 176, 96];
  return a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",");
}

// second: the page above leads with a habit (picks, grades, Raptordle) and owns the h1; the scoreboard follows it.
export default function Jumbotron({ screens, ticker, mood, moment, record, second = false }: { screens: Screen[]; ticker: string[]; mood: { score: number | null; surge: boolean }; moment: string; record: string | null; second?: boolean }) {
  const H = second ? "h2" : "h1";
  const [i, setI] = useState(0);
  const [progress, setProgress] = useState(0);
  const [hold, setHold] = useState(false);       // finger or mouse held down
  const [hover, setHover] = useState(false);     // mouse resting on it (desktop)
  const [focusIn, setFocusIn] = useState(false); // typing or tabbing inside
  const [userPaused, setUserPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const n = screens.length;
  const paused = hold || hover || focusIn || userPaused || reduced || !visible;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    const vis = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", vis);
    // Stop the clock when the hero scrolls out of view.
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && document.visibilityState === "visible"), { threshold: 0.35 });
    if (root.current) io.observe(root.current);
    return () => { mq.removeEventListener?.("change", on); document.removeEventListener("visibilitychange", vis); io.disconnect(); };
  }, []);

  const go = useCallback((to: number, how: string) => {
    const k = ((to % n) + n) % n;
    setI(k); setProgress(0);
    if (how !== "auto") track("hero_nav", { how, screen: screens[k]?.kind });
  }, [n, screens]);

  useEffect(() => { track("hero_view", { screen: screens[i]?.kind, i, moment }); }, [i, screens, moment]);

  useEffect(() => {
    if (paused || n < 2) return;
    const step = 100;
    const id = setInterval(() => setProgress((p) => {
      const q = p + step / DUR;
      if (q >= 1) { setI((x) => (x + 1) % n); return 0; }
      return q;
    }), step);
    return () => clearInterval(id);
  }, [paused, n]);

  const interactive = (el: EventTarget | null) => el instanceof Element && Boolean(el.closest("a,button,input,label,select,textarea,[data-keep]"));
  const onDown = (e: React.PointerEvent) => { if (interactive(e.target)) return; start.current = { x: e.clientX, y: e.clientY, t: Date.now() }; setHold(true); };
  const onUp = (e: React.PointerEvent) => {
    setHold(false);
    const s = start.current; start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) return go(i + (dx < 0 ? 1 : -1), "swipe");
    if (Date.now() - s.t > 350 || Math.abs(dx) > 8) return; // a hold or a drag, not a tap
    const r = root.current?.getBoundingClientRect();
    if (r) go(i + (e.clientX - r.left < r.width * 0.3 ? -1 : 1), "tap");
  };

  const rgb = moodRGB(mood.score ?? 50);
  // Nothing to show (data sources down): a plain hero rather than an empty scoreboard.
  if (!n) return (
    <section className="wrap" style={{ paddingTop: 72, paddingBottom: 72 }}>
      <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(48px,8vw,110px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>Raptors <span className="se" style={{ fontSize: ".55em" }}>by the numbers</span></h1>
      <div style={{ display: "flex", gap: 10, marginTop: 24, flexWrap: "wrap" }}><Link className="btn btn-g" href="/raptordle">Play Raptordle →</Link><Link className="btn btn-o" href="/stats-lab">Open the Stats Lab</Link></div>
    </section>
  );
  return (
    <section aria-label="Tonight on Purple Dinos" style={{ position: "relative", overflow: "hidden", borderBottom: "1px solid rgba(243,238,230,.1)", ["--mood" as any]: rgb }}>
      {/* The room's mood: the glow takes its colour from today's Vibe Check and pulses faster after a big swing. */}
      <div aria-hidden className="jt-glow" style={{ position: "absolute", left: "50%", top: -320, width: 1300, height: 900, marginLeft: -650, borderRadius: "50%", background: `radial-gradient(closest-side, rgba(${rgb},.42), rgba(${rgb},0))`, ["--pulse" as any]: mood.surge ? "2.8s" : "7s" }} />
      <div aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(10,9,12,0) 40%, rgba(10,9,12,.85))" }} />

      <div className="wrap" style={{ position: "relative", paddingTop: "clamp(28px,5vw,56px)", paddingBottom: "clamp(28px,5vw,56px)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
          <H style={{ margin: 0, fontSize: "clamp(20px,2.4vw,26px)", fontWeight: 800, letterSpacing: "-.02em" }}>The Raptors, <span className="se" style={{ fontSize: "1.15em" }}>by the numbers</span></H>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span className="k" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 13px", borderRadius: 999, border: "1px solid rgba(243,238,230,.22)", fontSize: 11 }}>
              <span className={moment === "live" ? "live dot" : "dot"} style={{ width: 7, height: 7, background: moment === "live" ? "#E5484D" : moment === "gameday" ? GOLD : `rgb(${rgb})` }} />
              {MOMENT_LABEL[moment as Moment] ?? "Off day"}
            </span>
            {record ? <span className="k gold" style={{ fontSize: 11 }}>{record}</span> : null}
          </div>
        </div>

        <div ref={root} className="jt-frame jt-dots" role="region" aria-roledescription="carousel" aria-label="Purple Dinos scoreboard"
          onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { setHold(false); start.current = null; }}
          onMouseEnter={() => setHover(true)} onMouseLeave={() => { setHover(false); setHold(false); }}
          onFocusCapture={() => setFocusIn(true)} onBlurCapture={(e) => { if (!root.current?.contains(e.relatedTarget as Node)) setFocusIn(false); }}
          onKeyDown={(e) => { if (e.key === "ArrowRight") go(i + 1, "key"); if (e.key === "ArrowLeft") go(i - 1, "key"); }}
          style={{ position: "relative", borderRadius: 30, border: `1px solid rgba(${rgb},.45)`, background: "linear-gradient(160deg, rgba(28,23,40,.92), rgba(12,10,16,.96))", boxShadow: `0 40px 120px rgba(0,0,0,.55), 0 0 80px rgba(${rgb},.16), inset 0 1px 0 rgba(255,255,255,.06)`, overflow: "hidden", touchAction: "pan-y", userSelect: "none" }}>

          {/* Story bars */}
          <div style={{ display: "flex", gap: 6, padding: "16px 20px 0" }}>
            {screens.map((s, k) => (
              <button key={k} type="button" onClick={() => go(k, "bar")} aria-label={`Show ${NAMES[s.kind]}`} aria-current={k === i}
                style={{ flex: 1, height: 18, padding: "7px 0", border: 0, background: "transparent", cursor: "pointer" }}>
                <span style={{ display: "block", height: 4, borderRadius: 4, background: "rgba(243,238,230,.16)", overflow: "hidden" }}>
                  <span style={{ display: "block", height: "100%", borderRadius: 4, background: k === i ? "var(--ink)" : "rgba(243,238,230,.55)", width: k < i ? "100%" : k === i ? `${(reduced ? 1 : progress) * 100}%` : "0%", transition: k === i && progress === 0 ? "none" : "width .1s linear" }} />
                </span>
              </button>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 22px 0" }}>
            <span className="k" style={{ fontSize: 10.5, color: `rgb(${rgb})` }}>{NAMES[screens[i].kind]} · {i + 1}/{n}</span>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="jt-ctl" aria-label="Previous" onClick={() => go(i - 1, "arrow")}>‹</button>
              <button type="button" className="jt-ctl" aria-label={userPaused ? "Play" : "Pause"} onClick={() => setUserPaused((p) => !p)}>{userPaused || reduced ? "▶" : "❚❚"}</button>
              <button type="button" className="jt-ctl" aria-label="Next" onClick={() => go(i + 1, "arrow")}>›</button>
            </div>
          </div>

          {/* Screens */}
          {/* Every screen sits in the same grid cell, so the frame is always as tall as the tallest
              screen: nothing below it jumps when the screen changes. */}
          <div style={{ display: "grid", overflow: "hidden" }}>
            {screens.map((s, k) => (
              <div key={k} role="group" aria-roledescription="slide" aria-label={`${k + 1} of ${n}: ${NAMES[s.kind]}`} aria-hidden={k !== i} {...(k !== i ? { inert: true } : {})}
                className="jt-screen" style={{ gridArea: "1 / 1", alignSelf: "center", minWidth: 0, opacity: k === i ? 1 : 0, visibility: k === i ? "visible" : "hidden", transform: k === i ? "none" : `translateX(${k < i ? -36 : 36}px)`,
                  transition: k === i ? "opacity .45s ease .12s, transform .6s cubic-bezier(.2,.7,.2,1) .05s, visibility 0s" : "opacity .25s ease, transform .4s ease, visibility 0s linear .3s",
                  pointerEvents: k === i ? "auto" : "none", padding: "clamp(16px,3vw,30px) clamp(18px,3.4vw,44px) clamp(20px,3vw,32px)" }}>
                <ScreenBody s={s} active={k === i} />
              </div>
            ))}
          </div>

          {/* LED ticker */}
          {ticker.length ? (
            <div aria-label="Ticker" style={{ position: "relative", borderTop: "1px solid rgba(243,238,230,.1)", background: "rgba(5,4,7,.75)", overflow: "hidden", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent)", maskImage: "linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent)" }}>
              <div className="marq jt-tick" style={{ display: "flex", width: "max-content" }}>
                {[0, 1].map((rep) => (
                  <div key={rep} aria-hidden={rep === 1} className="jt-led" style={{ display: "flex", gap: 46, padding: "13px 46px 13px 26px", whiteSpace: "nowrap" }}>
                    {ticker.map((t, k) => <span key={k}>{t} <span style={{ opacity: .45, marginLeft: 46 }}>◆</span></span>)}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function ScreenBody({ s, active }: { s: Screen; active: boolean }) {
  switch (s.kind) {
    case "next": return <NextScreen s={s} />;
    case "live": return <LiveScreen s={s} active={active} />;
    case "grades": return <GradeScreen s={s} />;
    case "raptordle": return <RaptordleScreen s={s} active={active} />;
    case "vibe": return <VibeScreen s={s} active={active} />;
    case "pulse": return <PulseScreen s={s} active={active} />;
    case "record": return <RecordScreen s={s} />;
  }
}

const Big = ({ children }: { children: React.ReactNode }) => <h2 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(40px,7vw,84px)", lineHeight: 0.9, letterSpacing: "-.045em" }}>{children}</h2>;
const Two = ({ children }: { children: React.ReactNode }) => <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px,100%), 1fr))", gap: "clamp(20px,3.5vw,44px)", alignItems: "center" }}>{children}</div>;
const Kicker = ({ children, color }: { children: React.ReactNode; color?: string }) => <div className="k" style={{ fontSize: 11, color: color ?? GOLD, marginBottom: 12 }}>{children}</div>;
const Ctas = ({ children }: { children: React.ReactNode }) => <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>{children}</div>;

function NextScreen({ s }: { s: Extract<Screen, { kind: "next" }> }) {
  return (
    <Two>
      <div style={{ minWidth: 0 }}>
        <Kicker>{s.when}{s.tv ? ` · ${s.tv}` : ""}</Kicker>
        <Big>Raptors <span className="se" style={{ fontSize: ".62em", fontWeight: 400 }}>{s.isHome ? "vs" : "at"} {s.oppName}</span></Big>
        <div style={{ marginTop: 18 }}><Countdown tipISO={s.tipISO} /></div>
        {s.injuries?.length ? <p className="soft" style={{ margin: "14px 0 0", fontSize: 13.5 }}>Injury report: {s.injuries.slice(0, 3).map((x) => `${x.name} (${x.status.toLowerCase()})`).join(" · ")}</p> : null}
      </div>
      <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
        {s.one ? (
          <div style={{ padding: "16px 20px", borderRadius: 20, border: "1px solid rgba(217,184,120,.4)", background: "rgba(217,184,120,.07)" }}>
            <span className="k gold" style={{ fontSize: 10.5 }}>The one number</span>
            <div className="mono" style={{ fontSize: "clamp(44px,6vw,64px)", lineHeight: 1, color: GOLD, margin: "6px 0 4px" }}>{s.one.big}</div>
            <div style={{ fontWeight: 700 }}>{s.one.label}</div>
          </div>
        ) : null}
        {s.calls?.length ? (
          <div style={{ padding: "14px 20px", borderRadius: 20, border: "1px solid rgba(243,238,230,.12)", background: "rgba(243,238,230,.03)" }}>
            <span className="k muted" style={{ fontSize: 10.5 }}>The Lab&apos;s calls</span>
            <ol style={{ margin: "8px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 6 }}>{s.calls.slice(0, 3).map((c, k) => <li key={k} style={{ fontSize: 15 }}><span className="mono gold">{k + 1}</span> {c}</li>)}</ol>
          </div>
        ) : null}
        <Ctas>
          <Link className="btn btn-g sm" href="/#picks" onClick={() => track("hero_action", { screen: "next", action: "picks" })}>Make your three calls →</Link>
          {s.previewHref ? <Link className="btn btn-o sm" href={s.previewHref}>Read the preview</Link> : null}
        </Ctas>
      </div>
    </Two>
  );
}

function LiveScreen({ s, active }: { s: Extract<Screen, { kind: "live" }>; active: boolean }) {
  const [g, setG] = useState<any>(null);
  useEffect(() => {
    let stop = false;
    const pull = () => fetch("/api/live", { cache: "no-store" }).then((r) => r.json()).then((j) => { if (!stop) setG(j); }).catch(() => {});
    pull();
    const id = setInterval(pull, active ? 30000 : 90000);
    return () => { stop = true; clearInterval(id); };
  }, [active]);
  const lead = g ? g.tor - g.opp : 0;
  return (
    <div style={{ display: "grid", gap: 18, justifyItems: "center", textAlign: "center", paddingTop: 10 }}>
      <span className="k" style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#F08A8D" }}><span className="live dot" style={{ width: 8, height: 8, background: "#E5484D" }} />{g?.detail || "Live"}</span>
      <div style={{ display: "flex", alignItems: "center", gap: "clamp(18px,5vw,64px)" }}>
        <div><div className="k muted">Raptors</div><div className="mono" style={{ fontSize: "clamp(64px,12vw,140px)", lineHeight: 1, color: lead >= 0 ? GOLD : "var(--ink)" }}>{g ? g.tor : "–"}</div></div>
        <span className="se muted" style={{ fontSize: 34 }}>{s.isHome ? "vs" : "at"}</span>
        <div><div className="k muted">{s.oppName}</div><div className="mono" style={{ fontSize: "clamp(64px,12vw,140px)", lineHeight: 1, color: lead < 0 ? LILAC : "var(--ink)" }}>{g ? g.opp : "–"}</div></div>
      </div>
      <p className="soft" style={{ margin: 0, maxWidth: "30em" }}>Halftime card with first-half Lab grades, then the end-of-3rd vibe check. Both drop on X the moment they happen.</p>
      <Ctas>
        <a className="btn btn-g sm" href="https://x.com/PurpleDinosTO" target="_blank" rel="noopener" onClick={() => track("hero_action", { screen: "live", action: "x" })}>Follow it live on X</a>
        <Link className="btn btn-o sm" href="/feed">Raptors Twitter, live</Link>
      </Ctas>
    </div>
  );
}

function GradeScreen({ s }: { s: Extract<Screen, { kind: "grades" }> }) {
  const [voted, setVoted] = useState<string | null>(null);
  const [err, setErr] = useState("");
  async function vote(grade: string) {
    if (!s.top) return;
    setErr("");
    const r = await fetch("/api/grades", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ game_id: s.gameId, player_id: s.top.player_id, grade }) }).then((x) => x.json().then((j) => ({ ok: x.ok, j }))).catch(() => ({ ok: false, j: {} as any }));
    if (r.ok) { setVoted(grade); track("hero_action", { screen: "grades", action: "grade" }); } else setErr(r.j?.error || "Couldn't save that. Try the grades page.");
  }
  return (
    <Two>
      <div style={{ minWidth: 0 }}>
        <Kicker>Final · {s.date}</Kicker>
        <Big>{s.wl === "W" ? "W" : "L"} <span className="mono" style={{ fontWeight: 500 }}>{s.tor}–{s.opp}</span></Big>
        <p className="se" style={{ margin: "8px 0 0", fontSize: "clamp(26px,3.4vw,38px)", color: GOLD }}>{s.isHome ? "vs" : "at"} the {s.oppName}</p>
        {s.recap ? <p style={{ margin: "14px 0 0", fontSize: 16, lineHeight: 1.45, maxWidth: "30em" }}>{s.recap}</p> : null}
        <p className="soft" style={{ margin: "12px 0 0", fontSize: 15 }}>{s.voters >= SHOW_COUNTS_FROM ? `${s.voters} fans have graded this one. ` : ""}The Lab grades every player per minute played. What do you give them?</p>
      </div>
      <div style={{ minWidth: 0 }}>
        {s.top && s.open ? (
          <div style={{ padding: "18px 20px", borderRadius: 22, border: "1px solid rgba(243,238,230,.14)", background: "rgba(243,238,230,.03)" }}>
            <div className="k muted" style={{ fontSize: 10.5, marginBottom: 6 }}>Top of the box</div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div><div style={{ fontWeight: 800, fontSize: 22 }}>{s.top.name}</div><div className="mono muted" style={{ fontSize: 13 }}>{s.top.line}</div></div>
              <div style={{ textAlign: "center" }}><div className="mono" style={{ fontSize: 34, color: LILAC, lineHeight: 1 }}>{s.top.lab}</div><div className="k muted" style={{ fontSize: 9.5 }}>Lab</div></div>
            </div>
            {voted ? (
              <p style={{ margin: "14px 0 0", fontWeight: 700 }}>You gave him a <span className="gold">{voted}</span>. Locked in.</p>
            ) : (
              <>
                <p style={{ margin: "14px 0 8px", fontSize: 14.5 }}>What do you give him?</p>
                <div role="group" aria-label={`Your grade for ${s.top.name}`} style={{ display: "grid", gridTemplateColumns: "repeat(8, minmax(0,1fr))", gap: 5 }}>
                  {GRADES.map((g) => <button key={g} type="button" onClick={() => vote(g)} className="jt-grade">{g}</button>)}
                </div>
              </>
            )}
            {err ? <p role="alert" style={{ margin: "8px 0 0", color: "#E39A9A", fontSize: 13.5 }}>{err}</p> : null}
          </div>
        ) : null}
        <Ctas>
          {s.href ? <Link className="btn btn-g sm" href={s.href} onClick={() => track("hero_action", { screen: "grades", action: "recap" })}>Full recap and box score →</Link> : null}
          <Link className={`btn ${s.href ? "btn-o" : "btn-g"} sm`} href={s.href ? `${s.href}#grade` : `/grades/${s.gameId}`} onClick={() => track("hero_action", { screen: "grades", action: "open" })}>{voted ? "Now grade the rest →" : "Grade every Raptor →"}</Link>
        </Ctas>
      </div>
    </Two>
  );
}

function RaptordleScreen({ s, active }: { s: Extract<Screen, { kind: "raptordle" }>; active: boolean }) {
  const [names, setNames] = useState<[number, string][]>([]);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const [mine, setMine] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (active && !mine) fetch("/api/raptordle/state", { cache: "no-store" }).then((r) => r.json()).then(setMine).catch(() => {}); }, [active, mine]);
  const load = () => { if (!names.length) fetch("/api/raptordle/players").then((r) => r.json()).then(setNames).catch(() => {}); };
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (t.length < 2) return [];
    const fold = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return names.filter(([, nm]) => fold(nm).startsWith(t) || fold(nm).split(/[\s-]+/).some((w) => w.startsWith(t))).slice(0, 5);
  }, [q, names]);
  async function guess(id: number) {
    setBusy(true);
    track("hero_action", { screen: "raptordle", action: "first_guess" });
    await fetch("/api/raptordle/guess", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ player_id: id }) }).catch(() => {});
    window.location.href = "/raptordle";
  }
  const pct = s.played >= SHOW_COUNTS_FROM ? Math.round((100 * s.solved) / s.played) : null;
  const started = mine && (mine.rows?.length || mine.done);
  const demo = [["m", "c", "m", "m", "c", "m"], ["c", "e", "m", "c", "e", "m"], ["e", "e", "c", "e", "e", "c"], ["e", "e", "e", "e", "e", "e"]];
  return (
    <Two>
      <div style={{ minWidth: 0 }}>
        <Kicker>The daily game · new Raptor at midnight</Kicker>
        <Big>Raptordle <span className="mono" style={{ fontWeight: 500, color: GOLD }}>#{s.no}</span></Big>
        <p className="soft" style={{ margin: "14px 0 0", fontSize: 16, maxWidth: "28em" }}>Guess the mystery Raptor from his numbers in Toronto. Eight tries, about two minutes. Every Raptor since 1995.</p>
        {pct !== null ? <p className="mono" style={{ margin: "12px 0 0", fontSize: 13.5, color: GOLD }}>{s.played} played today · {pct}% got him</p> : null}
        {mine?.done ? (
          <Ctas><Link className="btn btn-g sm" href="/raptordle">{mine.solved ? `You got him in ${mine.rows.length}. See the board →` : "See today's answer →"}</Link></Ctas>
        ) : started ? (
          <Ctas><Link className="btn btn-g sm" href="/raptordle">Keep going: {mine.max - mine.rows.length} guesses left →</Link></Ctas>
        ) : (
          <div data-keep style={{ position: "relative", marginTop: 18, maxWidth: 420 }}>
            <label htmlFor="jt-guess" className="k muted" style={{ display: "block", fontSize: 10.5, marginBottom: 6 }}>Your first guess</label>
            <input id="jt-guess" value={q} disabled={busy} onFocus={load} onChange={(e) => { setQ(e.target.value); setHi(0); }} placeholder="Type any Raptor's name" autoComplete="off"
              onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, matches.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } if (e.key === "Enter" && matches[hi]) { e.preventDefault(); guess(matches[hi][0]); } }}
              role="combobox" aria-expanded={matches.length > 0} aria-controls="jt-list"
              style={{ width: "100%", minHeight: 50, padding: "0 16px", borderRadius: 14, border: "1px solid rgba(243,238,230,.25)", background: "rgba(10,9,12,.7)", color: "var(--ink)", fontSize: 16, font: "inherit" }} />
            {matches.length ? (
              <ul id="jt-list" role="listbox" style={{ listStyle: "none", margin: "6px 0 0", padding: 5, borderRadius: 14, background: "#17131F", border: "1px solid rgba(243,238,230,.16)", position: "absolute", left: 0, right: 0, zIndex: 5 }}>
                {matches.map(([id, nm], k) => <li key={id} role="option" aria-selected={k === hi}><button type="button" onClick={() => guess(id)} style={{ width: "100%", textAlign: "left", minHeight: 42, padding: "0 12px", borderRadius: 10, border: 0, cursor: "pointer", font: "inherit", color: "var(--ink)", background: k === hi ? "rgba(107,63,212,.35)" : "transparent" }}>{nm}</button></li>)}
              </ul>
            ) : null}
          </div>
        )}
      </div>
      <div aria-hidden style={{ display: "grid", gap: 8, justifyContent: "center" }}>
        {demo.map((row, r) => (
          <div key={r} style={{ display: "flex", gap: 8 }}>
            {row.map((c, k) => <span key={k} className={active ? "jt-flip" : ""} style={{ width: "clamp(36px,5vw,54px)", height: "clamp(36px,5vw,54px)", borderRadius: 12, background: c === "e" ? EX : c === "c" ? "#C8922E" : "rgba(243,238,230,.07)", border: c === "m" ? "1px solid rgba(243,238,230,.14)" : 0, animationDelay: `${(r * 6 + k) * 45}ms` }} />)}
          </div>
        ))}
      </div>
    </Two>
  );
}

function VibeScreen({ s, active }: { s: Extract<Screen, { kind: "vibe" }>; active: boolean }) {
  // Semicircle gauge; the needle swings in each time the screen comes up.
  const angle = -90 + (Math.max(0, Math.min(100, s.score)) / 100) * 180;
  const rgb = moodRGB(s.score);
  return (
    <Two>
      <div style={{ display: "grid", justifyItems: "center", minWidth: 0 }}>
        <svg viewBox="0 0 240 140" style={{ width: "min(100%, 340px)", maxHeight: "34vw" }} role="img" aria-label={`Vibe score ${s.score} out of 100`}>
          <defs><linearGradient id="jtv" x1="0" x2="1"><stop offset="0" stopColor="#4B2FA6" /><stop offset=".5" stopColor="#9A72F5" /><stop offset="1" stopColor="#E2B060" /></linearGradient></defs>
          <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="rgba(243,238,230,.08)" strokeWidth="18" strokeLinecap="round" />
          <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="url(#jtv)" strokeWidth="18" strokeLinecap="round" opacity=".85" />
          {[0, 25, 50, 75, 100].map((t) => { const a = (Math.PI * (180 - t * 1.8)) / 180; return <text key={t} x={120 + 78 * Math.cos(a)} y={124 - 78 * Math.sin(a)} fill="rgba(243,238,230,.45)" fontSize="9" textAnchor="middle" fontFamily="JetBrains Mono, monospace">{t}</text>; })}
          <g style={{ transform: `rotate(${active ? angle : -90}deg)`, transformOrigin: "120px 120px", transition: "transform 1.4s cubic-bezier(.3,1.4,.4,1)" }}>
            <line x1="120" y1="120" x2="120" y2="36" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
          </g>
          <circle cx="120" cy="120" r="9" fill="var(--ink)" />
        </svg>
        <div className="mono" style={{ fontSize: "clamp(48px,7vw,72px)", lineHeight: 1, marginTop: -6, color: `rgb(${rgb})` }}>{s.score}<span className="muted" style={{ fontSize: ".4em" }}>/100</span></div>
      </div>
      <div style={{ minWidth: 0 }}>
        <Kicker>The Vibe Check · Raptors Twitter, read by the Lab</Kicker>
        <h2 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(34px,5vw,56px)", lineHeight: 0.95, letterSpacing: "-.04em" }}>{s.label} <span aria-hidden>{s.emoji}</span></h2>
        {s.delta ? <span className="mono" style={{ display: "inline-block", marginTop: 12, fontSize: 13, color: s.delta > 0 ? GOLD : LILAC }}>{s.delta > 0 ? "▲" : "▼"} {Math.abs(s.delta)} {s.since}</span> : null}
        <p style={{ margin: "14px 0 0", fontSize: 16.5, lineHeight: 1.45, fontWeight: 600, maxWidth: "30em", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{s.summary}</p>
        <p className="muted" style={{ margin: "10px 0 0", fontSize: 12.5 }}>This page&apos;s glow is tinted by today&apos;s score.</p>
        <Ctas><Link className="btn btn-o sm" href="/feed" onClick={() => track("hero_action", { screen: "vibe", action: "open" })}>Read the whole room →</Link></Ctas>
      </div>
    </Two>
  );
}

function PulseScreen({ s, active }: { s: Extract<Screen, { kind: "pulse" }>; active: boolean }) {
  const max = Math.max(8, ...s.margins.map((x) => Math.abs(x.m)));
  return (
    <Two>
      <div style={{ minWidth: 0 }}>
        <Kicker>Team Pulse</Kicker>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10, maxWidth: 440 }}>
          {[["Record", s.record, s.seed ? `${s.seed}${[11, 12, 13].includes(s.seed % 100) ? "th" : ["th", "st", "nd", "rd"][s.seed % 10] ?? "th"} in the East` : ""], ["Power rank", s.power ? `#${s.power}` : "–", "of 30"], ["Point diff", `${s.diff > 0 ? "+" : ""}${s.diff.toFixed(1)}`, "per game"], ["Last 10", s.l10, ""]].map(([k, v, sub], j) => (
            <div key={k} style={{ padding: "14px 16px", borderRadius: 18, border: "1px solid rgba(243,238,230,.12)", background: "rgba(243,238,230,.03)" }}>
              <div className="k muted" style={{ fontSize: 10 }}>{k}</div>
              <div className="mono" style={{ fontSize: "clamp(28px,4vw,40px)", lineHeight: 1.1, color: j === 1 ? GOLD : "var(--ink)" }}>{v}</div>
              {sub ? <div className="muted" style={{ fontSize: 12 }}>{sub}</div> : null}
            </div>
          ))}
        </div>
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="k muted" style={{ fontSize: 10.5, marginBottom: 10 }}>Last {s.margins.length} games, by margin</div>
        <div role="img" aria-label={`Margins: ${s.margins.map((x) => `${x.m > 0 ? "+" : ""}${x.m} vs ${x.opp}`).join(", ")}`} style={{ display: "flex", alignItems: "center", gap: 6, height: 180, borderTop: "1px solid rgba(243,238,230,.08)", borderBottom: "1px solid rgba(243,238,230,.08)", position: "relative" }}>
          <span aria-hidden style={{ position: "absolute", left: 0, right: 0, top: "50%", height: 1, background: "rgba(243,238,230,.3)" }} />
          {s.margins.map((x, k) => {
            const h = Math.max(4, (Math.abs(x.m) / max) * 82);
            return (
              <div key={k} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column" }}>
                <div style={{ height: "50%", display: "flex", alignItems: "flex-end" }}>{x.m > 0 ? <span className={active ? "jt-bar up" : "jt-bar"} style={{ width: "100%", height: `${h}%`, background: "#C8922E", borderRadius: "6px 6px 0 0", animationDelay: `${k * 50}ms` }} /> : null}</div>
                <div style={{ height: "50%", display: "flex", alignItems: "flex-start" }}>{x.m <= 0 ? <span className={active ? "jt-bar down" : "jt-bar"} style={{ width: "100%", height: `${h}%`, background: "#7F62D9", borderRadius: "0 0 6px 6px", animationDelay: `${k * 50}ms` }} /> : null}</div>
              </div>
            );
          })}
        </div>
        <Ctas><Link className="btn btn-o sm" href="/stats-lab" onClick={() => track("hero_action", { screen: "pulse", action: "open" })}>Open Team Pulse →</Link></Ctas>
      </div>
    </Two>
  );
}

function RecordScreen({ s }: { s: Extract<Screen, { kind: "record" }> }) {
  const lead = s.items[0];
  return (
    <Two>
      <div style={{ minWidth: 0 }}>
        <Kicker>Record Watch · the franchise list</Kicker>
        <div className="mono" style={{ fontSize: "clamp(72px,12vw,136px)", lineHeight: 0.9, color: GOLD }}>{lead.gap}</div>
        <p style={{ margin: "10px 0 0", fontSize: "clamp(19px,2.2vw,24px)", fontWeight: 700, lineHeight: 1.25, maxWidth: "22em" }}>{lead.category} until <Link className="ul" href={lead.href}>{lead.name}</Link> passes {lead.next} for #{lead.rank} all-time.</p>
      </div>
      <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
        {s.items.slice(1, 4).map((x) => (
          <Link key={`${x.name}${x.category}`} href={x.href} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", borderRadius: 16, border: "1px solid rgba(243,238,230,.1)", background: "rgba(243,238,230,.03)", color: "var(--ink)", textDecoration: "none" }}>
            <span className="mono gold" style={{ fontSize: 26, minWidth: "2.6ch" }}>{x.gap}</span>
            <span style={{ fontSize: 14.5 }}><b>{x.name}</b> <span className="soft">{x.category} from passing {x.next} (#{x.rank})</span></span>
          </Link>
        ))}
      </div>
    </Two>
  );
}
