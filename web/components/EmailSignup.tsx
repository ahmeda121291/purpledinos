"use client";
import { useState } from "react";
import { track } from "./Analytics";

export default function EmailSignup({ source = "site", compact = false }: { source?: string; compact?: boolean }) {
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "already" | "error">("idle");
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    const r = await fetch("/api/email/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, source, website: hp }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "Couldn't reach us. Try again." }));
    if (!r.ok) { setErr(r.error); setState("error"); return; }
    track("email_signup", { source });
    setState(r.already ? "already" : "sent");
  };
  if (state === "sent") return <p className="soft" style={{ margin: 0 }}>Check your inbox for a confirm link 🦖</p>;
  if (state === "already") return <p className="soft" style={{ margin: 0 }}>You&apos;re already on the list. See you Monday.</p>;
  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: compact ? 420 : 520 }}>
      {!compact ? <label htmlFor={`em-${source}`} className="k gold">The Week in Purple · every Monday</label> : <label htmlFor={`em-${source}`} className="k muted">The Week in Purple, every Monday</label>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input id={`em-${source}`} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com"
          style={{ flex: "1 1 220px", minWidth: 0, borderRadius: 999, border: "1px solid rgba(243,238,230,.24)", background: "rgba(20,17,26,.9)", color: "var(--ink)", padding: "11px 18px", fontSize: 16, fontFamily: "inherit" }} />
        <input tabIndex={-1} aria-hidden="true" autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} name="website" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
        <button type="submit" disabled={state === "busy"} className="btn btn-g" style={{ cursor: "pointer", border: 0, fontFamily: "inherit", minHeight: 44 }}>{state === "busy" ? "…" : "Sign up"}</button>
      </div>
      {state === "error" ? <p className="soft" style={{ margin: 0, fontSize: 14 }} aria-live="polite">{err}</p> : null}
    </form>
  );
}
