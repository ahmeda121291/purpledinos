"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { useState } from "react";
import { XLogo } from "./PostCard";

export type Clip = {
  id: string; text: string; created_at: string; metrics: any; video: { poster: string | null; mp4: string | null; w: number | null; h: number | null; ms: number | null; views: number | null };
  players: string[]; game_id: string | null; score: number; handle: string; name: string; avatar_url: string | null;
  game_date?: string | null; opponent_abbr?: string | null;
};

const dur = (ms: number | null) => (ms ? `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}` : "");
const short = (v: any) => { const x = Number(v ?? 0); return x >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : x >= 1e3 ? `${Math.round(x / 1e3)}K` : String(x); };
const last = (n: string) => n.split(" ").slice(1).join(" ") || n;

export function ClipCard({ c, width = 380, rank, grow = false }: { c: Clip; width?: number | string; rank?: number; grow?: boolean }) {
  const [play, setPlay] = useState(false);
  // Every card shares one widescreen frame so rails stay even; vertical clips get a
  // blurred backdrop of their own poster behind them.
  const tall = (c.video.h ?? 9) > (c.video.w ?? 16) * 0.9;
  const w = width;
  const href = `https://x.com/${c.handle}/status/${c.id}`;
  const views = c.video.views ?? c.metrics?.impression_count;
  const who = c.players?.length ? c.players.slice(0, 2).map(last).join(" & ") : "Raptors";
  return (
    <article className="clip" style={{ flex: grow ? `1 0 ${w}px` : "none", maxWidth: "100%", width: w, scrollSnapAlign: "start", display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", maxHeight: 460, borderRadius: 22, overflow: "hidden", background: "#120F18", border: "1px solid rgba(243,238,230,.1)" }}>
        {play && c.video.mp4 ? (
          <video src={c.video.mp4} poster={c.video.poster ?? undefined} controls autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000", display: "block" }} />
        ) : (
          <button onClick={() => (c.video.mp4 ? setPlay(true) : window.open(href, "_blank", "noopener"))} aria-label={`Play: ${who} highlight`} className="clip-btn" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", padding: 0, border: 0, cursor: "pointer", background: "transparent" }}>
            {c.video.poster && tall ? <img src={c.video.poster} alt="" aria-hidden="true" loading="lazy" referrerPolicy="no-referrer" style={{ position: "absolute", inset: -20, width: "calc(100% + 40px)", height: "calc(100% + 40px)", objectFit: "cover", filter: "blur(18px) brightness(.55)" }} /> : null}
            {c.video.poster ? <img src={c.video.poster} alt="" loading="lazy" referrerPolicy="no-referrer" className="clip-img" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: tall ? "contain" : "cover" }} /> : null}
            <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(10,9,12,.55) 0%, rgba(10,9,12,0) 30%, rgba(10,9,12,0) 52%, rgba(10,9,12,.92) 100%)" }} />
            <span style={{ position: "absolute", left: 14, top: 14, display: "flex", gap: 8, alignItems: "center" }}>
              {rank ? <span className="mono" style={{ width: 30, height: 30, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--gold)", color: "#0B0A0F", fontWeight: 700, fontSize: 14 }}>{rank}</span> : null}
              <span className="k" style={{ padding: "6px 11px", borderRadius: 999, background: "rgba(10,9,12,.62)", border: "1px solid rgba(217,184,120,.45)", color: "var(--gold)", fontSize: 10.5, backdropFilter: "blur(6px)" }}>{who}</span>
            </span>
            {c.video.ms ? <span className="mono" style={{ position: "absolute", right: 14, top: 16, fontSize: 12, color: "var(--ink)", background: "rgba(10,9,12,.6)", padding: "3px 8px", borderRadius: 8 }}>{dur(c.video.ms)}</span> : null}
            <span className="clip-play" aria-hidden="true" style={{ position: "absolute", left: "50%", top: "46%", transform: "translate(-50%,-50%)", width: 68, height: 68, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(10,9,12,.55)", border: "1.5px solid rgba(217,184,120,.85)", backdropFilter: "blur(8px)" }}>
              <svg viewBox="0 0 24 24" width="26" height="26" fill="#D9B878"><path d="M8 5.5v13l11-6.5-11-6.5Z" /></svg>
            </span>
            <span style={{ position: "absolute", left: 16, right: 16, bottom: 14, textAlign: "left", color: "var(--ink)", fontFamily: "inherit", fontWeight: 650, fontSize: 16, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" as any, overflow: "hidden", textShadow: "0 1px 12px rgba(0,0,0,.6)" }}>{c.text}</span>
          </button>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        {c.avatar_url ? <img src={c.avatar_url} alt="" width={26} height={26} loading="lazy" referrerPolicy="no-referrer" style={{ width: 26, height: 26, borderRadius: "50%", flex: "none" }} /> : null}
        <span className="mono muted" style={{ fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>@{c.handle}{views ? ` · ${short(views)} views` : ""}</span>
        <a href={href} target="_blank" rel="noopener" className="pc-x" style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, color: "var(--soft)", textDecoration: "none", fontSize: 12 }} aria-label="View this clip on X"><XLogo size={13} /> View</a>
      </div>
    </article>
  );
}

export function ClipRail({ clips, ranked = false, width = 380 }: { clips: Clip[]; ranked?: boolean; width?: number }) {
  if (!clips.length) return null;
  return (
    <div className="rail" role="list" style={{ display: "flex", gap: 18, overflowX: "auto", scrollSnapType: "x mandatory", padding: "4px 2px 18px", alignItems: "flex-start" }}>
      {clips.map((c, i) => <div role="listitem" key={c.id} style={{ display: "contents" }}><ClipCard c={c} rank={ranked ? i + 1 : undefined} width={width} grow /></div>)}
    </div>
  );
}
