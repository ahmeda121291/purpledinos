"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "./Analytics";
import DailyAsk from "./DailyAsk";
import { markOnList } from "./EmailSignup";
import { BadgeResult } from "./Badges";
import { badgeLine, record as recordBadge, type Tier } from "@/lib/badges";
import { SHOW_BOARD_FROM } from "@/lib/counts";
import { sharePost } from "@/lib/raptordleShare";

type Cell = { v: string; hit: "exact" | "close" | "miss"; dir: "up" | "down" | null };
type Row = { player_id: number; name: string; cells: Cell[]; correct: boolean };
type State = {
  no: number; day: string; max: number; cols: { key: string; label: string }[]; rows: Row[]; done: boolean; solved: boolean;
  answer: Record<string, string> | null; share: string | null; today?: { played: number; solved: number; avg: number | null } | null; signedIn: boolean; name: string | null; tagOk: boolean; kind: "x" | "email" | null;
};
type BoardRow = { rank: number; name: string; kind: string; avatar: string | null; points: number; played: number; solved: number; avg_guesses: number | null; me: boolean };

const SITE = "https://www.purpledinos.ca/raptordle";
const EXACT = "#3E9B5C", CLOSE = "#C8922E";
const LS = "pd_rd_local";

// Anonymous streaks live in this browser only (signed-in players get theirs from the server).
function localStreak(day: string, solved: boolean | null) {
  try {
    const m: Record<string, boolean> = JSON.parse(localStorage.getItem(LS) || "{}");
    if (solved !== null) { m[day] = solved; localStorage.setItem(LS, JSON.stringify(m)); }
    let n = 0; const d = new Date(`${day}T12:00:00Z`);
    if (!m[day]) d.setUTCDate(d.getUTCDate() - 1); // today not solved yet: count up to yesterday
    while (m[d.toISOString().slice(0, 10)]) { n++; d.setUTCDate(d.getUTCDate() - 1); }
    return n;
  } catch { return 0; }
}

function untilMidnightET() {
  const now = new Date();
  const et = new Date(now.toLocaleString("en-US", { timeZone: "America/Toronto" }));
  const next = new Date(et); next.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((next.getTime() - et.getTime()) / 1000));
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
}

