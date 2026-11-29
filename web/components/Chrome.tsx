import Link from "next/link";
import { LogoMark, Wordmark } from "./Logo";
import EmailSignup from "./EmailSignup";

export const SUPPORT_EMAIL = "ahmed@purpledinos.ca";

export const X_URL = "https://x.com/PurpleDinosTO";

export function Header({ active }: { active: "home" | "lab" | "players" | "grades" | "feed" | "fan" | "pack" | "play" | "ask" | "none" }) {
  return (
    <header className="hdr">
      <div className="wrap" style={{ paddingTop: 12, paddingBottom: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px 24px", flexWrap: "wrap" }}>
        <Link href="/" className="brand" style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 48, textDecoration: "none", color: "var(--ink)" }} aria-label="Purple Dinos home">
          <LogoMark />
          <Wordmark />
        </Link>
        <nav aria-label="Main" style={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", fontSize: 15, fontWeight: 500 }}>
          <Link className={`nl ${active === "home" ? "on" : ""}`} aria-current={active === "home" ? "page" : undefined} href="/">Tonight</Link>
          <Link className={`nl ${active === "lab" ? "on" : ""}`} aria-current={active === "lab" ? "page" : undefined} href="/stats-lab">Stats Lab</Link>
          <Link className={`nl ${active === "players" ? "on" : ""}`} aria-current={active === "players" ? "page" : undefined} href="/players">Players</Link>
          <Link className={`nl ${active === "grades" ? "on" : ""}`} aria-current={active === "grades" ? "page" : undefined} href="/grades">Grades</Link>
          <Link className={`nl ${active === "feed" ? "on" : ""}`} aria-current={active === "feed" ? "page" : undefined} href="/feed">Feed</Link>
          <Link className={`nl ${active === "fan" ? "on" : ""}`} aria-current={active === "fan" ? "page" : undefined} href="/fan">Fan Diagnosis</Link>
          <Link className={`nl ${active === "pack" ? "on" : ""}`} aria-current={active === "pack" ? "page" : undefined} href="/pack">6ix Pack</Link>
          <Link className={`nl ${active === "play" ? "on" : ""}`} aria-current={active === "play" ? "page" : undefined} href="/play">Play</Link>
          <Link className={`nl ${active === "ask" ? "on" : ""}`} aria-current={active === "ask" ? "page" : undefined} href="/ask">Ask the Lab</Link>
        </nav>
        <a className="btn btn-o" href={X_URL} style={{ minHeight: 44, padding: "0 20px", fontSize: 14 }}>Follow @PurpleDinosTO</a>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer style={{ marginTop: 104, borderTop: "1px solid rgba(243,238,230,.1)" }}>
      <div className="wrap" style={{ paddingTop: 44, paddingBottom: 20 }}><EmailSignup source="footer" compact /></div>
      <div className="wrap" style={{ paddingTop: 24, paddingBottom: 52, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, flexWrap: "wrap" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Wordmark size={30} />
          <span className="k muted">Made in the 6ix <span className="gold">·</span> Here since the purple days</span>
          <span className="muted" style={{ fontSize: 13 }}>Spot an error? <a href={`mailto:${SUPPORT_EMAIL}?subject=Spotted%20an%20error`} style={{ color: "var(--soft)" }}>{SUPPORT_EMAIL}</a> or DM <a href={X_URL} style={{ color: "var(--soft)" }}>@PurpleDinosTO</a></span>
        </div>
        <nav aria-label="Footer" style={{ display: "flex", gap: "4px 8px", flexWrap: "wrap", fontWeight: 500 }}>
          <Link className="nl" href="/stats-lab">Stats Lab</Link>
          <Link className="nl" href="/players">Players</Link>
          <Link className="nl" href="/grades">Grades</Link>
          <Link className="nl" href="/#archives">Archives</Link>
          <Link className="nl" href="/feed">Feed</Link>
          <Link className="nl" href="/fan">Fan Diagnosis</Link>
          <Link className="nl" href="/pack">6ix Pack</Link>
          <Link className="nl" href="/play">Lab vs You</Link>
          <Link className="nl" href="/ask">Ask the Lab</Link>
          <Link className="nl" href="/wire">Get on the Wire</Link>
          <Link className="nl" href="/pods">Pods</Link>
          <Link className="nl" href="/email">Weekly email</Link>
          <a className="nl" href={X_URL} style={{ color: "var(--gold)" }}>@PurpleDinosTO</a>
        </nav>
      </div>
    </footer>
  );
}
