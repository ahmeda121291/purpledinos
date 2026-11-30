"use client";
import { tagShare } from "@/lib/slug";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

// One shareable card: on phones, "Share" opens the system sheet with the image attached
// (tap X, post). Elsewhere: save the PNG, or open X with the text and link ready.
export function ShareActions({ src, filename, text, url, compact = false }: { src: string; filename: string; text: string; url: string; compact?: boolean }) {
  const campaign = filename.replace(/\.png$/, "");
  const [state, setState] = useState<"" | "busy" | "saved" | "copied">("");
  const share = async () => {
    setState("busy");
    try {
      const blob = await (await fetch(src)).blob();
      const file = new File([blob], filename, { type: "image/png" });
      const nav: any = navigator;
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], text: `${text}\n\n${tagShare(url, "native", campaign)} via @PurpleDinosTO` });
        setState("");
        return;
      }
      save(blob);
    } catch (e: any) {
      if (e?.name !== "AbortError") window.open(`${src}${src.includes("?") ? "&" : "?"}dl=1`, "_blank");
      setState("");
    }
  };
  const save = (blob?: Blob) => {
    const go = (b: Blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setState("saved"); setTimeout(() => setState(""), 1800);
    };
    if (blob) go(blob); else fetch(src).then((r) => r.blob()).then(go).catch(() => window.open(`${src}${src.includes("?") ? "&" : "?"}dl=1`, "_blank"));
  };
  const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(`${text} via @PurpleDinosTO`)}&url=${encodeURIComponent(tagShare(url, "x", campaign))}`;
  const btn = (primary: boolean): React.CSSProperties => ({
    display: "inline-flex", alignItems: "center", gap: 8, minHeight: compact ? 40 : 46, padding: compact ? "0 16px" : "0 20px", borderRadius: 999, cursor: "pointer",
    font: `700 ${compact ? 14 : 15}px inherit`, fontFamily: "inherit", textDecoration: "none",
    background: primary ? "var(--gold)" : "transparent", color: primary ? "#0B0A0F" : "var(--ink)", border: primary ? "0" : "1px solid rgba(243,238,230,.25)",
  });
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button type="button" onClick={share} style={btn(true)} aria-label="Share this card">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>
        {state === "busy" ? "Opening…" : "Share"}
      </button>
      <button type="button" onClick={() => save()} style={btn(false)}>{state === "saved" ? "Saved ✓" : "Save image"}</button>
      {!compact ? <a href={intent} target="_blank" rel="noopener" style={btn(false)}>Post on X</a> : null}
    </div>
  );
}

// The share kit: every card for this game, side by side, each one a tap away from X.
export function ShareKit({ cards }: { cards: { kind: string; name: string; src: string; filename: string; text: string; url: string }[] }) {
  return (
    <div style={{ display: "flex", gap: 18, overflowX: "auto", scrollSnapType: "x mandatory", paddingBottom: 10, margin: "0 -4px", scrollbarWidth: "thin", scrollbarColor: "rgba(243,238,230,.22) transparent" }}>
      {cards.map((c) => (
        <figure key={c.kind} style={{ margin: 0, flex: "0 0 auto", width: "min(78vw, 300px)", scrollSnapAlign: "start", display: "flex", flexDirection: "column", gap: 12, padding: 4 }}>
          <img src={c.src} alt={`${c.name}: shareable preview card`} width={1080} height={1350} loading="lazy" style={{ width: "100%", height: "auto", borderRadius: 18, border: "1px solid rgba(243,238,230,.14)", background: "#0A090C" }} />
          <figcaption style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span className="k gold" style={{ fontSize: 11 }}>{c.name}</span>
            <ShareActions src={c.src} filename={c.filename} text={c.text} url={c.url} compact />
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