export default function Raptordle({ authOn }: { authOn: boolean }) {
  const [st, setSt] = useState<State | null>(null);
  const [names, setNames] = useState<[number, string][]>([]);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [streak, setStreak] = useState(0);
  const [board, setBoard] = useState<{ week: BoardRow[]; season: BoardRow[]; me: any } | null>(null);
  const [tab, setTab] = useState<"week" | "season">("week");
  const [clock, setClock] = useState("");
  const [badge, setBadge] = useState<{ best: number; fresh: Tier | null } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const loadBoard = () => fetch("/api/raptordle/board", { cache: "no-store" }).then((r) => r.json()).then(setBoard).catch(() => {});
  useEffect(() => {
    // The board loads after the state call, which is where a just-signed-in player's board gets claimed.
    fetch("/api/raptordle/state", { cache: "no-store" }).then((r) => r.json()).then((s) => { if (!s.error) { setSt(s); setStreak(localStreak(s.day, s.done ? s.solved : null)); } else setErr(s.error); }).catch(() => setErr("Couldn't load today's puzzle.")).finally(loadBoard);
    fetch("/api/raptordle/players").then((r) => r.json()).then(setNames).catch(() => {});
    setClock(untilMidnightET());
    const t = setInterval(() => setClock(untilMidnightET()), 30000);
    return () => clearInterval(t);
  }, []);

  const guessed = useMemo(() => new Set((st?.rows ?? []).map((r) => r.player_id)), [st]);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (t.length < 2) return [];
    const fold = (n: string) => n.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return names.filter(([id, n]) => !guessed.has(id) && (fold(n).startsWith(t) || fold(n).split(/[\s-]+/).some((w) => w.startsWith(t)))).slice(0, 7);
  }, [q, names, guessed]);

  async function guess(id: number) {
    if (busy || !st || st.done) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/raptordle/guess", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ player_id: id }) }).then((x) => x.json()).catch(() => ({ error: "Couldn't reach the Lab. Try again." }));
    setBusy(false);
    if (r.state) {
      setSt(r.state);
      if (r.state.done) {
        setStreak(localStreak(r.state.day, r.state.solved));
        track("raptordle_done", { solved: r.state.solved, guesses: r.state.rows.length, signed_in: r.state.signedIn });
        if (r.state.signedIn) loadBoard();
      } else track("raptordle_guess", { n: r.state.rows.length });
    }
    if (r.error) setErr(r.error);
    setQ(""); setHi(0); input.current?.focus();
  }

  // Badges go by the streak you're on (signed-in players: the server's, which follows them across devices).
  const liveStreak = st?.signedIn && board?.me ? Number(board.me.streak ?? 0) : streak;
  useEffect(() => {
    if (!st?.done) return;
    const b = recordBadge("raptordle", Math.max(liveStreak, st.signedIn && board?.me ? Number(board.me.best_streak ?? 0) : 0));
    setBadge((prev) => ({ best: b.best, fresh: b.fresh ?? prev?.fresh ?? null }));
    if (b.fresh) track("badge_earned", { game: "raptordle", badge: b.fresh.name });
  }, [st?.done, st?.signedIn, liveStreak, board?.me]);
  const shareBody = st?.share ? sharePost(st.no, st.rows, st.solved, st.today, badgeLine("raptordle", liveStreak)) : "";

  async function share() {
    if (!st?.share) return;
    const text = `${shareBody}\npurpledinos.ca/r`;
    track("raptordle_share", { solved: st.solved });
    try {
      if ((navigator as any).share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) { await (navigator as any).share({ text }); return; }
      await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000);
    } catch { /* cancelled */ }
  }

  if (!st) return <div className="glass" style={{ padding: 28 }}><p className="soft" style={{ margin: 0 }}>{err || "Loading today's Raptor…"}</p></div>;

  const left = st.max - st.rows.length;
  const xIntent = st.share ? `https://x.com/intent/post?text=${encodeURIComponent(`${shareBody}\nvia @PurpleDinosTO`)}&url=${encodeURIComponent(`${SITE}?utm_source=x&utm_medium=share&utm_campaign=raptordle`)}` : "";

  return (
    <div style={{ display: "grid", gap: 22 }}>
      {/* Board */}
      <section className="glass" style={{ padding: "22px clamp(14px,3vw,28px)" }} aria-label={`Raptordle number ${st.no}`}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          <span className="k gold">Raptordle #{st.no}</span>
          <span className="k muted">{st.done ? `Next Raptor in ${clock}` : `${left} ${left === 1 ? "guess" : "guesses"} left`}</span>
        </div>

        <div role="table" aria-label="Your guesses" style={{ display: "grid", gap: 10 }}>
          <div role="row" style={{ display: "grid", gridTemplateColumns: `repeat(${st.cols.length}, minmax(0,1fr))`, gap: 6 }}>
            {st.cols.map((c) => <span role="columnheader" key={c.key} className="k muted" style={{ fontSize: 10.5, textAlign: "center" }}>{c.label}</span>)}
          </div>
          {st.rows.map((r) => (
            <div role="row" key={r.player_id} style={{ display: "grid", gap: 6 }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: r.correct ? EXACT : "var(--ink)" }}>{r.name}{r.correct ? " ✓" : ""}</span>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${r.cells.length}, minmax(0,1fr))`, gap: 6 }}>
                {r.cells.map((c, i) => (
                  <span role="cell" key={i} aria-label={`${st.cols[i].label} ${c.v}, ${c.hit === "exact" ? "exact" : c.hit === "close" ? "close" : "off"}${c.dir ? `, answer is ${c.dir === "up" ? "higher" : "lower"}` : ""}`}
                    style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3, minHeight: 46, borderRadius: 12, fontFamily: "'JetBrains Mono',monospace", fontSize: 15, fontWeight: 600,
                      background: c.hit === "exact" ? EXACT : c.hit === "close" ? CLOSE : "rgba(243,238,230,.06)", color: c.hit === "miss" ? "var(--ink)" : "#0B0A0F",
                      border: c.hit === "miss" ? "1px solid rgba(243,238,230,.12)" : "0" }}>
                    {c.v}{c.dir ? <span aria-hidden style={{ fontSize: 13 }}>{c.dir === "up" ? "↑" : "↓"}</span> : null}
                  </span>
                ))}
              </div>
            </div>
          ))}
          {!st.rows.length ? <p className="soft" style={{ margin: "6px 0 0", fontSize: 14.5 }}>Name any Raptor to start. Each guess shows how his Raptors numbers compare to the mystery player&apos;s: <b style={{ color: EXACT }}>green</b> is exact, <b style={{ color: CLOSE }}>gold</b> is close, arrows point toward the answer.</p> : null}
        </div>

        {!st.done ? (
          <div style={{ position: "relative", marginTop: 18 }}>
            <label htmlFor="rd-guess" className="k muted" style={{ display: "block", marginBottom: 8, fontSize: 11 }}>Your guess</label>
            <input id="rd-guess" ref={input} value={q} autoComplete="off" disabled={busy} placeholder="Start typing a Raptor's name"
              onChange={(e) => { setQ(e.target.value); setHi(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, matches.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
                if (e.key === "Enter" && matches[hi]) { e.preventDefault(); guess(matches[hi][0]); }
              }}
              role="combobox" aria-expanded={matches.length > 0} aria-controls="rd-list" aria-autocomplete="list"
              style={{ width: "100%", minHeight: 52, padding: "0 18px", borderRadius: 16, border: "1px solid rgba(243,238,230,.22)", background: "rgba(10,9,12,.6)", color: "var(--ink)", fontSize: 16, font: "inherit" }} />
            {matches.length ? (
              <ul id="rd-list" role="listbox" style={{ listStyle: "none", margin: "6px 0 0", padding: 6, borderRadius: 16, background: "#17131F", border: "1px solid rgba(243,238,230,.16)", position: "absolute", left: 0, right: 0, zIndex: 5 }}>
                {matches.map(([id, n], i) => (
                  <li key={id} role="option" aria-selected={i === hi}>
                    <button type="button" onClick={() => guess(id)} onMouseEnter={() => setHi(i)}
                      style={{ width: "100%", textAlign: "left", minHeight: 44, padding: "0 12px", borderRadius: 10, border: 0, cursor: "pointer", font: "inherit", fontSize: 15.5, color: "var(--ink)", background: i === hi ? "rgba(107,63,212,.35)" : "transparent" }}>{n}</button>
                  </li>
                ))}
              </ul>
            ) : null}
            {err ? <p role="alert" style={{ margin: "10px 0 0", color: "#E39A9A", fontSize: 14 }}>{err}</p> : null}
          </div>
        ) : null}
      </section>

      {/* Result */}
      {st.done && st.answer ? (
        <section className="glass" style={{ padding: "22px clamp(16px,3vw,28px)", display: "grid", gap: 14 }}>
          <div>
            <span className="k gold">{st.solved ? `Got him in ${st.rows.length}` : "Not today"}</span>
            <h2 style={{ margin: "6px 0 4px", fontSize: "clamp(28px,5vw,40px)", letterSpacing: -1 }}>{st.answer.name}</h2>
            <p className="soft mono" style={{ margin: 0, fontSize: 13.5 }}>{st.cols.map((c) => `${c.label} ${st.answer?.[c.key]}`).join(" · ")}</p>
          </div>
          <pre aria-label="Your result grid" style={{ margin: 0, fontSize: 18, lineHeight: 1.25, fontFamily: "inherit" }}>{st.share?.split("\n").slice(1).join("\n")}</pre>
          <p className="soft" style={{ margin: 0, fontSize: 14.5 }}>Send it to the group chat. The grid never gives away the answer.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="btn btn-g sm" onClick={share}>{copied ? "Copied ✓" : "Share your grid"}</button>
            <a className="btn btn-o sm" href={xIntent} target="_blank" rel="noopener" onClick={() => track("raptordle_share_x")}>Post on X</a>
          </div>
          {badge ? <BadgeResult game="raptordle" best={badge.best} fresh={badge.fresh} /> : null}
          <DailyAsk source="raptordle" title="Get tomorrow's Raptordle at 9&nbsp;AM." sub="It comes with the Raptors news, and the grades after every game." />
          <a href="/champs" onClick={() => track("raptordle_to_champs")} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 16, border: "1px solid rgba(217,184,120,.4)", background: "rgba(217,184,120,.06)", textDecoration: "none", color: "var(--ink)" }}>
            <span style={{ display: "grid", gap: 2 }}><strong>Now beat the &rsquo;19 champs</strong><span className="soft" style={{ fontSize: 14 }}>Spin five Raptors seasons and build a team to take on Kawhi&rsquo;s.</span></span>
            <span aria-hidden className="gold" style={{ fontSize: 22 }}>→</span>
          </a>
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>{st.signedIn && board?.me ? `Streak: ${board.me.streak ?? 0} day${board.me.streak === 1 ? "" : "s"} · best ${board.me.best_streak ?? 0}` : `Your streak: ${streak} day${streak === 1 ? "" : "s"}`}. Come back at midnight to keep it going.</p>
        </section>
      ) : null}

      {/* Sign in, offered after playing, never before */}
      {st.done && !st.signedIn ? <SignIn solved={st.solved} n={st.rows.length} authOn={authOn} /> : null}
      {st.signedIn ? <Settings st={st} onChange={(tagOk) => setSt({ ...st, tagOk })} /> : null}

      {/* Leaderboards */}
      <section className="glass" style={{ padding: "22px clamp(16px,3vw,28px)" }} aria-label="Leaderboard">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>Leaderboard</h2>
          <div role="tablist" style={{ display: "flex", gap: 6 }}>
            {(["week", "season"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="chip" style={{ cursor: "pointer", background: tab === t ? "rgba(217,184,120,.16)" : "transparent", borderColor: tab === t ? "var(--gold)" : undefined, color: "var(--ink)", font: "inherit", fontSize: 13.5 }}>{t === "week" ? "This week" : "Season"}</button>
            ))}
          </div>
        </div>
        <p className="muted" style={{ margin: "0 0 12px", fontSize: 13 }}>Solve in 1 = 8 points, down to 1 point in 8. Ties go to fewer average guesses.</p>
        {board && board[tab].length >= SHOW_BOARD_FROM ? (
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
            {board[tab].map((r) => (
              <li key={`${r.rank}-${r.name}`} style={{ display: "grid", gridTemplateColumns: "34px 1fr auto", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 14, background: r.me ? "rgba(107,63,212,.28)" : "rgba(243,238,230,.03)" }}>
                <span className="mono muted">{r.rank}</span>
                <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}{r.me ? " (you)" : ""}</span>
                <span className="mono" style={{ fontSize: 14 }}><b className="gold">{r.points}</b> <span className="muted">pts · {r.solved}/{r.played}</span></span>
              </li>
            ))}
          </ol>
        ) : <p className="soft" style={{ margin: 0 }}>{tab === "week" ? "Be one of the first five names on this week's board: solve today's and save your streak." : "The first five players start the season board. Get on it early."}</p>}
        {board?.me && (board.me.week_rank || board.me.season_rank) ? <p className="soft" style={{ margin: "12px 0 0", fontSize: 14 }}>You: #{board.me.week_rank ?? "–"} this week ({board.me.week_points ?? 0} pts) · #{board.me.season_rank ?? "–"} this season ({board.me.season_points ?? 0} pts)</p> : null}
      </section>
    </div>
  );
}

function SignIn({ solved, n, authOn }: { solved: boolean; n: number; authOn: boolean }) {
  const [mode, setMode] = useState<"pick" | "email" | "sent">("pick");
  const [email, setEmail] = useState(""), [name, setName] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [list, setList] = useState(false); // newsletter opt-in: unticked unless they tick it
  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/auth/email/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, name, next: "/raptordle", subscribe: list }) }).then((x) => x.json()).catch(() => ({ error: "Try again in a minute." }));
    setBusy(false);
    if (r.ok) { setMode("sent"); track("raptordle_signin_email", { subscribe: list }); if (list) { track("email_signup", { source: "raptordle" }); markOnList(); } } else setErr(r.error || "Try again.");
  }
  const field: React.CSSProperties = { width: "100%", minHeight: 48, padding: "0 16px", borderRadius: 14, border: "1px solid rgba(243,238,230,.22)", background: "rgba(10,9,12,.6)", color: "var(--ink)", fontSize: 16, font: "inherit" };
  return (
    <section className="glass" style={{ padding: "22px clamp(16px,3vw,28px)", display: "grid", gap: 12, borderColor: "rgba(217,184,120,.4)" }}>
      <h2 style={{ margin: 0, fontSize: 22 }}>{solved ? `You got it in ${n}. Save your streak.` : "Save your streak."}</h2>
      <p className="soft" style={{ margin: 0, fontSize: 14.5 }}>Don&apos;t lose it. Add your email and your streak follows you to any phone or laptop, with your points and a spot on the leaderboard. No password.</p>
      {mode === "pick" ? (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {authOn ? <a className="btn btn-g sm" href="/api/auth/x/login?next=/raptordle" onClick={() => track("raptordle_signin_x")}>Sign in with X</a> : null}
          <button className={authOn ? "btn btn-o sm" : "btn btn-g sm"} onClick={() => setMode("email")}>{authOn ? "Use email instead" : "Save my streak"}</button>
        </div>
      ) : mode === "email" ? (
        <form onSubmit={send} style={{ display: "grid", gap: 10, maxWidth: 420 }}>
          <label className="k muted" htmlFor="rd-name" style={{ fontSize: 11 }}>Leaderboard name</label>
          <input id="rd-name" required maxLength={20} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. VinsanityFan" style={field} />
          <label className="k muted" htmlFor="rd-email" style={{ fontSize: 11 }}>Email (never shown)</label>
          <input id="rd-email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" style={field} />
          <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", fontSize: 14 }} className="soft">
            <input type="checkbox" checked={list} onChange={(e) => setList(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1, flex: "none", accentColor: "#C8922E" }} />
            Also send me the daily email from Purple Dinos: the Raptors in two minutes, every morning at 9. Unsubscribe anytime.
          </label>
          <input name="website" tabIndex={-1} autoComplete="off" style={{ display: "none" }} aria-hidden />
          <button className="btn btn-g sm" disabled={busy} type="submit">{busy ? "Sending…" : "Send my link"}</button>
          {err ? <p role="alert" style={{ margin: 0, color: "#E39A9A", fontSize: 14 }}>{err}</p> : null}
        </form>
      ) : <p style={{ margin: 0 }}>Check your inbox for the link (and spam, just in case). It works for 30 minutes.</p>}
    </section>
  );
}

function Settings({ st, onChange }: { st: State; onChange: (tagOk: boolean) => void }) {
  const [saving, setSaving] = useState(false);
  if (st.kind !== "x") return <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>Signed in as {st.name}. <form action="/api/auth/logout" method="post" style={{ display: "inline" }}><button type="submit" style={{ background: "none", border: 0, color: "var(--gold)", cursor: "pointer", font: "inherit", padding: 0 }}>Sign out</button></form></p>;
  return (
    <section className="glass" style={{ padding: "16px clamp(16px,3vw,24px)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
      <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 14.5 }}>
        <input type="checkbox" checked={st.tagOk} disabled={saving} style={{ width: 20, height: 20, accentColor: "#C8922E" }}
          onChange={async (e) => { const v = e.target.checked; setSaving(true); await fetch("/api/raptordle/me", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tag_ok: v }) }).catch(() => {}); setSaving(false); onChange(v); track("raptordle_tag_opt", { on: v }); }} />
        Tag me on X when I make the leaderboard
      </label>
      <span className="muted" style={{ fontSize: 13 }}>Signed in as {st.name} · <form action="/api/auth/logout" method="post" style={{ display: "inline" }}><button type="submit" style={{ background: "none", border: 0, color: "var(--gold)", cursor: "pointer", font: "inherit", padding: 0 }}>sign out</button></form></span>
    </section>
  );
}
