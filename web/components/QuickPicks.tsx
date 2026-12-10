"use client";
// Lab vs You, with no sign-in: tap your three calls, they stay on this device (like Raptordle),
// and after the final the same spot shows your score next to the Lab's. Signed-in fans also
// save to the season board.
import { useEffect, useState } from "react";
import Link from "next/link";
import { track } from "./Analytics";
import type { PickItem, PickSlate } from "@/lib/picks";

const KEY = "pd_picks_v1";
type Store = Record<string, Record<string, string>>;

function read(): Store {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; }
}
function write(s: Store) {
  // Keep the last 40 games, so the season tally works and storage stays small.
  const keys = Object.keys(s).sort().slice(-40);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keys.map((k) => [k, s[k]])))); } catch { /* storage unavailable */ }
}

/** The fan's picks for one game, saved on this device. */
export function useMyPicks(date: string | null, seed?: Record<string, string>) {
  const [mine, setMine] = useState<Record<string, string>>(seed ?? {});
  useEffect(() => {
    if (!date) return;
    const local = read()[date] ?? {};
    setMine({ ...local, ...(seed ?? {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);
  const set = (id: string, call: string) => {
    if (!date) return;
    setMine((m) => {
      const next = { ...m, [id]: call };
      const s = read(); s[date] = next; write(s);
      return next;
    });
  };
  return [mine, set] as const;
}

const bigCall = (p: PickItem, call: string) => (p.line == null ? call.toUpperCase() : `${call.toUpperCase()} ${p.line}`);
const myHit = (lab: string, mine: string, labHit: boolean | null) => (labHit == null ? null : mine === lab ? labHit : !labHit);
const tipLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit" }).replace(/\./g, "");

async function saveToBoard(date: string, id: string, call: string) {
  // Works only for signed-in fans; anyone else gets a 401, which is fine: the pick is on their device.
  await fetch("/api/play/pick", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ game_date: date, pick_id: id, call }) }).catch(() => null);
}

function PickButtons({ p, mine, locked, onPick }: { p: PickItem; mine?: string; locked: boolean; onPick: (call: string) => void }) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      {p.options.map((o) => (
        <button key={o} type="button" disabled={locked} aria-pressed={mine === o} onClick={() => onPick(o)}
          className={mine === o ? "btn btn-g sm" : "btn btn-o sm"} style={{ textTransform: "capitalize", minWidth: 84, opacity: locked && mine !== o ? 0.5 : 1, cursor: locked ? "default" : "pointer" }}>{o}</button>
      ))}
      {mine ? (
        <span className="k" style={{ fontSize: 11, color: mine === p.lab ? "var(--gold)" : "#B9A4F0" }}>
          {mine === p.lab ? "With the Lab" : "Against the Lab"}
        </span>
      ) : null}
    </div>
  );
}

/** One call's pick row, for the preview page's call cards. */
export function PickRow({ slate, p }: { slate: PickSlate; p: PickItem }) {
  const [mine, set] = useMyPicks(slate.game_date);
  const [locked, setLocked] = useState(false);
  useEffect(() => setLocked(Date.parse(slate.tip) <= Date.now()), [slate.tip]);
  const res = slate.graded?.results.find((r) => r.id === p.id);
  const pick = mine[p.id];
  if (locked) {
    if (!pick) return null;
    const hit = res ? myHit(p.lab, pick, res.hit) : undefined;
    return (
      <div style={{ borderTop: "1px solid rgba(243,238,230,.1)", paddingTop: 10, fontSize: 14.5 }}>
        <span className="k muted" style={{ fontSize: 10.5 }}>Your call</span>{" "}
        <b className="mono">{bigCall(p, pick)}</b>
        {hit === undefined ? <span className="soft"> · graded after the final</span> : hit === null ? <span className="soft"> · void</span> : <span style={{ color: hit ? "var(--gold)" : "var(--muted)" }}> · {hit ? "you got it" : "missed"}</span>}
      </div>
    );
  }
  return (
    <div style={{ borderTop: "1px solid rgba(243,238,230,.1)", paddingTop: 12, display: "grid", gap: 8 }}>
      <span className="k muted" style={{ fontSize: 10.5 }}>Your call · locks at tip</span>
      <PickButtons p={{ ...p }} mine={pick} locked={false} onPick={(c) => { set(p.id, c); track("pick_made", { where: "preview", with_lab: c === p.lab }); saveToBoard(slate.game_date, p.id, c); }} />
    </div>
  );
}

