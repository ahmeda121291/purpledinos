"use client";
import { useState } from "react";
import { track } from "./Analytics";

export default function PodSubmit() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true); setMsg(null); track("pod_submit");
    const r = await fetch("/api/pods/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "Couldn't reach us. Try again." }));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setMsg(r.status === "listed" ? { ok: true, text: `${r.title} is on the shelf. Refresh the page to see it.` } : { ok: false, text: `${r.title}: ${r.reason}` });
  };
  return (
    <form onSubmit={submit} className="glass" style={{ padding: 22, borderRadius: 24, display: "flex", flexDirection: "column", gap: 12 }}>
      <label htmlFor="pod-url" className="k gold">Add your show</label>
      <p className="soft" style={{ margin: 0, fontSize: 15 }}>Paste your podcast&apos;s RSS feed. Shows with at least 3 Raptors episodes in their last 20 go up automatically, and only the Raptors episodes show here.</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input id="pod-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://feeds.example.com/your-show.xml"
          style={{ flex: "1 1 260px", minWidth: 0, borderRadius: 999, border: "1px solid rgba(243,238,230,.24)", background: "rgba(20,17,26,.9)", color: "var(--ink)", padding: "12px 18px", fontSize: 16, fontFamily: "inherit" }} />
        <button type="submit" disabled={busy} className="btn btn-g" style={{ cursor: "pointer", border: 0, fontFamily: "inherit" }}>{busy ? "Reading your feed…" : "Submit"}</button>
      </div>
      <div aria-live="polite">{msg ? <p style={{ margin: 0, fontSize: 15 }} className={msg.ok ? "gold" : "soft"}>{msg.text}</p> : null}</div>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>Where&apos;s my RSS? Apple Podcasts and Spotify for Creators both show it in your show settings.</p>
    </form>
  );
}
