"use client";
// Our three accounts as one quiet strip: each cell shows the latest thing that account posted,
// how long ago, and a soft spotlight that follows the cursor. Falls back to a plain line per
// account when the latest posts can't be read. `mini` is the icon-only row for the menu sheet.
import { useEffect, useState } from "react";
import { SOCIALS, type SocialKey } from "@/lib/socials";
import { track } from "./Analytics";

type Latest = Partial<Record<SocialKey, { line: string; at: string }>>;

export function Glyph({ k }: { k: SocialKey }) {
  if (k === "x") return <svg viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78zm-1.08 16.18h1.7L7.4 4.73H5.58z" /></svg>;
  if (k === "ig") return <svg viewBox="0 0 24 24" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5.5" fill="none" stroke="currentColor" strokeWidth="1.9" /><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" strokeWidth="1.9" /><circle cx="17.4" cy="6.6" r="1.25" fill="currentColor" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M13.6 21v-7.6h2.6l.4-3h-3V8.5c0-.87.25-1.46 1.5-1.46h1.6V4.35A21 21 0 0 0 14.4 4.2c-2.3 0-3.86 1.4-3.86 3.97v2.23H8v3h2.54V21z" /></svg>;
}

function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d}d ago`;
}

function useLatest() {
  const [latest, setLatest] = useState<Latest>({});
  useEffect(() => {
    let stop = false;
    fetch("/api/social").then((r) => (r.ok ? r.json() : {})).then((j) => { if (!stop) setLatest(j ?? {}); }).catch(() => {});
    return () => { stop = true; };
  }, []);
  return latest;
}

export default function SocialDock({ where = "footer" }: { where?: string }) {
  const latest = useLatest();
  return (
    <section className="sdock" aria-label="Purple Dinos on X, Instagram and Facebook">
      <div className="sdock-head">
        <span className="k muted">Follow along</span>
        <span className="se sdock-tag">The Lab&apos;s calls before tip and the grades after the final, in your feed.</span>
      </div>
      <div className="sdock-row">
        {SOCIALS.map((s) => {
          const l = latest[s.key];
          const fresh = l ? Date.now() - Date.parse(l.at) < 3 * 3600000 : false;
          return (
            <a key={s.key} href={s.url} target="_blank" rel="noopener me" className="sdock-cell"
              aria-label={`${s.name}: ${s.handle}`}
              onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`); }}
              onClick={() => track("social_out", { to: s.key, where })}>
              <span className="sdock-glyph"><Glyph k={s.key} /></span>
              <span className="sdock-id">
                <span className="k muted sdock-name">{s.name}</span>
                <span className="sdock-handle">{s.handle}</span>
              </span>
              <span className="sdock-arrow" aria-hidden>↗</span>
              <span className="sdock-line mono">
                {l ? (
                  <>
                    <span className={`dot ${fresh ? "sdock-live" : ""}`} style={{ background: fresh ? "#3E9B5C" : "rgba(243,238,230,.3)" }} />
                    <span className="sdock-text">{l.line}</span>
                    <span className="muted sdock-ago">{ago(l.at)}</span>
                  </>
                ) : <span className="sdock-text muted">{s.verb}</span>}
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

// Icon-only row for the menu sheet.
export function SocialMini({ where = "sheet" }: { where?: string }) {
  return (
    <div className="smini">
      <span className="k muted" style={{ fontSize: 11 }}>Follow</span>
      {SOCIALS.map((s) => (
        <a key={s.key} href={s.url} target="_blank" rel="noopener me" className="smini-b" aria-label={`Purple Dinos on ${s.name}`} title={`${s.name} · ${s.handle}`} onClick={() => track("social_out", { to: s.key, where })}>
          <Glyph k={s.key} />
        </a>
      ))}
    </div>
  );
}