function Result({ slate }: { slate: PickSlate }) {
  const [mine] = useMyPicks(slate.game_date);
  const [tally, setTally] = useState<{ you: number; lab: number; n: number; games: number } | null>(null);
  const g = slate.graded!;
  const rows = slate.picks.map((p) => {
    const r = g.results.find((x) => x.id === p.id);
    return { p, r, pick: mine[p.id], hit: r && mine[p.id] ? myHit(p.lab, mine[p.id], r.hit) : null };
  });
  const played = rows.filter((x) => x.pick);
  const counted = played.filter((x) => x.hit !== null);
  const you = counted.filter((x) => x.hit).length;
  useEffect(() => {
    // Season tally on this device: store each graded game's score once we've seen it.
    if (!counted.length) return;
    try {
      const k = "pd_picks_score_v1";
      const s = JSON.parse(localStorage.getItem(k) ?? "{}") ?? {};
      s[slate.game_date] = { you, lab: counted.filter((x) => x.r?.hit).length, n: counted.length };
      localStorage.setItem(k, JSON.stringify(s));
      const all = Object.values(s) as { you: number; lab: number; n: number }[];
      setTally({ you: all.reduce((a, b) => a + b.you, 0), lab: all.reduce((a, b) => a + b.lab, 0), n: all.reduce((a, b) => a + b.n, 0), games: all.length });
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slate.game_date, you, counted.length]);
  const where = `${slate.is_home ? "vs" : "at"} ${slate.opponent}`;
  if (!played.length) {
    return <p className="soft" style={{ margin: 0 }}>The Lab went <b className="gold">{g.hits}/{g.total}</b> on its calls {where}. Make yours for the next game and see if you can beat it.</p>;
  }
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", gap: 22, alignItems: "baseline", flexWrap: "wrap" }}>
        <span><span className="mono" style={{ fontSize: 40, color: "var(--gold)", lineHeight: 1 }}>{you}/{counted.length}</span> <span className="k muted" style={{ fontSize: 11 }}>You</span></span>
        <span><span className="mono" style={{ fontSize: 40, lineHeight: 1 }}>{g.hits}/{g.total}</span> <span className="k muted" style={{ fontSize: 11 }}>The Lab</span></span>
        <span className="soft" style={{ fontWeight: 700 }}>{you > g.hits ? "You beat the Lab." : you === g.hits ? "Dead even with the Lab." : "The Lab got you this time."}</span>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
        {rows.map(({ p, r, pick, hit }) => (
          <li key={p.id} style={{ fontSize: 14.5 }}>
            <span className="soft">{p.prompt}</span> · you: <b>{pick ? bigCall(p, pick) : "–"}</b>
            {pick ? <span style={{ color: hit ? "var(--gold)" : "var(--muted)" }}> {hit === null ? "(void)" : hit ? "✓" : "✗"}</span> : null}
            <span className="muted"> · actual {r?.actual ?? "–"}</span>
          </li>
        ))}
      </ul>
      {tally && tally.games > 1 ? <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>On this device this season: you {tally.you}/{tally.n}, the Lab {tally.lab}/{tally.n}, over {tally.games} games.</p> : null}
    </div>
  );
}

