"use client";
import { track } from "./Analytics";

// The three games, one switch. Sits at the top of each game page.
const GAMES = [["raptordle", "/raptordle", "Raptordle"], ["champs", "/champs", "'19 Champs"], ["hl", "/higher-lower", "Higher or Lower"]] as const;
export type GameKey = (typeof GAMES)[number][0];

export function GameSwitch({ on }: { on: GameKey }) {
  return (
    <nav aria-label="Games" style={{ display: "inline-flex", maxWidth: "100%", gap: 2, padding: 4, borderRadius: 999, border: "1px solid rgba(243,238,230,.14)", background: "rgba(10,9,12,.4)", marginBottom: 18 }}>
      {GAMES.map(([k, href, label]) => (
        <a key={k} href={href} aria-current={on === k ? "page" : undefined} onClick={() => track("game_switch", { to: k })}
          style={{ minHeight: 38, display: "inline-flex", alignItems: "center", padding: "0 clamp(9px,2.6vw,14px)", borderRadius: 999, fontSize: "clamp(13px,3.5vw,14px)", whiteSpace: "nowrap", fontWeight: on === k ? 700 : 500, textDecoration: "none",
            background: on === k ? "var(--gold)" : "transparent", color: on === k ? "var(--bg)" : "var(--soft)" }}>{label}</a>
      ))}
    </nav>
  );
}
