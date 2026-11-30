import Link from "next/link";
import { LogoMark, Wordmark } from "./Logo";
import EmailSignup from "./EmailSignup";

export const SUPPORT_EMAIL = "ahmed@purpledinos.ca";

export const X_URL = "https://x.com/PurpleDinosTO";

type Active = "home" | "raptordle" | "schedule" | "lab" | "players" | "grades" | "play" | "fan" | "ask" | "feed" | "pods" | "pack" | "wire" | "email" | "none";
// The six things people come for, then everything else under More.
const MAIN: [Active, string, string][] = [["home", "/", "Tonight"], ["schedule", "/schedule", "Schedule"], ["lab", "/stats-lab", "Stats Lab"], ["players", "/players", "Players"], ["grades", "/grades", "Grades"], ["raptordle", "/raptordle", "Raptordle"], ["play", "/play", "Play"], ["fan", "/fan", "Fan Diagnosis"]];
const MORE: [Active, string, string][] = [["ask", "/ask", "Ask the Lab"], ["feed", "/feed", "The Feed"], ["pods", "/pods", "Pods"], ["pack", "/pack", "6ix Pack"], ["wire", "/wire", "Get on the Wire"], ["email", "/email", "Weekly email"], ["none", "/#archives", "Archives"]];

export function Header({ active }: { active: Active }) {
  return (
    <header className="hdr">
      <div className="wrap" style={{ paddingTop: 12, paddingBottom: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px 24px", flexWrap: "wrap" }}>
        <Link href="/" className="brand" style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 48, textDecoration: "none", color: "var(--ink)" }} aria-label="Purple Dinos home">
          <LogoMark />
          <Wordmark />
        </Link>
        <nav aria-label="Main" style={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", fontSize: 15, fontWeight: 500 }}>
          {MAIN.map(([key, href, label]) => (
            <Link key={key} className={`nl ${active === key ? "on" : ""}`} aria-current={active === key ? "page" : undefined} href={href}>{label}</Link>
          ))}
          <details className="more">
            <summary className={`nl ${MORE.some(([k]) => k === active) ? "on" : ""}`}>More <span aria-hidden="true">▾</span></summary>
            <div className="more-panel glass">
              {MORE.map(([key, href, label]) => (
                <Link key={key} className={`nl ${active === key ? "on" : ""}`} aria-current={active === key ? "page" : undefined} href={href}>{label}</Link>
              ))}
            </div>
          </details>
        </nav>
        <a className="btn btn-o" href={X_URL} style={{ minHeight: 44, padding: "0 20px", fontSize: 14 }}>Follow @PurpleDinosTO</a>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer style={{ marginTop: 104, borderTop: "1px solid rgba(243,238,230,.1)" }}>
      <div className="wrap" style={{ paddingTop: 44, paddingBottom: 20 }}><EmailSignup source="footer" compact pitch="Get the grades link after every game, plus a Monday recap" /></div>
      <div className="wrap" style={{ paddingTop: 24, paddingBottom: 52, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, flexWrap: "wrap" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Wordmark size={30} />
          <span className="k muted">Made in the 6ix <span className="gold">·</span> Here since the purple days</span>
          <span className="muted" style={{ fontSize: 13 }}>Spot an error? <a href={`mailto:${SUPPORT_EMAIL}?subject=Spotted%20an%20error`} style={{ color: "var(--soft)" }}>{SUPPORT_EMAIL}</a> or DM <a href={X_URL} style={{ color: "var(--soft)" }}>@PurpleDinosTO</a></span>
        </div>
        <nav aria-label="Footer" style={{ display: "flex", gap: "4px 8px", flexWrap: "wrap", fontWeight: 500 }}>
          <Link className="nl" href="/schedule">Schedule</Link>
          <Link className="nl" href="/stats-lab">Stats Lab</Link>
          <Link className="nl" href="/players">Players</Link>
          <Link className="nl" href="/grades">Grades</Link>
          <Link className="nl" href="/raptordle">Raptordle</Link>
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
