"use client";
import { useState } from "react";
import { track } from "./Analytics";

// Copies plain text (a talking point, or all of them) for show notes, scripts and posts.
export default function CopyText({ text, label = "Copy", done = "Copied ✓", event, primary = false }: { text: string; label?: string; done?: string; event?: string; primary?: boolean }) {
  const [ok, setOk] = useState(false);
  const go = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setOk(true); setTimeout(() => setOk(false), 1800);
      if (event) track(event, {});
    } catch { /* clipboard blocked: nothing to do */ }
  };
  return (
    <button type="button" onClick={go} className={primary ? "btn btn-g sm" : "btn btn-o sm"} aria-live="polite">{ok ? done : label}</button>
  );
}
