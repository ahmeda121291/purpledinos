"use client";
import { useState } from "react";

export default function WireDecide({ id }: { id: number }) {
  const [state, setState] = useState<"" | "busy" | "approved" | "skipped" | "error">("");
  const go = async (approve: boolean) => {
    setState("busy");
    const r = await fetch("/api/admin/wire", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, approve }) });
    setState(r.ok ? (approve ? "approved" : "skipped") : "error");
  };
  if (state === "approved") return <span className="k gold">Featured ✓</span>;
  if (state === "skipped") return <span className="k muted">Skipped</span>;
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <button type="button" disabled={state === "busy"} onClick={() => go(true)} className="btn btn-g" style={{ cursor: "pointer", border: 0, fontFamily: "inherit" }}>Feature</button>
      <button type="button" disabled={state === "busy"} onClick={() => go(false)} className="btn btn-o" style={{ cursor: "pointer", fontFamily: "inherit" }}>Skip</button>
      {state === "error" ? <span className="muted" style={{ fontSize: 13 }}>Didn&apos;t save. Try again.</span> : null}
    </div>
  );
}
