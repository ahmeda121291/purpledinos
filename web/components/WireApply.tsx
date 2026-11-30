"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { track } from "./Analytics";
import { tagShare } from "@/lib/slug";

type S = { phase: "idle" | "sending" | "waiting" | "done" | "error"; msg?: string; app?: any; member?: any; handle?: string };

export default function WireApply() {
  const [h, setH] = useState("");
  const [s, setS] = useState<S>({ phase: "idle" });
  const timer = useRef<any>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const poll = async (handle: string, tries = 0) => {
    const r = await fetch(`/api/wire/status?h=${handle}`).then((x) => x.json()).catch(() => null);
    const st = r?.app?.status;
    if (r?.member || (st && !["queued", "reviewing"].includes(st))) { setS({ phase: "done", app: r.app, member: r.member, handle }); return; }
    if (tries > 60) { setS({ phase: "waiting", handle, msg: "Still in the queue. Check back in a few minutes; the result will be here." }); return; }
    timer.current = setTimeout(() => poll(handle, tries + 1), 5000);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setS({ phase: "sending" });
    track("wire_apply");
    const r = await fetch("/api/wire/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle: h }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "Couldn't reach the Lab. Try again." }));
    if (!r.ok) { setS({ phase: "error", msg: r.error }); return; }
    if (r.status === "already") { setS({ phase: "done", member: { lane: r.lane }, handle: r.handle }); return; }
    setS({ phase: "waiting", handle: r.handle, msg: r.again ? "You applied recently, so here's that result." : undefined });
    poll(r.handle);
  };

  const shown = s.app?.display_handle ?? s.handle;
  const onWire = s.member || ["community", "featured"].includes(s.app?.status);
  const share = `https://x.com/intent/tweet?text=${encodeURIComponent(`I'm on the @PurpleDinosTO Wire 🦖`)}&url=${encodeURIComponent(tagShare("https://www.purpledinos.ca/wire", "x", "wire"))}`;
  return (
    <div className="glass" style={{ padding: "clamp(22px,3vw,32px)", borderRadius: 28 }}>
      {s.phase === "done" ? (
        onWire ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="k gold">You&apos;re in 🦖</div>
            <h3 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: "-.02em" }}>@{shown} is on the Wire</h3>
            <p className="soft" style={{ margin: 0 }}>Your Raptors posts now show on the Feed. {s.app?.pending_feature ? "You're also up for Featured, which means @PurpleDinosTO can repost you. The team will take a look." : ""}</p>
            <img src={`/api/wire/card/${s.handle}`} alt={`@${shown} is on the Purple Dinos Wire`} width={1200} height={675} style={{ width: "100%", height: "auto", borderRadius: 16, border: "1px solid rgba(243,238,230,.14)" }} />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <a className="btn btn-g" href={share} target="_blank" rel="noopener">Share it on X</a>
              <a className="btn btn-o" href="/feed">See the Feed</a>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="k muted">Not yet</div>
            <h3 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>@{shown} isn&apos;t on the Wire yet</h3>
            <p className="soft" style={{ margin: 0 }}>{s.app?.reason ?? "The Lab couldn't finish the review. Try again later."}</p>
            <button type="button" className="btn btn-o" style={{ alignSelf: "flex-start", cursor: "pointer", fontFamily: "inherit" }} onClick={() => { setS({ phase: "idle" }); setH(""); }}>Try another handle</button>
          </div>
        )
      ) : s.phase === "waiting" || s.phase === "sending" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }} aria-live="polite">
          <div className="k gold">In the Lab</div>
          <h3 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{s.phase === "sending" ? "Sending…" : `Reading @${s.handle}'s Raptors posts…`}</h3>
          <p className="soft" style={{ margin: 0 }}>{s.msg ?? "This usually takes a minute or two. Leave this open and the result will appear here."}</p>
        </div>
      ) : (
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <label htmlFor="wire-h" className="k gold">Apply with your X handle</label>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", minHeight: 52, borderRadius: 999, border: "1px solid rgba(243,238,230,.24)", background: "rgba(20,17,26,.9)", paddingLeft: 18, flex: "1 1 240px" }}>
              <span className="gold mono">@</span>
              <input id="wire-h" value={h} onChange={(e) => setH(e.target.value)} placeholder="yourhandle" autoComplete="off" spellCheck={false} maxLength={40}
                style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", color: "var(--ink)", font: "500 16px 'JetBrains Mono', monospace", padding: "0 14px 0 4px", minHeight: 50 }} />
            </div>
            <button type="submit" className="btn btn-g" style={{ cursor: "pointer", border: 0, fontFamily: "inherit" }}>Apply</button>
          </div>
          {s.phase === "error" ? <p role="alert" style={{ margin: 0, color: "#E5484D" }}>{s.msg}</p> : null}
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>Or post &quot;@PurpleDinosTO add me to the wire&quot; on X.</p>
        </form>
      )}
    </div>
  );
}
