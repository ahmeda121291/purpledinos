"use client";
// Subscribe once, and every Raptors game (with tip time and a link back here) lands in your calendar.
import { useState } from "react";
import { track } from "./Analytics";

const FEED = "www.purpledinos.ca/raptors.ics";

export default function CalendarSubscribe({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(`https://${FEED}`); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* clipboard blocked */ }
    track("calendar_subscribe", { how: "copy" });
  };
  return (
    <div className="glass" style={{ padding: compact ? "14px 18px" : "18px 22px", borderRadius: 20, display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
      <span style={{ flex: "1 1 260px", minWidth: 0 }}>
        <span className="k gold" style={{ display: "block", fontSize: 10.5 }}>Every game in your calendar</span>
        <span className="soft" style={{ fontSize: 14.5 }}>Tip times update on their own. Each game links to the preview before tip and the grades after.</span>
      </span>
      <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <a className="btn btn-g sm" href={`webcal://${FEED}`} onClick={() => track("calendar_subscribe", { how: "webcal" })}>iPhone / Mac / Outlook</a>
        <a className="btn btn-o sm" href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(`webcal://${FEED}`)}`} target="_blank" rel="noopener" onClick={() => track("calendar_subscribe", { how: "google" })}>Google Calendar</a>
        <button type="button" className="btn btn-o sm" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
      </span>
    </div>
  );
}
