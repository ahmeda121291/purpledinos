"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { track } from "./Analytics";
import DailyAsk from "./DailyAsk";
import { BadgeResult, BadgeShelf } from "./Badges";
import { badgeLine, bests, record as recordBadge } from "@/lib/badges";
import type { Tier } from "@/lib/badges";
import {
  MAX_STREAK, STATS, dailySeed, dayNo, decode, encode, extend, fmt, record, replay, reveal, sharePost, short, torontoDay, val, versionOf,
  type P, type Round, type Version,
} from "@/lib/hl/engine";

const SITE = "https://www.purpledinos.ca";
const LS = "pd_hl";
const BEST = "pd_hl_best";
type Stats = { day: string; runs: number; best: number | null; avg: number | null; hist: number[] };
type Phase = "intro" | "play" | "over";

function saved(): Record<string, string> { try { return JSON.parse(localStorage.getItem(LS) || "{}"); } catch { return {}; } }
function save(day: string, code: string) { try { const m = saved(); m[day] = code; localStorage.setItem(LS, JSON.stringify(m)); } catch { /* private mode */ } }
function bestFree(): number { try { return Number(localStorage.getItem(BEST) || 0); } catch { return 0; } }
function setBestFree(n: number) { try { localStorage.setItem(BEST, String(n)); } catch { /* private mode */ } }
function newSeed() { return `f${Math.random().toString(36).slice(2, 9)}`; }
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// From the day's histogram of streaks: how many runs reached round n, and how many got it right.

function survival(h: number[], n: number) {
  let reached = 0, passed = 0;
  h.forEach((c, s) => { if (s >= n) reached += c; if (s > n) passed += c; });
  return { reached, pct: reached ? Math.round((passed / reached) * 100) : null };
}
function beatPct(h: number[], score: number) {
  const tot = h.reduce((a, x) => a + x, 0);
  if (!tot) return null;
  const below = h.reduce((a, c, s) => a + (s < score ? c : 0), 0);
  return Math.round((below / tot) * 100);
}

