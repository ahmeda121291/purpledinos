"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "./Analytics";
import DailyAsk from "./DailyAsk";
import { BadgeResult, BadgeShelf } from "./Badges";
import { badgeLine, bests, record as recordBadge, type Tier } from "@/lib/badges";
import {
  CHAMPS, CHAMPS_STRENGTH, SEASON_INFO, SEASONS, SLOTS, dailySeed, dayNo, decode, encode, play, roster, sharePost, short, torontoDay, wheel,
  type P, type Pick, type Series, type Slot,
} from "@/lib/champs/engine";

const SITE = "https://www.purpledinos.ca";
const LS = "pd_champs";
type Stats = { day: string; runs: number; beat: number | null; picks: Record<string, number> };
type Phase = "intro" | "spin" | "pick" | "ready" | "series" | "done";

const lineOf = (p: P) => `${p.ppg} pts · ${p.rpg} reb · ${p.apg} ast${p.spg >= 1.2 ? ` · ${p.spg} stl` : ""}${p.bpg >= 1.2 ? ` · ${p.bpg} blk` : ""} · ${p.ts} TS%`;
const fitLabel = (p: P) => [...new Set(p.fits.map((s) => SLOTS[s]))].join(" / ") || "Any (out of position)";

function saved(): Record<string, string> { try { return JSON.parse(localStorage.getItem(LS) || "{}"); } catch { return {}; } }
function save(day: string, code: string) { try { const m = saved(); m[day] = code; localStorage.setItem(LS, JSON.stringify(m)); } catch { /* private mode */ } }
// Daily wheels won, counted from the runs saved in this browser.
function titles() {
  return Object.values(saved()).filter((c) => { const r = decode(c); return r && r.seed.startsWith("d") && play(r.seed, r.five).won; }).length;
}
function newSeed() { return `f${Math.random().toString(36).slice(2, 9)}`; }