/** The Lab's own call on a pick, shown up front: what it says and why, from the game preview. */
export function LabCall({ p }: { p: PickItem }) {
  return (
    <div className="lab-call">
      <span className="k" style={{ fontSize: 10.5, color: "#B9A4F0" }}>The Lab says</span>{" "}
      <b className="mono" style={{ color: "var(--ink)" }}>{bigCall(p, p.lab)}</b>
      {p.why ? <span className="soft"> · {p.why}</span> : null}
    </div>
  );
}

/** The home page block (and /play): last game's score if graded, then the next game's calls. */
export default function QuickPicks({ next, last, gradeHref, where = "home", seed, showBoardLink = true }: {
  next: PickSlate | null; last: PickSlate | null; gradeHref?: string | null; where?: string; seed?: Record<string, string>; showBoardLink?: boolean;
}) {
  const [mine, set] = useMyPicks(next?.game_date ?? null, seed);
  const [locked, setLocked] = useState(false);
  useEffect(() => { if (next) setLocked(Date.parse(next.tip) <= Date.now()); }, [next]);
  useEffect(() => {
    // Signed in on /play: push picks made earlier on this device to the board.
    if (!next || !seed) return;
    for (const [id, call] of Object.entries(read()[next.game_date] ?? {})) if (seed[id] !== call) saveToBoard(next.game_date, id, call);
  }, [next, seed]);
  const done = next ? next.picks.every((p) => mine[p.id]) : false;
  return (
    <div style={{ display: "grid", gap: 22 }}>
      {last?.graded ? (
        <div className="glass" style={{ padding: "20px 22px", borderRadius: 22, display: "grid", gap: 12 }}>
          <span className="k gold" style={{ fontSize: 11 }}>Last game · {last.is_home ? "vs" : "at"} {last.opponent} · did you beat the Lab?</span>
          <Result slate={last} />
          {gradeHref ? <Link className="ul gold" href={gradeHref} style={{ fontWeight: 600, alignSelf: "start" }}>Now grade the players →</Link> : null}
        </div>
      ) : null}
      {next && !locked ? (
        <div className="glass" style={{ padding: "20px 22px", borderRadius: 22, display: "grid", gap: 16 }}>
          <span className="k gold" style={{ fontSize: 11 }}>{next.is_home ? "vs" : "at"} {next.opponent} · your three calls · lock at tip, {tipLabel(next.tip)} ET</span>
          {next.picks.map((p) => (
            <div key={p.id} style={{ display: "grid", gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 17 }}>{p.prompt}</span>
              <LabCall p={p} />
              <PickButtons p={p} mine={mine[p.id]} locked={false} onPick={(c) => { set(p.id, c); track("pick_made", { where, with_lab: c === p.lab }); saveToBoard(next.game_date, p.id, c); }} />
            </div>
          ))}
          <p className="soft" aria-live="polite" style={{ margin: 0, fontSize: 14.5 }}>
            {done ? "Locked in on this phone. Come back after the final and this spot shows your score next to the Lab's." : "No sign-in. Your picks stay on this device."}
            {showBoardLink ? <> {" "}<Link className="ul" href="/play">Want your name on the season board?</Link></> : null}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** Your record from picks made on this device (saved by the result view after each graded game). */
export function MyPickRecord() {
  const [t, setT] = useState<{ you: number; n: number; games: number } | null>(null);
  useEffect(() => {
    try {
      const all = Object.values(JSON.parse(localStorage.getItem("pd_picks_score_v1") ?? "{}") ?? {}) as { you: number; n: number }[];
      if (all.length) setT({ you: all.reduce((a, b) => a + b.you, 0), n: all.reduce((a, b) => a + b.n, 0), games: all.length });
    } catch { /* storage unavailable */ }
  }, []);
  if (!t) return <><span className="mono play-big gold">0–0</span><span className="muted" style={{ fontSize: 13 }}>Make your first three calls</span></>;
  return <><span className="mono play-big gold">{t.you}–{t.n - t.you}</span><span className="muted" style={{ fontSize: 13 }}>on this device, {t.games} game{t.games === 1 ? "" : "s"}</span></>;
}
