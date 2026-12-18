"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "./Analytics";
import { ShareActions } from "./ShareCard";

// Small browser-side pieces of the home page. The page itself is a server component, so clicks
// are tracked from data attributes: any element with data-hc="where" (and optional data-what)
// sends home_click { where, what, lead }. One listener, no per-link wiring.
export function HomeTrack({ lead, kind }: { lead: string | null; kind?: string | null }) {
  useEffect(() => {
    track("home_lead_view", { lead, kind: kind ?? null });
    const on = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.("[data-hc]") as HTMLElement | null;
      if (!el) return;
      track("home_click", { where: el.dataset.hc, what: el.dataset.what ?? null, lead });
    };
    document.addEventListener("click", on, true);
    return () => document.removeEventListener("click", on, true);
  }, [lead, kind]);
  return null;
}

// A player photo that quietly goes away when the NBA has no picture for him.
export function Face({ src, className, width, height }: { src: string; className?: string; width: number; height: number }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return (
    <div className={className} aria-hidden="true">
      <img src={src} alt="" width={width} height={height} onError={() => setOk(false)} />
    </div>
  );
}
export function Chip({ src, className, width, height }: { src: string; className?: string; width: number; height: number }) {
  const [ok, setOk] = useState(true);
  return ok ? <img className={className} src={src} alt="" width={width} height={height} onError={() => setOk(false)} /> : null;
}

// "What it means", with a share button for the number.
export function NewsShare({ player, text }: { player: string; text: string }) {
  const slug = encodeURIComponent(player);
  return (
    <div data-hc="share" data-what={player} style={{ marginTop: -6, marginBottom: 18 }}>
      <ShareActions compact src={`/api/news/card/${slug}`} filename={`raptors-${player.toLowerCase().replace(/[^a-z]+/g, "-")}.png`} text={text} url="https://www.purpledinos.ca/" />
    </div>
  );
}

const TZ = "America/Toronto";
const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch { return {}; } };
type Status = { rd: string | null; ch: string | null; hl: string | null };

// The three games, each marked "Played ✓" (with the streak) once this browser has played today.
export function PlayToday({ rdNo, gamesNo }: { rdNo: number | null; gamesNo: number }) {
  const [st, setSt] = useState<Status>({ rd: null, ch: null, hl: null });
  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
    const rd: Record<string, boolean> = read("pd_rd_local");
    let rdS: string | null = null;
    if (today in rd) {
      const d = new Date(`${today}T12:00:00Z`);
      if (!rd[today]) d.setUTCDate(d.getUTCDate() - 1);
      let n = 0;
      while (rd[d.toISOString().slice(0, 10)]) { n++; d.setUTCDate(d.getUTCDate() - 1); }
      rdS = rd[today] ? (n >= 2 ? `Solved ✓ · ${n}-day streak` : "Solved ✓") : "Played ✓ · back tomorrow";
    }
    const ch: Record<string, string> = read("pd_champs");
    const hl: Record<string, string> = read("pd_hl");
    const hlStreak = hl[today] ? Number(/~(\d{1,3})/.exec(hl[today])?.[1] ?? NaN) : NaN;
    setSt({
      rd: rdS,
      ch: ch[today] ? "Played ✓ · new wheel tomorrow" : null,
      hl: hl[today] ? (Number.isFinite(hlStreak) ? `Played ✓ · ${hlStreak} in a row` : "Played ✓") : null,
    });
  }, []);
  const card = (href: string, cls: string, art: React.ReactNode, title: string, line: string, done: string | null, what: string) => (
    <Link href={href} className={`glass lift game ${cls}${done ? " done" : ""}`} data-hc="play" data-what={what}>
      {art}
      <span><b>{title}</b><span className="soft">{done ?? line}</span></span>
      {done ? null : <span className="play-go" aria-hidden="true">Play →</span>}
    </Link>
  );
  return (
    <div className="play-row">
      {card("/raptordle", "g-rd", <GameArt kind="rd" />, `Raptordle${rdNo ? ` #${rdNo}` : ""}`, "Guess the mystery Raptor in eight.", st.rd, "raptordle")}
      {card("/champs", "g-ch", <GameArt kind="ch" />, "Beat the '19 Champs", `Daily #${gamesNo}. Draft five, take on the title team.`, st.ch, "champs")}
      {card("/higher-lower", "g-hl", <GameArt kind="hl" />, "Higher or Lower", `Daily #${gamesNo}. One miss ends the run.`, st.hl, "higher-lower")}
    </div>
  );
}

// Small drawn emblems for the three games, so the row reads at a glance.
function GameArt({ kind }: { kind: "rd" | "ch" | "hl" }) {
  if (kind === "rd") {
    const cells = ["g", "p", "m", "g", "p", "g", "g", "g", "p"];
    return (
      <svg className="gart" viewBox="0 0 66 66" aria-hidden="true">
        {cells.map((c, i) => <rect key={i} x={3 + (i % 3) * 21} y={3 + Math.floor(i / 3) * 21} width="18" height="18" rx="4" fill={c === "g" ? "#D9B878" : c === "p" ? "#6B3FD4" : "rgba(243,238,230,.18)"} />)}
      </svg>
    );
  }
  if (kind === "ch") return (
    <svg className="gart" viewBox="0 0 66 66" aria-hidden="true">
      <path d="M19 10h28v10a14 14 0 0 1-28 0z" fill="#D9B878" />
      <path d="M19 14h-7a8 8 0 0 0 9 11 M47 14h7a8 8 0 0 1-9 11" fill="none" stroke="#D9B878" strokeWidth="3.5" />
      <rect x="30" y="34" width="6" height="12" fill="#B8955A" />
      <rect x="21" y="46" width="24" height="7" rx="2" fill="#6B3FD4" />
      <text x="33" y="62" textAnchor="middle" fontSize="9" fontWeight="800" fill="#F3EEE6">2019</text>
    </svg>
  );
  return (
    <svg className="gart" viewBox="0 0 66 66" aria-hidden="true">
      <rect x="4" y="8" width="26" height="50" rx="7" fill="#6B3FD4" />
      <rect x="36" y="8" width="26" height="50" rx="7" fill="rgba(243,238,230,.14)" />
      <path d="M17 22l-7 9h14z" fill="#D9B878" /><path d="M49 44l-7-9h14z" fill="#D9B878" />
      <text x="17" y="48" textAnchor="middle" fontSize="11" fontWeight="800" fill="#F3EEE6">24</text>
      <text x="49" y="28" textAnchor="middle" fontSize="11" fontWeight="800" fill="#F3EEE6">?</text>
    </svg>
  );
}