export default function Champs({ initialSeed }: { initialSeed?: string | null }) {
  const today = useMemo(() => torontoDay(), []);
  const todaySeed = dailySeed(today);
  const [seed, setSeed] = useState<string>(todaySeed);
  const [phase, setPhase] = useState<Phase>("intro");
  const [order, setOrder] = useState<string[]>([]); // the five seasons this run will spin, after any re-spin
  const [season, setSeason] = useState<string | null>(null);
  const [respun, setRespun] = useState(false);
  const [rolling, setRolling] = useState<string | null>(null);
  const [picks, setPicks] = useState<(Pick | null)[]>([null, null, null, null, null]);
  const [open, setOpen] = useState<number | null>(null);  // pool index of the player whose slot choice is showing
  const [shown, setShown] = useState(0);            // games revealed so far
  const [stats, setStats] = useState<Stats | null>(null);
  const [copied, setCopied] = useState<"" | "share" | "link">("");
  const [doneToday, setDoneToday] = useState<string | null>(null);
  const [badge, setBadge] = useState<{ best: number; fresh: Tier | null } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const daily = seed === todaySeed;
  const seasons = useMemo(() => wheel(seed), [seed]);
  const five = picks.filter(Boolean) as Pick[];
  const series = useMemo(() => (five.length === 5 ? play(seed, [...five].sort((a, b) => a.slot - b.slot)) : null), [seed, five]);
  const code = five.length === 5 ? encode(seed, [...five].sort((a, b) => a.slot - b.slot)) : null;

  useEffect(() => {
    const m = saved();
    if (m[today]) setDoneToday(m[today]);
    if (initialSeed && /^[df][a-z0-9]{4,12}$/.test(initialSeed)) setSeed(initialSeed);
    fetch(`/api/champs/stats?day=${today}`).then((r) => r.json()).then((s) => { if (s && typeof s.runs === "number") setStats(s); }).catch(() => {});
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [today, initialSeed]);

  const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  function roll(target: string, then: () => void) {
    if (reduced()) { setRolling(null); then(); return; }
    let k = 0;
    setRolling(SEASONS[Math.floor(Math.random() * SEASONS.length)]);
    const t = setInterval(() => {
      k++;
      if (k >= 11) { clearInterval(t); setRolling(null); then(); return; }
      setRolling(k === 10 ? target : SEASONS[Math.floor(Math.random() * SEASONS.length)]);
    }, 75 + k * 8);
  }

  function start(s: string) {
    setSeed(s); setPicks([null, null, null, null, null]); setRespun(false); setShown(0); setOpen(null); setSeason(null);
    const w = wheel(s);
    setOrder(w.slice(0, 5));
    setPhase("spin");
    track("champs_start", { daily: s === todaySeed, challenge: Boolean(initialSeed) && s === initialSeed });
    roll(w[0], () => { setSeason(w[0]); setPhase("pick"); });
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function respin() {
    if (respun || !season) return;
    setRespun(true); setOpen(null); setPhase("spin");
    setOrder((o) => o.map((x) => (x === season ? seasons[5] : x)));
    track("champs_respin", { from: season });
    roll(seasons[5], () => { setSeason(seasons[5]); setPhase("pick"); });
  }

  function place(p: P, slot: Slot) {
    const next = [...picks]; next[slot] = { p, slot }; setPicks(next); setOpen(null);
    track("champs_pick", { season: p.season, player: p.name, slot: SLOTS[slot], fit: p.fits.includes(slot) });
    const filled = next.filter(Boolean).length;
    if (filled === 5) { setSeason(null); setPhase("ready"); return; }
    const nextSeason = order[filled];
    setPhase("spin");
    top.current?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
    roll(nextSeason, () => { setSeason(nextSeason); setPhase("pick"); });
  }

  function tapPlayer(p: P) {
    const openSlots = ([0, 1, 2, 3, 4] as Slot[]).filter((s) => !picks[s]);
    const fitOpen = openSlots.filter((s) => p.fits.includes(s));
    // Guard slots are the same slot twice: one fitting kind means one obvious choice.
    const kinds = new Set(fitOpen.map((s) => SLOTS[s]));
    if (kinds.size === 1) { place(p, fitOpen[0]); return; }
    setOpen(open === p.i ? null : p.i);
  }

  function playSeries() {
    if (!series || !code) return;
    setPhase("series"); setShown(0);
    track("champs_finish", { daily, won: series.won, wins: series.wins, losses: series.losses });
    if (daily) {
      save(today, code); setDoneToday(code);
      const b = recordBadge("champs", titles());
      setBadge(b);
      if (b.fresh) track("badge_earned", { game: "champs", badge: b.fresh.name });
    } else setBadge({ best: bests().champs, fresh: null });
    fetch("/api/champs/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })
      .then((r) => r.json()).then((r) => { if (r?.stats) setStats(r.stats); }).catch(() => {});
    if (reduced()) { setShown(series.games.length); setPhase("done"); return; }
    let k = 0;
    timer.current = setInterval(() => {
      k++; setShown(k);
      if (k >= series.games.length) { if (timer.current) clearInterval(timer.current); setTimeout(() => setPhase("done"), 500); }
    }, 850);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showSaved(c: string) {
    const r = decode(c);
    if (!r) return;
    const arr: (Pick | null)[] = [null, null, null, null, null];
    r.five.forEach((x) => { arr[x.slot] = x; });
    setSeed(r.seed); setPicks(arr); setShown(7); setPhase("done");
    setBadge({ best: Math.max(bests().champs, titles()), fresh: null });
  }

  const postOpts = (badge: string) => ({ beat: daily ? stats?.beat ?? null : null, runs: stats?.runs, badge });

  async function share() {
    if (!series || !code) return;
    const url = `${SITE}/champs/r/${code}`;
    const text = `${sharePost(seed, five, series, postOpts(daily ? badgeLine("champs", titles()) : ""))}\n${url}`;
    track("champs_share", { how: "share", daily, won: series.won });
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); setCopied("share"); setTimeout(() => setCopied(""), 2200);
    } catch { /* closed the sheet */ }
  }
  async function challenge() {
    if (!series) return;
    const url = `${SITE}/champs?s=${seed}`;
    const text = `Same five spins I got. I went ${series.wins}-${series.losses} against the '19 champs. Beat that: ${url}`;
    track("champs_share", { how: "challenge", daily });
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); setCopied("link"); setTimeout(() => setCopied(""), 2200);
    } catch { /* closed */ }
  }

  const xBadge = series && daily && phase === "done" ? badgeLine("champs", badge?.best ?? 0) : "";
  const xText = series ? encodeURIComponent(`${sharePost(seed, five, series, postOpts(xBadge))}\nvia @PurpleDinosTO`) : "";
  const xUrl = code ? encodeURIComponent(`${SITE}/champs/r/${code}`) : "";
  const filled = five.length;
  const info = season ? SEASON_INFO[season] : null;

  return (
    <div ref={top} style={{ display: "grid", gap: 18, scrollMarginTop: 90 }}>
      {/* The lineup tray: always visible once a run starts */}
      {phase !== "intro" ? <Tray picks={picks} /> : null}

      {phase === "intro" ? (
        <Intro
          daily={seed === todaySeed} day={today} stats={stats} doneToday={doneToday} challengeSeed={initialSeed && initialSeed !== todaySeed ? initialSeed : null}
          onDaily={() => (doneToday ? showSaved(doneToday) : start(todaySeed))}
          onFree={() => start(initialSeed && initialSeed !== todaySeed ? initialSeed : newSeed())}
          onFresh={() => start(newSeed())}
        />
      ) : null}

      {(phase === "spin" || phase === "pick") ? (
        <section className="glass" style={{ padding: "20px clamp(14px,3vw,26px)", display: "grid", gap: 14 }} aria-live="polite">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
            <span className="k gold">Spin {Math.min(filled + 1, 5)} of 5{daily ? ` · Daily #${dayNo(today)}` : " · Free play"}</span>
            <span className="k muted">{respun ? "Re-spin used" : "1 re-spin left"}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <div className="mono" style={{ fontSize: "clamp(40px,9vw,64px)", fontWeight: 800, letterSpacing: -2, lineHeight: 1, color: rolling ? "var(--muted)" : "var(--ink)", minWidth: "4.6ch" }}>
              {rolling ? short(rolling) : season ? short(season) : "…"}
            </div>
            {info && !rolling ? (
              <div style={{ display: "grid", gap: 2 }}>
                <strong style={{ fontSize: 18 }}>{season} Raptors</strong>
                <span className="soft" style={{ fontSize: 14.5 }}>{info.w}-{info.l} · {info.end}</span>
              </div>
            ) : null}
          </div>
          {phase === "pick" && season ? (
            <>
              <p className="soft" style={{ margin: 0, fontSize: 15 }}>Pick one player from this team. Open spots: {([0, 1, 2, 3, 4] as Slot[]).filter((s) => !picks[s]).map((s) => SLOTS[s]).join(", ")}.</p>
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                {roster(season).map((p) => {
                  const taken = five.some((x) => x.p.id === p.id);
                  const openSlots = ([0, 1, 2, 3, 4] as Slot[]).filter((s) => !picks[s]);
                  const fitsOpen = openSlots.some((s) => p.fits.includes(s));
                  return (
                    <li key={p.i}>
                      <button type="button" disabled={taken} onClick={() => tapPlayer(p)} aria-expanded={open === p.i}
                        style={{ width: "100%", textAlign: "left", display: "grid", gap: 3, padding: "12px 14px", borderRadius: 16, cursor: taken ? "not-allowed" : "pointer", font: "inherit", color: "var(--ink)",
                          border: `1px solid ${open === p.i ? "var(--gold)" : "rgba(243,238,230,.14)"}`, background: open === p.i ? "rgba(217,184,120,.08)" : "rgba(10,9,12,.35)", opacity: taken ? 0.4 : 1 }}>
                        <span style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                          <strong style={{ fontSize: 16.5 }}>{p.name}</strong>
                          <span className="k" style={{ color: fitsOpen ? "var(--gold)" : "var(--muted)", fontSize: 11 }}>{taken ? "Already on your team" : fitLabel(p)}</span>
                        </span>
                        <span className="soft mono" style={{ fontSize: 12.5 }}>{lineOf(p)} · {p.gp} games</span>
                      </button>
                      {open === p.i ? (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", padding: "10px 4px 2px" }}>
                          {openSlots.filter((s, k, a) => !(s === 1 && a.includes(0))).map((s) => {
                            const ok = p.fits.includes(s);
                            return (
                              <button key={s} type="button" className={`pill ${ok ? "on" : ""}`} onClick={() => place(p, s)}>
                                {ok ? `Play him at ${SLOTS[s].toLowerCase()}` : `${SLOTS[s]} (out of position, −3)`}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {!respun ? (
                <div><button type="button" className="btn btn-o" style={{ minHeight: 44, padding: "0 20px" }} onClick={respin}>Re-spin this season (1 left)</button></div>
              ) : null}
            </>
          ) : null}
        </section>
      ) : null}

      {phase === "ready" && series ? (
        <section className="glass" style={{ padding: "22px clamp(14px,3vw,26px)", display: "grid", gap: 14, textAlign: "center" }}>
          <span className="k gold">Your five is set</span>
          <h2 style={{ margin: 0, fontSize: "clamp(26px,5vw,36px)", letterSpacing: -1 }}>Now play the 2019 champions</h2>
          <p className="soft" style={{ margin: 0 }}>Best of seven. The champs have home court.</p>
          <div><button type="button" className="btn btn-g" onClick={playSeries}>Tip it off</button></div>
        </section>
      ) : null}

      {(phase === "series" || phase === "done") && series ? (
        <Result
          series={series} shown={shown} done={phase === "done"} daily={daily} day={today} stats={stats} five={[...five].sort((a, b) => a.slot - b.slot)}
          copied={copied} badge={badge} onShare={share} onChallenge={challenge} xHref={`https://x.com/intent/post?text=${xText}&url=${xUrl}`}
          onAgain={() => { track("champs_replay", { from: daily ? "daily" : "free" }); start(newSeed()); }}
        />
      ) : null}
    </div>
  );
}

function Tray({ picks }: { picks: (Pick | null)[] }) {
  return (
    <div role="list" aria-label="Your five" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: 8 }}>
      {picks.map((x, s) => (
        <div role="listitem" key={s} style={{ minWidth: 0, minHeight: 76, padding: "10px 8px", borderRadius: 16, display: "grid", alignContent: "start", gap: 3,
          border: x ? "1px solid rgba(217,184,120,.55)" : "1px dashed rgba(243,238,230,.22)", background: x ? "rgba(217,184,120,.07)" : "transparent" }}>
          <span className="k" style={{ fontSize: 10.5, color: x ? "var(--gold)" : "var(--muted)" }}>{SLOTS[s]}</span>
          {x ? (
            <>
              <strong title={x.p.name} style={{ fontSize: 13, lineHeight: 1.15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.p.name.split(" ").slice(-1)[0]}</strong>
              <span className="muted mono" style={{ fontSize: 11 }}>{short(x.p.season)}{x.p.fits.includes(x.slot) ? "" : " · off"}</span>
            </>
          ) : <span className="muted" style={{ fontSize: 13 }}>Open</span>}
        </div>
      ))}
    </div>
  );
}

function Intro({ daily, day, stats, doneToday, challengeSeed, onDaily, onFree, onFresh }: {
  daily: boolean; day: string; stats: Stats | null; doneToday: string | null; challengeSeed: string | null; onDaily: () => void; onFree: () => void; onFresh: () => void;
}) {
  return (
    <section className="glass" style={{ padding: "22px clamp(16px,3vw,28px)", display: "grid", gap: 16 }}>
      <BadgeShelf />
      <div style={{ display: "grid", gap: 8 }}>
        <span className="k gold">The opponent</span>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: 8 }}>
          {CHAMPS.map(({ p, slot }) => (
            <div key={p.id} style={{ minWidth: 0, padding: "10px 8px", borderRadius: 16, border: "1px solid rgba(185,164,240,.4)", background: "rgba(107,63,212,.12)", display: "grid", gap: 2 }}>
              <span className="k" style={{ fontSize: 10.5, color: "#B9A4F0" }}>{SLOTS[slot]}</span>
              <strong style={{ fontSize: 13, lineHeight: 1.15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name.split(" ").slice(-1)[0]}</strong>
              <span className="muted mono" style={{ fontSize: 11 }}>{p.ppg} pts</span>
            </div>
          ))}
        </div>
        <p className="soft" style={{ margin: 0, fontSize: 14.5 }}>Lowry, Green, Kawhi, Siakam and Gasol. Team rating {CHAMPS_STRENGTH.total}. Home court is theirs.</p>
      </div>
      {challengeSeed ? (
        <div style={{ display: "grid", gap: 8 }}>
          <p style={{ margin: 0, fontWeight: 700 }}>A friend sent you their spins. Same five seasons, your picks.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-g" onClick={onFree}>Play their spins</button>
            <button type="button" className="btn btn-o" onClick={onDaily}>{doneToday ? "See today's result" : `Play today's wheel #${dayNo(day)}`}</button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className="btn btn-g" onClick={onDaily}>{doneToday ? `See your #${dayNo(day)} result` : `Spin today's wheel #${dayNo(day)}`}</button>
          <button type="button" className="btn btn-o" onClick={onFresh}>Free play</button>
        </div>
      )}
      <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
        {daily && stats && stats.runs >= 5 && stats.beat !== null ? `${stats.beat}% of ${stats.runs.toLocaleString()} fans have beaten the champs today. ` : ""}
        Everyone gets the same five seasons each day. Free play is unlimited and never counts.
      </p>
    </section>
  );
}

function Result({ series, shown, done, daily, day, stats, five, copied, badge, onShare, onChallenge, xHref, onAgain }: {
  series: Series; shown: number; done: boolean; daily: boolean; day: string; stats: Stats | null; five: Pick[]; copied: string; badge: { best: number; fresh: Tier | null } | null;
  onShare: () => void; onChallenge: () => void; xHref: string; onAgain: () => void;
}) {
  const g = series.games.slice(0, shown);
  const w = g.filter((x) => x.won).length, l = g.length - w;
  return (
    <section className="glass" style={{ padding: "22px clamp(14px,3vw,26px)", display: "grid", gap: 16 }} aria-live="polite">
      <div style={{ display: "grid", gap: 4 }}>
        <span className="k gold">{done ? (daily ? `Daily #${dayNo(day)}` : "Free play") : "The series"}</span>
        <h2 style={{ margin: 0, fontSize: "clamp(30px,6vw,46px)", letterSpacing: -1.5, lineHeight: 1 }}>
          {done ? series.line : `You ${w} · Champs ${l}`}
        </h2>
      </div>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
        {series.games.map((x, k) => (
          <li key={x.n} style={{ display: "grid", gridTemplateColumns: "64px 1fr auto", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 12,
            background: k < shown ? (x.won ? "rgba(107,63,212,.22)" : "rgba(243,238,230,.05)") : "transparent", border: "1px solid rgba(243,238,230,.08)", opacity: k < shown ? 1 : 0.35, transition: "all .3s" }}>
            <span className="k muted" style={{ fontSize: 11 }}>Game {x.n}</span>
            <span className="soft" style={{ fontSize: 13 }}>{x.home === "you" ? "at your place" : "at the champs"}</span>
            <span className="mono" style={{ fontWeight: 700 }}>{k < shown ? `${x.you}-${x.them} ${x.won ? "W" : "L"}` : "…"}</span>
          </li>
        ))}
      </ol>
      {done ? (
        <>
          {badge ? <BadgeResult game="champs" best={badge.best} fresh={badge.fresh} /> : null}
          <p style={{ margin: 0, fontSize: 16 }}>Series MVP: <strong>{series.mvp.name}</strong> <span className="muted">({short(series.mvp.season)})</span>, {series.mvp.ppg} points a game.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-g" onClick={onShare}>{copied === "share" ? "Copied ✓" : "Share your five"}</button>
            <a className="btn btn-o" href={xHref} target="_blank" rel="noopener" onClick={() => track("champs_share", { how: "x", daily })}>Post on X</a>
            <button type="button" className="btn btn-o" onClick={onChallenge}>{copied === "link" ? "Link copied ✓" : "Challenge a friend"}</button>
          </div>
          <DailyAsk source="champs" title="Five new spins tomorrow. Get the link at 9&nbsp;AM." sub="It comes with the Raptors news, and the grades after every game." />
          <div style={{ display: "grid", gap: 8 }}>
            <span className="k muted">How the Lab saw it</span>
            <p style={{ margin: 0, fontSize: 15 }}>Your five rated <strong>{series.you}</strong>. The champs rated <strong>{series.them}</strong>.{" "}
              {series.you > series.them ? "You were the better team on paper." : series.you === series.them ? "Dead even on paper." : "They were the better team on paper."}</p>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, fontSize: 14.5 }} className="soft">
              {five.map((x) => {
                const pct = daily && stats ? stats.picks[`${x.p.season}:${x.p.id}`] : undefined;
                return <li key={x.slot}><strong className="ink">{x.p.name}</strong> {short(x.p.season)}, {SLOTS[x.slot].toLowerCase()}: rating {x.p.rating}{pct !== undefined && stats && stats.runs >= 5 ? `. ${pct}% of fans took him from that team` : ""}</li>;
              })}
              {series.notes.map((n) => <li key={n.text}>{n.text}: {n.pts > 0 ? "+" : ""}{n.pts}</li>)}
            </ul>
            {daily && stats && stats.runs >= 5 && stats.beat !== null ? <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>{stats.beat}% of {stats.runs.toLocaleString()} fans beat the champs today.</p> : null}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" className="btn btn-o" onClick={onAgain}>Play again (free play)</button>
            <a href="#how" className="muted" style={{ fontSize: 14 }}>How the sim works</a>
          </div>
          <a href="/higher-lower" onClick={() => track("champs_to_hl")} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 16, border: "1px solid rgba(217,184,120,.4)", background: "rgba(217,184,120,.06)", textDecoration: "none", color: "var(--ink)" }}>
            <span style={{ display: "grid", gap: 2 }}><strong>Now play Higher or Lower</strong><span className="soft" style={{ fontSize: 14 }}>Two Raptors, one hidden stat. Pick who&rsquo;s higher until you miss.</span></span>
            <span aria-hidden className="gold" style={{ fontSize: 22 }}>→</span>
          </a>
        </>
      ) : null}
    </section>
  );
}

export { GameSwitch } from "./GameSwitch";
