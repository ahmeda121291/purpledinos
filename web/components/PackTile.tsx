"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { track } from "./Analytics";

type Fmt = "post" | "story" | "wide";
const FMT: { id: Fmt; label: string; sub: string }[] = [
  { id: "post", label: "Post", sub: "4:5" }, { id: "story", label: "Story", sub: "9:16" }, { id: "wide", label: "Wide", sub: "16:9" },
];

export default function PackTile({ slot, label, title, blurb, caption, version }: { slot: string; label: string; title: string; blurb: string; caption: string; version: string }) {
  const [f, setF] = useState<Fmt>("post");
  const [msg, setMsg] = useState("");
  const path = (x: Fmt) => `/pack/${slot}${x === "post" ? "" : `-${x}`}.png`;
  const src = `${path(f)}?v=${version}`;
  const filename = `6ix-pack-${slot}-${f}-${version}.png`;
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 1800); };
  const fetchFile = async () => new File([await (await fetch(src)).blob()], filename, { type: "image/png" });
  const save = async () => {
    track("pack_download", { slot, format: f });
    try {
      const file = await fetchFile();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); flash("Saved ✓");
    } catch { window.open(`${src}&dl=1`, "_blank"); }
  };
  const share = async () => {
    track("pack_share", { slot, format: f });
    try {
      const file = await fetchFile();
      const nav: any = navigator;
      if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], text: `${caption}\n\nvia @PurpleDinosTO` }); return; }
      await save();
    } catch (e: any) { if (e?.name !== "AbortError") save(); }
  };
  const copy = async () => {
    track("pack_copy_link", { slot, format: f });
    try { await navigator.clipboard.writeText(`https://purpledinos.ca${path(f)}`); flash("Link copied ✓"); } catch { /* ignore */ }
  };
  const btn = (primary: boolean): React.CSSProperties => ({ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, padding: "0 18px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 15, fontWeight: 700, background: primary ? "var(--gold)" : "transparent", color: primary ? "#0B0A0F" : "var(--ink)", border: primary ? 0 : "1px solid rgba(243,238,230,.25)" });
  return (
    <article className="glass" style={{ padding: 18, borderRadius: 26, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ position: "relative", borderRadius: 18, overflow: "hidden", background: "#0A090C", border: "1px solid rgba(243,238,230,.12)", aspectRatio: f === "post" ? "4 / 5" : f === "story" ? "9 / 16" : "16 / 9", maxHeight: 560, display: "flex", justifyContent: "center" }}>
        <img src={src} alt={`${label}: ${title}`} loading="lazy" style={{ height: "100%", width: "auto", maxWidth: "100%", objectFit: "contain" }} />
      </div>
      <div>
        <div className="k gold" style={{ fontSize: 11, marginBottom: 6 }}>{label}</div>
        <h3 style={{ margin: 0, fontWeight: 800, fontSize: 20, letterSpacing: "-.02em" }}>{title}</h3>
        <p className="soft" style={{ margin: "6px 0 0", fontSize: 14.5, lineHeight: 1.45 }}>{blurb}</p>
      </div>
      <div role="radiogroup" aria-label="Size" style={{ display: "flex", gap: 6, padding: 4, borderRadius: 999, border: "1px solid rgba(243,238,230,.14)", alignSelf: "flex-start" }}>
        {FMT.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={f === x.id} onClick={() => setF(x.id)} style={{ minHeight: 36, padding: "0 14px", borderRadius: 999, border: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13.5, fontWeight: 700, background: f === x.id ? "rgba(217,184,120,.18)" : "transparent", color: f === x.id ? "var(--gold)" : "var(--soft)" }}>
            {x.label} <span className="mono" style={{ fontSize: 11, opacity: 0.75 }}>{x.sub}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={share} style={btn(true)}>Share</button>
        <button type="button" onClick={save} style={btn(false)}>Download</button>
        <button type="button" onClick={copy} style={btn(false)}>Copy link</button>
      </div>
      <span aria-live="polite" className="mono muted" style={{ fontSize: 12, minHeight: 14 }}>{msg}</span>
    </article>
  );
}
