"use client";
import { useEffect, useRef, useState } from "react";
import { track } from "./Analytics";

// The one signup form for the daily email (9 AM Toronto). Every box on the site uses it, so the promise
// and the consent line under the button always match. Copy: lead with what they get next, not with us.
const KEY = "pd_daily"; // "in" once we know this browser's owner is on the list: stop asking
export const onList = () => { try { return localStorage.getItem(KEY) === "in"; } catch { return false; } };
export const markOnList = () => { try { localStorage.setItem(KEY, "in"); } catch { /* private mode */ } };

/** Dropped on the page people land on after confirming, so the site stops asking them. */
export function MarkOnList() { useEffect(markOnList, []); return null; }

export default function EmailSignup({ source = "site", pitch }: { source?: string; pitch?: string }) {
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "already" | "error">("idle");
  const [err, setErr] = useState("");
  const box = useRef<HTMLFormElement>(null);

  // Seen once per page view, so each spot can be judged on signups per person who saw it.
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { track("email_ask_seen", { source }); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(box.current);
    return () => io.disconnect();
  }, [source]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    const r = await fetch("/api/email/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, source, website: hp }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "Couldn't reach us. Try again." }));
    if (!r.ok) { setErr(r.error); setState("error"); return; }
    track("email_signup", { source });
    if (r.already) markOnList();
    setState(r.already ? "already" : "sent");
  };
  if (state === "sent") return <p style={{ margin: 0 }} role="status"><b>One more tap:</b> open the email we just sent you and confirm. Check spam if you don&apos;t see it.</p>;
  if (state === "already") return <p style={{ margin: 0 }} role="status">You&apos;re already on the list. See you at 9 AM.</p>;
  return (
    <form ref={box} onSubmit={submit} style={{ display: "grid", gap: 8, maxWidth: 520, minWidth: 0 }}>
      <label htmlFor={`em-${source}`} className={pitch ? "ask-pitch" : "sr-only"}>{pitch ?? "Your email address"}</label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input id={`em-${source}`} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com"
          style={{ flex: "1 1 200px", minWidth: 0, borderRadius: 999, border: "1px solid rgba(243,238,230,.24)", background: "rgba(20,17,26,.9)", color: "var(--ink)", padding: "11px 18px", fontSize: 16, fontFamily: "inherit" }} />
        <input tabIndex={-1} aria-hidden="true" autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} name="website" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
        <button type="submit" disabled={state === "busy"} className="btn btn-g" style={{ flex: "1 0 auto", cursor: "pointer", border: 0, fontFamily: "inherit", minHeight: 44 }}>{state === "busy" ? "…" : "Get the daily"}</button>
      </div>
      {state === "error" ? <p style={{ margin: 0, fontSize: 14 }} role="alert">{err}</p> : null}
      <p className="soft" style={{ margin: 0, fontSize: 13 }}>Free, one email a day from Purple Dinos. Unsubscribe anytime.</p>
    </form>
  );
}