export default function HigherLower({ initialSeed }: { initialSeed?: string | null }) {
  const today = useMemo(() => torontoDay(), []);
  const todaySeed = dailySeed(today);
  const [seed, setSeed] = useState(todaySeed);
  const [phase, setPhase] = useState<Phase>("intro");
  const [rs, setRs] = useState<Round[]>([]);
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<"a" | "b" | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [doneToday, setDoneToday] = useState<string | null>(null);
  const [best, setBest] = useState(0);
  const [copied, setCopied] = useState<"" | "share" | "link">("");
  const [ver, setVer] = useState<Version>(versionOf(todaySeed));
  const [badge, setBadge] = useState<{ best: number; fresh: Tier | null } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const daily = seed === todaySeed;
  const round = rs[n];
  const code = phase === "over" ? encode(seed, n, ver) : null;
  const challengeSeed = initialSeed && /^[df][a-z0-9]{4,12}$/.test(initialSeed) && initialSeed !== todaySeed ? initialSeed : null;

  useEffect(() => {
    const m = saved();
    if (m[today]) setDoneToday(m[today]);
    setBest(bestFree());
    fetch(`/api/hl/stats?day=${today}`).then((r) => r.json()).then((s) => { if (s && Array.isArray(s.hist)) setStats(s); }).catch(() => {});
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [today]);

  function start(s: string) {
    if (timer.current) clearTimeout(timer.current);
    const v = versionOf(s);
    setSeed(s); setVer(v); setRs(extend(s, [], v)); setN(0); setPicked(null); setPhase("play"); setBadge(null);
    track("hl_start", { daily: s === todaySeed, challenge: Boolean(challengeSeed) && s === challengeSeed });
    top.current?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  }

  function showSaved(c: string) {
    const d = decode(c);
    if (!d) return;
    const r = replay(d.seed, d.streak, d.v), k = d.streak;
    setSeed(d.seed); setVer(d.v); setRs(r); setN(k); setPicked(r[k].answer === "a" ? "b" : "a"); setPhase("over");
    setBadge({ best: bests().hl, fresh: null });
  }

  const next = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setRs((prev) => (prev.length <= n + 1 ? extend(seed, prev, ver) : prev));
    setN((k) => k + 1); setPicked(null);
  }, [n, seed, ver]);

  const pick = useCallback((side: "a" | "b") => {
    if (phase !== "play" || picked || !round) return;
    setPicked(side);
    const right = side === round.answer;
    track("hl_pick", { round: n + 1, stat: round.stat, dir: round.dir, right, daily });
    if (right && n + 1 < MAX_STREAK) {
      timer.current = setTimeout(next, reduced() ? 1100 : 1500);
      return;
    }
    // The run is over: n right answers in a row.
    const c = encode(seed, n, ver);
    track("hl_finish", { daily, streak: n, stat: round.stat });
    const b = recordBadge("hl", n);
    setBadge(b);
    if (b.fresh) track("badge_earned", { game: "hl", badge: b.fresh.name });
    timer.current = setTimeout(() => setPhase("over"), reduced() ? 300 : 900);
    if (daily) { save(today, c); setDoneToday(c); }
    else if (n > bestFree()) { setBestFree(n); setBest(n); }
    if (daily) {
      fetch("/api/hl/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: c }) })
        .then((r) => r.json()).then((r) => { if (r?.stats) setStats(r.stats); }).catch(() => {});
    }
  }, [phase, picked, round, n, daily, seed, today, next, ver]);

  useEffect(() => {
    if (phase !== "play") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "ArrowLeft" || e.key === "1") pick("a");
      else if (e.key === "ArrowRight" || e.key === "2") pick("b");
      else if (e.key === "Enter" && picked && picked === round?.answer) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, pick, next, picked, round]);

  const post = sharePost(seed, n, round ?? null, { pct: daily && stats && stats.runs >= 5 ? beatPct(stats.hist, n) : null, runs: stats?.runs, badge: badgeLine("hl", n) });

  async function share() {
    if (!code) return;
    const text = `${post}\n${SITE}/higher-lower/r/${code}`;
    track("hl_share", { how: "share", daily, streak: n });
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); setCopied("share"); setTimeout(() => setCopied(""), 2200);
    } catch { /* closed the sheet */ }
  }
  async function challenge() {
    const text = `Same Raptors questions I got. My streak: ${n}. Beat it: ${SITE}/higher-lower?s=${seed}`;
    track("hl_share", { how: "challenge", daily, streak: n });
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); setCopied("link"); setTimeout(() => setCopied(""), 2200);
    } catch { /* closed */ }
  }

  const surv = daily && stats && round && picked ? survival(stats.hist, n) : null;
  const xHref = code ? `https://x.com/intent/post?text=${encodeURIComponent(`${post}\nvia @PurpleDinosTO`)}&url=${encodeURIComponent(`${SITE}/higher-lower/r/${code}`)}` : "";

  return (
    <div ref={top} style={{ display: "grid", gap: 16, scrollMarginTop: 90 }}>
      {phase === "intro" ? (
        <Intro day={today} stats={stats} doneToday={doneToday} best={best} challengeSeed={challengeSeed}
          onDaily={() => (doneToday ? showSaved(doneToday) : start(todaySeed))}
          onChallenge={() => challengeSeed && start(challengeSeed)}
          onFree={() => start(newSeed())} />
      ) : null}

      {phase !== "intro" && round ? (
        <section className="glass" style={{ padding: "18px clamp(12px,3vw,24px) 20px", display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
            <span className="k muted">{daily ? `Daily #${dayNo(today)}` : seed === challengeSeed ? "Friend's run" : "Free play"} · Round {n + 1}</span>
            <span className="k gold" aria-live="polite">Streak {phase === "over" ? n : picked && picked === round.answer ? n + 1 : n}</span>
          </div>
          <StatBanner r={round} />
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: "clamp(8px,2vw,14px)", position: "relative" }}>
            <Card p={round.a} r={round} side="a" picked={picked} onPick={() => pick("a")} />
            <Card p={round.b} r={round} side="b" picked={picked} onPick={() => pick("b")} />
            <span aria-hidden className="k" style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 34, height: 34, borderRadius: 99, display: "grid", placeItems: "center",
              background: "var(--bg)", border: "1px solid rgba(243,238,230,.2)", fontSize: 10.5, color: "var(--soft)", letterSpacing: ".06em" }}>VS</span>
          </div>
          <div style={{ minHeight: 26, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }} aria-live="polite">
            {picked ? (
              <>
                <span style={{ fontSize: 15, fontWeight: 600, color: picked === round.answer ? "#7FD69A" : "#F08A7E" }}>
                  {picked === round.answer ? (round.surprise ? "Right. Not the obvious one." : "Right.") : "Wrong. That's the run."}
                  {surv && surv.reached >= 10 && surv.pct !== null ? <span className="muted" style={{ fontWeight: 400 }}> {surv.pct}% of fans got this one today.</span> : null}
                </span>
                {phase === "play" && picked === round.answer ? <button type="button" className="pill on" style={{ minHeight: 40 }} onClick={next}>Next</button> : null}
              </>
            ) : <span className="muted" style={{ fontSize: 14 }}>Tap a player. One miss ends the run.</span>}
          </div>
        </section>
      ) : null}

      {phase === "over" && round ? (
        <Over n={n} r={round} daily={daily} day={today} stats={stats} copied={copied} best={best} badge={badge}
          onShare={share} onChallenge={challenge} xHref={xHref}
          onAgain={() => { track("hl_replay", { from: daily ? "daily" : "free" }); start(newSeed()); }} />
      ) : null}
    </div>
  );
}

