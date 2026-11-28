"use client";
import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-o" style={{ cursor: "pointer", font: "600 15px inherit", fontFamily: "inherit" }}
      onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1800); } catch { /* ignore */ } }}>
      {done ? "Copied ✓" : "Copy link"}
    </button>
  );
}

export function Lookup() {
  const [h, setH] = useState("");
  return (
    <form action="/fan" method="get" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}
      onSubmit={(e) => { const v = h.trim().replace(/^@/, ""); if (!/^[A-Za-z0-9_]{1,15}$/.test(v)) { e.preventDefault(); return; } e.preventDefault(); window.location.href = `/fan/${v.toLowerCase()}`; }}>
      <label htmlFor="fan-h" className="k muted" style={{ width: "100%" }}>Already diagnosed? Find a result</label>
      <div style={{ display: "flex", alignItems: "center", minHeight: 52, borderRadius: 999, border: "1px solid rgba(243,238,230,.24)", background: "rgba(20,17,26,.9)", paddingLeft: 18, flex: "1 1 220px", maxWidth: 360 }}>
        <span className="gold mono">@</span>
        <input id="fan-h" name="h" value={h} onChange={(e) => setH(e.target.value)} placeholder="handle" autoComplete="off" spellCheck={false} maxLength={16}
          style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", color: "var(--ink)", font: "500 16px 'JetBrains Mono', monospace", padding: "0 14px 0 4px", minHeight: 50 }} />
      </div>
      <button type="submit" className="btn btn-o" style={{ cursor: "pointer", fontFamily: "inherit", fontSize: 15 }}>Look up</button>
    </form>
  );
}
