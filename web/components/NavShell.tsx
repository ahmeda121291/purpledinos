"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// The menu: a slim top bar with a live status chip, search for any Raptor, a full-screen
// "More" sheet with live previews, and (on phones) an app-style bottom tab bar with your
// Raptordle streak. The top bar tucks away as you scroll down and comes back on scroll up.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoMark, Wordmark } from "./Logo";
import { track } from "./Analytics";

export type Active = "home" | "raptordle" | "schedule" | "lab" | "players" | "grades" | "play" | "fan" | "ask" | "feed" | "pods" | "pack" | "wire" | "email" | "none";
const X_URL = "https://x.com/PurpleDinosTO";
const DESK: [Active, string, string][] = [["home", "/", "Tonight"], ["schedule", "/schedule", "Schedule"], ["raptordle", "/raptordle", "Raptordle"], ["grades", "/grades", "Grades"], ["lab", "/stats-lab", "Stats Lab"], ["players", "/players", "Players"]];
const PAGES: { label: string; href: string; hint: string }[] = [
  { label: "Tonight", href: "/", hint: "Home" }, { label: "Raptordle", href: "/raptordle", hint: "Daily game" }, { label: "Grades", href: "/grades", hint: "Jurassic Park Grades" },
  { label: "Stats Lab", href: "/stats-lab", hint: "Team Pulse, explorer" }, { label: "Players", href: "/players", hint: "Every Raptor since 1995" }, { label: "Schedule", href: "/schedule", hint: "Season schedule" },
  { label: "Previews", href: "/preview", hint: "Game previews" }, { label: "Lab vs You", href: "/play", hint: "Picks" }, { label: "Fan Diagnosis", href: "/fan", hint: "What kind of fan are you" },
  { label: "Ask the Lab", href: "/ask", hint: "Stats questions" }, { label: "The Feed", href: "/feed", hint: "Raptors Twitter + Vibe Check" }, { label: "Pods", href: "/pods", hint: "Podcasts" },
  { label: "6ix Pack", href: "/pack", hint: "Free cards" }, { label: "Chart Studio", href: "/stats-lab?tab=chart#explorer", hint: "Make a chart" }, { label: "Get on the Wire", href: "/wire", hint: "Get featured" },
  { label: "Weekly email", href: "/email", hint: "Grades link + Monday recap" }, { label: "Archives", href: "/#archives", hint: "On this day, record book" },
];
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Raptordle streak kept in this browser by the game (pd_rd_local: { "YYYY-MM-DD": solved }).
function localStreak() {
  try {
    const m: Record<string, boolean> = JSON.parse(localStorage.getItem("pd_rd_local") || "{}");
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
    const d = new Date(`${today}T12:00:00Z`);
    const playedToday = today in m;
    if (!m[today]) d.setUTCDate(d.getUTCDate() - 1);
    let n = 0;
    while (m[d.toISOString().slice(0, 10)]) { n++; d.setUTCDate(d.getUTCDate() - 1); }
    return { n, playedToday, ever: Object.keys(m).length > 0 };
  } catch { return { n: 0, playedToday: false, ever: false }; }
}