function StatBanner({ r }: { r: Round }) {
  const s = STATS[r.stat], hi = r.dir === "hi";
  return (
    <div style={{ display: "grid", gap: 6, justifyItems: "center", textAlign: "center" }}>
      <span className="k" style={{ padding: "5px 12px", borderRadius: 999, fontWeight: 700, fontSize: 12, background: hi ? "var(--gold)" : "#B9A4F0", color: "var(--bg)" }}>
        {hi ? "Who's higher?" : "Who's lower?"}
      </span>
      <h2 style={{ margin: 0, fontSize: "clamp(24px,5.4vw,34px)", letterSpacing: -1, lineHeight: 1.05 }}>{s.label}</h2>
      {s.explain ? <p className="muted" style={{ margin: 0, fontSize: 13.5, maxWidth: "36em" }}>{s.explain}</p> : null}
    </div>
  );
}

function Card({ p, r, side, picked, onPick }: { p: P; r: Round; side: "a" | "b"; picked: "a" | "b" | null; onPick: () => void }) {
  const shown = picked !== null;
  const win = r.answer === side, mine = picked === side;
  const border = !shown ? "rgba(243,238,230,.16)" : win ? "#7FD69A" : mine ? "#F08A7E" : "rgba(243,238,230,.12)";
  const bg = !shown ? "rgba(10,9,12,.35)" : win ? "rgba(127,214,154,.1)" : mine ? "rgba(240,138,126,.1)" : "rgba(10,9,12,.25)";
  return (
    <button type="button" onClick={onPick} disabled={shown} aria-label={`${p.name}, ${p.season}`}
      style={{ minWidth: 0, minHeight: "clamp(178px,30vw,216px)", display: "grid", alignContent: "space-between", gap: 10, padding: "16px clamp(10px,2.4vw,18px)", borderRadius: 22, textAlign: "left",
        cursor: shown ? "default" : "pointer", font: "inherit", color: "var(--ink)", border: `1.5px solid ${border}`, background: bg, transition: "border-color .25s, background .25s, transform .2s" }}>
      <span style={{ display: "grid", gap: 4 }}>
        <span className="k gold" style={{ fontSize: 11 }}>{short(p.season)} · {record(p.season)}</span>
        <strong style={{ fontSize: "clamp(18px,4.6vw,26px)", lineHeight: 1.05, letterSpacing: -0.5, overflowWrap: "anywhere" }}>{p.name}</strong>
        <span className="muted" style={{ fontSize: 12.5 }}>{p.gp} games</span>
      </span>
      <span className="mono" style={{ fontSize: "clamp(30px,7vw,44px)", fontWeight: 800, letterSpacing: -1.5, lineHeight: 1, color: shown ? (win ? "#7FD69A" : "var(--ink)") : "rgba(243,238,230,.22)" }}>
        {shown ? <CountUp to={val(p, r.stat)!} k={r.stat} /> : "?"}
      </span>
    </button>
  );
}

