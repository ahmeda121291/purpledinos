"use client";
import { useState } from "react";
import { track } from "./Analytics";
import EmailSignup from "./EmailSignup";

type Pick = { id: string; prompt: string; options: string[]; mine: string | null; lab: string | null };

export default function PlayPicks({ date, picks, signedIn, authOn }: { date: string; picks: Pick[]; signedIn: boolean; authOn: boolean }) {
  const [state, setState] = useState(picks);
  const [err, setErr] = useState<string | null>(null);
  const choose = async (id: string, call: string) => {
    if (!signedIn) { window.location.href = "/api/auth/x/login?next=/play"; return; }
    setErr(null);
    const r = await fetch("/api/play/pick", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ game_date: date, pick_id: id, call }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "Couldn't save. Try again." }));
    if (!r.ok) return setErr(r.error);
    track("play_pick");
    setState((s) => s.map((p) => (p.id === id ? { ...p, mine: call, lab: r.lab } : p)));
  };
  const done = state.every((p) => p.mine);
  const agree = state.filter((p) => p.mine && p.mine === p.lab).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {state.map((p) => (
        <div key={p.id} className="glass" style={{ padding: "18px 20px", borderRadius: 22, display: "flex", flexDirection: "column", gap: 12 }}>
          <span style={{ fontSize: 19, fontWeight: 700 }}>{p.prompt}</span>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            {p.options.map((o) => (
              <button key={o} type="button" onClick={() => choose(p.id, o)} aria-pressed={p.mine === o}
                className={p.mine === o ? "btn btn-g" : "btn btn-o"} style={{ cursor: "pointer", fontFamily: "inherit", textTransform: "capitalize", minWidth: 96 }}>{o}</button>
            ))}
            {p.mine && p.lab ? <span className="k" style={{ fontSize: 12, color: p.mine === p.lab ? "var(--gold)" : "var(--lilac)" }}>{p.mine === p.lab ? `With the Lab (${p.lab})` : `Fading the Lab (it says ${p.lab})`}</span> : null}
          </div>
        </div>
      ))}
      <div aria-live="polite">
        {err ? <p className="soft" style={{ margin: 0 }}>{err}</p> : null}
        {!signedIn ? <p className="soft" style={{ margin: 0 }}>{authOn ? "Tap a pick to sign in with X. We only read your handle and avatar for the leaderboard." : "Sign in with X is switching on shortly. Picks open as soon as it does."}</p> : null}
        {done && signedIn ? <p className="soft" style={{ margin: 0 }}>Locked in. You&apos;re with the Lab on {agree} of 3. Picks can change until tip-off.</p> : null}
        {done && signedIn ? <div style={{ marginTop: 14 }}><EmailSignup source="play" compact pitch="Your results and the next game's picks, by email" /></div> : null}
      </div>
    </div>
  );
}