function untilTip(iso: string) {
  const s = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

export default function NavShell({ active }: { active: Active }) {
  const [status, setStatus] = useState<any>(null);
  const [streak, setStreak] = useState({ n: 0, playedToday: false, ever: false });
  const [hidden, setHidden] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [search, setSearch] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    let stop = false;
    const pull = () => fetch("/api/nav").then((r) => r.json()).then((j) => { if (!stop) setStatus(j); }).catch(() => {});
    pull();
    setStreak(localStreak());
    const id = setInterval(() => { tick((x) => x + 1); if (document.visibilityState === "visible") pull(); }, 60000);
    return () => { stop = true; clearInterval(id); };
  }, []);

  // Tuck the top bar away on scroll down, bring it back on scroll up.
  useEffect(() => {
    let last = window.scrollY, ticking = false;
    const on = () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY, d = y - last;
        if (y < 90) setHidden(false); else if (d > 6) setHidden(true); else if (d < -6) setHidden(false);
        last = y; ticking = false;
      });
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // ⌘K / Ctrl+K / "/" opens search; Esc closes overlays.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("input,textarea,[contenteditable]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setSearch(true); track("nav_search_open", { how: "key" }); }
      if (e.key === "Escape") { setSearch(false); setSheet(false); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  useEffect(() => { document.body.style.overflow = sheet || search ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [sheet, search]);

  const chip = status?.chip;
  const chipText = chip?.kind === "tip" && chip.tipISO ? `Tip-off in ${untilTip(chip.tipISO)}` : chip?.label;
  const showChip = chip && chip.kind !== "none" && chipText;
  const rdBadge = streak.n > 0 ? `🔥${streak.n}` : null;
  const rdDot = !streak.playedToday;

  return (
    <>
      <header className={`hdr nav2 ${hidden && !sheet && !search ? "tuck" : ""}`}>
        <div className="wrap" style={{ display: "flex", alignItems: "center", gap: 14, minHeight: 64 }}>
          <Link href="/" aria-label="Purple Dinos home" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "var(--ink)", flex: "none" }}>
            <LogoMark size={38} />
            <span className="nav-word"><Wordmark size={19} /></span>
          </Link>

          <nav aria-label="Main" className="nav-desk" style={{ display: "flex", alignItems: "center", gap: 0, fontSize: 15, fontWeight: 500 }}>
            {DESK.map(([key, href, label]) => (
              <Link key={key} className={`nl ${active === key ? "on" : ""}`} aria-current={active === key ? "page" : undefined} href={href}>
                {label}{key === "raptordle" && (rdBadge || rdDot) ? <span className="rd-badge" aria-label={rdBadge ? `${streak.n}-day streak` : "Not played today"}>{rdBadge ?? ""}</span> : null}
              </Link>
            ))}
          </nav>

          <div style={{ flex: 1 }} />

          {showChip ? (
            <Link href={chip.href} className={`nav-chip ${chip.kind}`} onClick={() => track("nav_chip", { kind: chip.kind })}>
              {chip.kind === "live" ? <span className="live dot" style={{ width: 7, height: 7, background: "#E5484D" }} /> : <span className="dot" style={{ width: 7, height: 7, background: chip.kind === "tip" ? "var(--gold)" : chip.kind === "grades" ? "#B9A4F0" : "#3E9B5C" }} />}
              <span className="nav-chip-text">{chipText}</span>
              <span aria-hidden>→</span>
            </Link>
          ) : null}

          <button type="button" className="nav-icon" aria-label="Search players and pages" onClick={() => { setSearch(true); track("nav_search_open", { how: "click" }); }}>
            <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            <kbd className="nav-kbd">⌘K</kbd>
          </button>
          <button type="button" className="nav-icon nav-more" aria-label="Open menu" aria-expanded={sheet} onClick={() => { setSheet(true); track("nav_sheet_open"); }}>
            <svg viewBox="0 0 24 24" aria-hidden><circle cx="5" cy="5" r="2" /><circle cx="12" cy="5" r="2" /><circle cx="19" cy="5" r="2" /><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /><circle cx="5" cy="19" r="2" /><circle cx="12" cy="19" r="2" /><circle cx="19" cy="19" r="2" /></svg>
            <span className="nav-more-label">More</span>
          </button>
        </div>
      </header>

      {/* Phones: app-style tab bar where thumbs reach */}
      <nav aria-label="Tabs" className="tabbar">
        {([["home", "/", "Tonight", "M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"], ["raptordle", "/raptordle", "Raptordle", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"], ["grades", "/grades", "Grades", "M5 20l5-16h4l5 16M7.5 13h9"], ["lab", "/stats-lab", "Stats Lab", "M5 20V11M12 20V4M19 20v-6"]] as [Active, string, string, string][]).map(([key, href, label, d]) => (
          <Link key={key} href={href} className={`tbi ${active === key ? "on" : ""}`} aria-current={active === key ? "page" : undefined} onClick={() => track("tabbar", { to: key })}>
            <span style={{ position: "relative", display: "inline-flex" }}>
              <svg viewBox="0 0 24 24" aria-hidden><path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {key === "raptordle" && rdBadge ? <span className="tab-badge">{rdBadge}</span> : key === "raptordle" && rdDot ? <span className="tab-dot" aria-label="Not played today" /> : null}
            </span>
            <span>{label}</span>
          </Link>
        ))}
        <button type="button" className={`tbi ${sheet ? "on" : ""}`} onClick={() => { setSheet(true); track("nav_sheet_open", { from: "tabbar" }); }}>
          <span style={{ display: "inline-flex" }}><svg viewBox="0 0 24 24" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></span>
          <span>More</span>
        </button>
      </nav>

      {sheet ? <Sheet status={status} streak={streak} active={active} onClose={() => setSheet(false)} onSearch={() => { setSheet(false); setSearch(true); }} /> : null}
      {search ? <Search onClose={() => setSearch(false)} /> : null}
    </>
  );
}

