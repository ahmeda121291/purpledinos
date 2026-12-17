"use client";
import { useEffect, useState } from "react";
import { GAMES, TIERS, bests, nextFor, tierFor, type Game, type Tier } from "@/lib/badges";

export function BadgeChip({ tier, label, size = "md", locked = false }: { tier: Tier; label?: string; size?: "sm" | "md"; locked?: boolean }) {
  const sm = size === "sm";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: sm ? "3px 9px" : "6px 12px", borderRadius: 999, fontSize: sm ? 12 : 14, fontWeight: 700, whiteSpace: "nowrap",
      color: locked ? "var(--muted)" : "var(--bg)", background: locked ? "transparent" : tier.color, border: `1.5px ${locked ? "dashed" : "solid"} ${locked ? "rgba(243,238,230,.22)" : tier.color}` }}>
      <span aria-hidden>{locked ? "○" : "🏅"}</span>{tier.name}{label ? <span style={{ fontWeight: 500, opacity: 0.8 }}>· {label}</span> : null}
    </span>
  );
}

// After a result: the badge you just earned (if any), where you stand, and the next one.
export function BadgeResult({ game, best, fresh }: { game: Game; best: number; fresh: Tier | null }) {
  const g = GAMES[game], cur = tierFor(game, best), nx = nextFor(game, best);
  return (
    <div style={{ display: "grid", gap: 10, padding: "14px 16px", borderRadius: 18, border: `1px solid ${fresh ? fresh.color : "rgba(243,238,230,.12)"}`, background: fresh ? "rgba(217,184,120,.07)" : "rgba(10,9,12,.25)" }}>
      {fresh ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="k gold">New badge</span>
          <BadgeChip tier={fresh} label={g.unit(g.at[fresh.i])} />
        </div>
      ) : null}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} aria-label={`${g.title} badges`}>
        {TIERS.map((t) => <BadgeChip key={t.i} tier={t} size="sm" locked={!cur || t.i > cur.i} label={String(g.at[t.i])} />)}
      </div>
      <span className="muted" style={{ fontSize: 13.5 }}>
        Your {g.what}: {best}. {nx ? `Next: ${nx.tier.name} at ${nx.at} (${nx.left} to go).` : "Every badge earned."} Badges stay even when a streak ends.
      </span>
    </div>
  );
}

// A one-line shelf of your top badge in each game, for the top of a game page.
export function BadgeShelf({ refresh = 0 }: { refresh?: number }) {
  const [b, setB] = useState<Record<Game, number> | null>(null);
  useEffect(() => { setB(bests()); }, [refresh]);
  if (!b) return null;
  const have = (Object.keys(GAMES) as Game[]).map((k) => ({ k, t: tierFor(k, b[k]) })).filter((x) => x.t);
  if (!have.length) return null;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <span className="k muted" style={{ fontSize: 11 }}>Your badges</span>
      {have.map(({ k, t }) => <BadgeChip key={k} tier={t!} size="sm" label={GAMES[k].title} />)}
    </div>
  );
}
