import Link from "next/link";
import { Wordmark } from "./Logo";
import EmailSignup from "./EmailSignup";
import SocialDock from "./SocialDock";
import OwnerStrip from "./OwnerStrip";

export const SUPPORT_EMAIL = "ahmed@purpledinos.ca";

export const X_URL = "https://x.com/PurpleDinosTO";

import NavShell, { type Active } from "./NavShell";

// The menu lives in NavShell (status chip, search, More sheet, phone tab bar).
export function Header({ active }: { active: Active }) {
  return <NavShell active={active} />;
}

// email={false} on pages that already have their own signup box, so there is only one.
export function Footer({ email = true }: { email?: boolean } = {}) {
  return (
    <footer style={{ marginTop: 104, borderTop: "1px solid rgba(243,238,230,.1)" }}>
      {email ? <div className="wrap" style={{ paddingTop: 44, paddingBottom: 20 }}><EmailSignup source="footer" compact pitch="Wake up to the Lab's grades after every game, and grade them yourself in one tap." /></div> : null}
      <div className="wrap" style={{ paddingTop: email ? 20 : 44 }}><SocialDock /><OwnerStrip /></div>
      <div className="wrap" style={{ paddingTop: 28, paddingBottom: 52, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, flexWrap: "wrap" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <Wordmark size={30} />
          <span className="k muted">Made in the 6ix <span className="gold">·</span> Here since the purple days</span>
          <span className="muted" style={{ fontSize: 13 }}>Spot an error? <a href={`mailto:${SUPPORT_EMAIL}?subject=Spotted%20an%20error`} style={{ color: "var(--soft)" }}>{SUPPORT_EMAIL}</a> or DM <a href={X_URL} style={{ color: "var(--soft)" }}>@PurpleDinosTO</a></span>
        </div>
        <nav aria-label="Footer" style={{ display: "flex", gap: "4px 8px", flexWrap: "wrap", fontWeight: 500 }}>
          <Link className="nl" href="/raptordle">Play Raptordle</Link>
          <Link className="nl" href="/play">Pick</Link>
          <Link className="nl" href="/grades">Grade</Link>
          <Link className="nl" href="/stats-lab">Stats Lab</Link>
          <Link className="nl" href="/schedule">Schedule</Link>
          <Link className="nl" href="/players">Players</Link>
          <Link className="nl" href="/feed">Feed</Link>
          <Link className="nl" href="/pods">Pods</Link>
          <Link className="nl" href="/email">Weekly email</Link>
          <Link className="nl" href="/privacy">Privacy</Link>
        </nav>
      </div>
    </footer>
  );
}