function Sheet({ status, streak, active, onClose, onSearch }: { status: any; streak: { n: number; playedToday: boolean }; active: Active; onClose: () => void; onSearch: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>("a,button")?.focus(); }, []);
  const v = status?.vibe, rd = status?.raptordle, nx = status?.next, last = status?.last;
  const nextLine = nx ? `${nx.home ? "vs" : "at"} ${nx.opp} · ${new Date(nx.tipISO).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", hour: "numeric", minute: "2-digit" })}` : null;
  // The daily habits first, the numbers next, everything else in one group.
  const groups: { title: string; items: { href: string; label: string; sub: string; big?: string; tone?: string; key?: Active }[] }[] = [
    { title: "Every day", items: [
      { href: "/raptordle", key: "raptordle", label: "Raptordle", sub: rd ? (rd.pct != null ? `#${rd.no} · ${rd.pct}% solved today` : `#${rd.no} is live`) : "The daily game", big: streak.n ? `🔥${streak.n}` : rd ? `#${rd.no}` : undefined, tone: "#3E9B5C" },
      { href: last ? (last.href ?? `/grades/${last.id}`) : "/grades", key: "grades", label: "Grades", sub: last ? `${last.line} · grade them` : "Jurassic Park Grades", tone: "#B9A4F0" },
      { href: "/fan", key: "fan", label: "Fan Diagnosis", sub: "What kind of fan are you?" },
    ] },
    { title: "Numbers", items: [
      { href: "/stats-lab", key: "lab", label: "Stats Lab", sub: "Team Pulse, explorer, Chart Studio" },
      { href: "/schedule", key: "schedule", label: "Schedule", sub: nextLine ?? "The season" , tone: "var(--gold)" },
      { href: "/players", key: "players", label: "Players", sub: "Every Raptor since 1995" },
      { href: "/preview", label: "Previews", sub: "The one number and the Lab's calls" },
      { href: "/#archives", label: "Archives", sub: "On this day, record book" },
    ] },
    { title: "More from the Lab", items: [
      { href: "/feed", key: "feed", label: "The Feed", sub: v ? `Vibe ${v.score}/100 · ${v.label} ${v.emoji ?? ""}` : "Raptors Twitter, live", big: v ? String(v.score) : undefined, tone: "var(--gold)" },
      { href: "/play", key: "play", label: "Lab vs You", sub: "Beat the Lab's three calls" },
      { href: "/ask", key: "ask", label: "Ask the Lab", sub: "Any Raptors stat question" },
      { href: "/pack", key: "pack", label: "6ix Pack", sub: "Six free cards, fresh daily" },
      { href: "/pods", key: "pods", label: "Pods", sub: "Raptors podcasts" },
      { href: "/wire", key: "wire", label: "Get on the Wire", sub: "Get featured" },
      { href: "/email", key: "email", label: "Email", sub: "Grades link + Monday recap" },
    ] },
  ];
  return (
    <div role="dialog" aria-modal="true" aria-label="Menu" className="sheet" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className="sheet-in wrap">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 18 }}>
          <span className="k gold">Purple Dinos</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="nav-icon" onClick={onSearch} aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>
            <button type="button" className="nav-icon" onClick={onClose} aria-label="Close menu"><svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
          </div>
        </div>
        {groups.map((g, gi) => (
          <section key={g.title} style={{ marginBottom: 22 }}>
            <h2 className="k muted" style={{ fontSize: 11, margin: "0 0 10px" }}>{g.title}</h2>
            <div className="sheet-grid">
              {g.items.map((it, k) => (
                <Link key={it.href} href={it.href} onClick={() => { track("nav_sheet_go", { to: it.href }); onClose(); }} className={`sheet-tile ${it.key && it.key === active ? "on" : ""}`} style={{ animationDelay: `${gi * 60 + k * 35}ms` }}>
                  <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                    <span style={{ fontWeight: 800, fontSize: 18, letterSpacing: "-.02em" }}>{it.label}</span>
                    {it.big ? <span className="mono" style={{ fontSize: 20, color: it.tone ?? "var(--gold)" }}>{it.big}</span> : null}
                  </span>
                  <span className="soft" style={{ fontSize: 13.5, lineHeight: 1.35 }}>{it.sub}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
        <a className="btn btn-o sm" href={X_URL} style={{ marginTop: 4 }}>Follow @PurpleDinosTO on X</a>
      </div>
    </div>
  );
}

function Search({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [names, setNames] = useState<[number, string][]>([]);
  const [hi, setHi] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => { input.current?.focus(); fetch("/api/raptordle/players").then((r) => r.json()).then(setNames).catch(() => {}); }, []);
  const results = useMemo(() => {
    const t = fold(q.trim());
    const pages = PAGES.filter((p) => !t || fold(p.label).includes(t) || fold(p.hint).includes(t)).map((p) => ({ label: p.label, href: p.href, hint: p.hint, kind: "page" }));
    if (!t) return pages.slice(0, 8);
    const players = names.filter(([, n]) => fold(n).startsWith(t) || fold(n).split(/[\s-]+/).some((w) => w.startsWith(t))).slice(0, 8)
      .map(([, n]) => ({ label: n, href: `/players/${slug(n)}`, hint: "Player", kind: "player" }));
    return [...players, ...pages].slice(0, 10);
  }, [q, names]);
  const go = useCallback((href: string, kind: string) => { track("nav_search_go", { kind }); onClose(); router.push(href); }, [onClose, router]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Search" className="sheet search" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="search-box">
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 8px 6px 16px", borderBottom: "1px solid rgba(243,238,230,.1)" }}>
          <svg viewBox="0 0 24 24" aria-hidden style={{ width: 20, height: 20, color: "var(--muted)" }}><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }} placeholder="Search any Raptor since 1995, or a page" aria-label="Search" autoComplete="off" role="combobox" aria-expanded={results.length > 0} aria-controls="srch-list"
            onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, results.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); } if (e.key === "Enter" && results[hi]) { e.preventDefault(); go(results[hi].href, results[hi].kind); } }}
            style={{ flex: 1, minHeight: 54, border: 0, outline: "none", background: "transparent", color: "var(--ink)", fontSize: 17, font: "inherit" }} />
          <button type="button" className="nav-icon" onClick={onClose} aria-label="Close search"><svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
        </div>
        <ul id="srch-list" role="listbox" style={{ listStyle: "none", margin: 0, padding: 8, maxHeight: "60vh", overflowY: "auto" }}>
          {results.map((r, k) => (
            <li key={r.href + r.label} role="option" aria-selected={k === hi}>
              <button type="button" onClick={() => go(r.href, r.kind)} onMouseEnter={() => setHi(k)} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 48, padding: "0 14px", borderRadius: 12, border: 0, cursor: "pointer", font: "inherit", color: "var(--ink)", background: k === hi ? "rgba(107,63,212,.3)" : "transparent", textAlign: "left" }}>
                <span style={{ fontWeight: 700 }}>{r.label}</span>
                <span className="k muted" style={{ fontSize: 10.5 }}>{r.hint}</span>
              </button>
            </li>
          ))}
          {q && !results.length ? <li className="soft" style={{ padding: 14 }}>No Raptor or page by that name.</li> : null}
        </ul>
      </div>
    </div>
  );
}
