"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { track } from "./Analytics";
import { ShareActions } from "./ShareCard";

const EXAMPLES = ["Last Raptor with 40 points and 10 rebounds?", "Raptors record against the Knicks since 1995?", "Most threes in a game by a Raptor?", "How many 30-point games has Scottie Barnes had?"];

export default function AskBox() {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; id?: number; headline?: string; detail?: string; error?: string } | null>(null);
  const ask = async (text: string) => {
    if (text.trim().length < 6) return;
    setBusy(true); setRes(null); track("ask_web");
    const r = await fetch("/api/ask/web", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: text }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "Couldn't reach the Lab." }));
    setRes(r); setBusy(false);
  };
  return (
    <div className="glass" style={{ padding: "clamp(22px,3vw,32px)", borderRadius: 28, display: "flex", flexDirection: "column", gap: 16 }}>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label htmlFor="ask-q" className="k gold">Ask the Lab</label>
        <textarea id="ask-q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={280} rows={3} placeholder="e.g. Last Raptor with 40 and 10?"
          style={{ width: "100%", resize: "vertical", borderRadius: 18, border: "1px solid rgba(243,238,230,.24)", background: "rgba(20,17,26,.9)", color: "var(--ink)", padding: "14px 16px", font: "500 17px inherit", fontFamily: "inherit" }} />
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button type="submit" disabled={busy} className="btn btn-g" style={{ cursor: "pointer", border: 0, fontFamily: "inherit" }}>{busy ? "Checking 30 years of box scores…" : "Ask"}</button>
          <span className="muted" style={{ fontSize: 13 }}>Or on X: &quot;@PurpleDinosTO lab: your question&quot;</span>
        </div>
      </form>
      {!res && !busy ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {EXAMPLES.map((e) => <button key={e} type="button" className="chip" style={{ cursor: "pointer", fontFamily: "inherit", fontSize: 13.5 }} onClick={() => { setQ(e); ask(e); }}>{e}</button>)}
        </div>
      ) : null}
      <div aria-live="polite">
        {res?.ok && res.id ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <img src={`/api/ask/card/${res.id}`} alt={res.headline} width={1200} height={675} style={{ width: "100%", height: "auto", borderRadius: 16, border: "1px solid rgba(243,238,230,.14)" }} />
            {res.detail ? <p className="soft" style={{ margin: 0 }}>{res.detail}</p> : null}
            <a className="muted" style={{ fontSize: 13 }} href={`mailto:ahmed@purpledinos.ca?subject=Ask%20the%20Lab%20%23${res.id}%20looks%20wrong`}>Spot an error? Tell us.</a>
            <ShareActions src={`/api/ask/card/${res.id}`} filename={`ask-the-lab-${res.id}.png`} text={`${res.headline} 🦖`} url="https://www.purpledinos.ca/ask" compact />
          </div>
        ) : res && !res.ok ? <p style={{ margin: 0 }} className="soft">{res.error}</p> : null}
      </div>
    </div>
  );
}
