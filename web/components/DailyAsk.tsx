"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import EmailSignup, { onList } from "./EmailSignup";

// The daily email, asked for in the middle of a page, right after someone got something from it.
// While one of these is showing, the footer's box hides itself (.ask rule in globals.css), so a page never
// asks twice. People already on the list don't see it.
export default function DailyAsk({ source, title, sub, band = false }: { source: string; title: React.ReactNode; sub: string; band?: boolean }) {
  const [hide, setHide] = useState(false);
  useEffect(() => { if (onList()) setHide(true); }, []);
  if (hide) return null;
  return (
    <div className={band ? "band ask" : "ask ask-card"}>
      <div style={{ display: "grid", gap: 6, minWidth: 0 }}>
        <h2 className="ask-h">{title}</h2>
        <p className="soft" style={{ margin: 0, fontSize: 15 }}>{sub} <Link className="ul" href="/email#sample" style={{ whiteSpace: "nowrap" }}>See a sample</Link></p>
      </div>
      <EmailSignup source={source} />
    </div>
  );
}

/** The footer's box: only when the page has no ask of its own, and never for people on the list. */
export function FooterAsk() {
  const [hide, setHide] = useState(false);
  useEffect(() => { if (onList()) setHide(true); }, []);
  if (hide) return null;
  return <div className="wrap foot-mail" style={{ paddingTop: 44 }}><EmailSignup source="footer" pitch="The Raptors in two minutes, every morning at 9." /></div>;
}