function CountUp({ to, k }: { to: number; k: Round["stat"] }) {
  const [v, setV] = useState(reduced() ? to : 0);
  useEffect(() => {
    if (reduced()) { setV(to); return; }
    let raf = 0; const t0 = performance.now(), dur = 550;
    const tick = (t: number) => { const f = Math.min(1, (t - t0) / dur); setV(to * (1 - Math.pow(1 - f, 3))); if (f < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{fmt(STATS[k].dec === 0 ? Math.round(v) : v, k)}</>;
}

function Intro({ day, stats, doneToday, best, challengeSeed, onDaily, onChallenge, onFree }: {
  day: string; stats: Stats | null; doneToday: string | null; best: number; challengeSeed: string | null; onDaily: () => void; onChallenge: () => void; onFree: () => void;
}) {
  const mine = doneToday ? Number(doneToday.split("~")[1]) : null;
  return (
    <section className="glass" style={{ padding: "22px clamp(16px,3vw,28px)", display: "grid", gap: 16 }}>
      <BadgeShelf />
      <Sample />
      {challengeSeed ? (
        <div style={{ display: "grid", gap: 8 }}>
          <p style={{ margin: 0, fontWeight: 700 }}>A friend sent you their run. Same questions, in the same order.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-g" onClick={onChallenge}>Play their run</button>
            <button type="button" className="btn btn-o" onClick={onDaily}>{doneToday ? `See your #${dayNo(day)} result` : `Play today's #${dayNo(day)}`}</button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className="btn btn-g" onClick={onDaily}>{doneToday ? `See your #${dayNo(day)}: streak ${mine}` : `Play today's run #${dayNo(day)}`}</button>
          <button type="button" className="btn btn-o" onClick={onFree}>Free play</button>
        </div>
      )}
      <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
        {stats && stats.runs >= 5 && stats.best !== null ? `Today's best streak: ${stats.best}. Average: ${stats.avg}. ` : ""}
        {best ? `Your best in free play: ${best}. ` : ""}
        Everyone gets the same questions each day, and your first run counts. Free play is endless and never counts.
      </p>
    </section>
  );
}

// A static look at a round, so the page explains itself before you tap anything.
function Sample() {
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <span className="k gold">How it works</span>
      <p style={{ margin: 0, fontSize: 16 }}>Two Raptors seasons. One stat, numbers hidden. Tap the player who&apos;s <strong>higher</strong>, or <strong>lower</strong> when the round says so. Stats rotate every round, from points to plus-minus. Every round gets a little harder. Get one wrong and the run is over.</p>
      <p className="soft" style={{ margin: 0, fontSize: 14.5 }}>Warm-up: in 2018-19, who had the better plus-minus, Kawhi Leonard or Danny Green? <span className="muted">(Answer when you finish your run.)</span></p>
    </div>
  );
}

function Over({ n, r, daily, day, stats, copied, best, badge, onShare, onChallenge, xHref, onAgain }: {
  n: number; r: Round; daily: boolean; day: string; stats: Stats | null; copied: string; best: number; badge: { best: number; fresh: Tier | null } | null;
  onShare: () => void; onChallenge: () => void; xHref: string; onAgain: () => void;
}) {
  const pct = daily && stats && stats.runs >= 5 ? beatPct(stats.hist, n) : null;
  const box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "nearest" }); }, []);
  const line = n === 0 ? "Out on the first one." : n >= 20 ? "That's a real Raptors brain." : n >= 10 ? "Double digits. Respect." : n >= 5 ? "Solid run." : "Short one. Run it back.";
  return (
    <section ref={box} className="glass" style={{ padding: "22px clamp(16px,3vw,28px)", display: "grid", gap: 16 }} aria-live="polite">
      <div style={{ display: "grid", gap: 4 }}>
        <span className="k gold">{daily ? `Daily #${dayNo(day)}` : "Free play"} · Run over</span>
        <h2 style={{ margin: 0, fontSize: "clamp(34px,7vw,54px)", letterSpacing: -2, lineHeight: 1 }}>Streak: {n}</h2>
        <p className="soft" style={{ margin: 0, fontSize: 16 }}>{line}{pct !== null ? ` Better than ${pct}% of today's ${stats!.runs.toLocaleString()} runs.` : ""}{!daily && best && n >= best && n > 0 ? " New personal best." : ""}</p>
      </div>
      <p style={{ margin: 0, fontSize: 15 }}><span className="muted">Out on {STATS[r.stat].label}:</span> {reveal(r)}</p>
      {badge ? <BadgeResult game="hl" best={badge.best} fresh={badge.fresh} /> : null}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-g" onClick={onShare}>{copied === "share" ? "Copied ✓" : "Share your streak"}</button>
        <a className="btn btn-o" href={xHref} target="_blank" rel="noopener" onClick={() => track("hl_share", { how: "x", daily, streak: n })}>Post on X</a>
        <button type="button" className="btn btn-o" onClick={onChallenge}>{copied === "link" ? "Link copied ✓" : "Challenge a friend"}</button>
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="btn btn-o" onClick={onAgain}>Play again (free play)</button>
        {stats && daily && stats.best !== null && stats.runs >= 5 ? <span className="muted" style={{ fontSize: 14 }}>Today&apos;s best: {stats.best}</span> : null}
      </div>
      <DailyAsk source="hl" title="There's a new run tomorrow. Get the link at 9&nbsp;AM." sub="It comes with the Raptors news, and the grades after every game." />
      <p className="soft" style={{ margin: 0, fontSize: 14.5 }}>Warm-up answer: Danny Green, +8.0 a game in 2018-19. Kawhi was +5.9.</p>
      <a href="/raptordle" onClick={() => track("hl_to_raptordle")} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 16, border: "1px solid rgba(217,184,120,.4)", background: "rgba(217,184,120,.06)", textDecoration: "none", color: "var(--ink)" }}>
        <span style={{ display: "grid", gap: 2 }}><strong>Now guess today&apos;s mystery Raptor</strong><span className="soft" style={{ fontSize: 14 }}>Raptordle: one player a day, eight guesses, stats as clues.</span></span>
        <span aria-hidden className="gold" style={{ fontSize: 22 }}>→</span>
      </a>
    </section>
  );
}
