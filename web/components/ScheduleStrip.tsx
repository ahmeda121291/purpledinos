/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { fmtDay, fmtTime, type Game } from "@/lib/schedule";

// Homepage: the last three results and the next five games, scrolling sideways on phones.
export default function ScheduleStrip({ games }: { games: Game[] }) {
  const past = games.filter((g) => g.done).slice(-3);
  const next = games.filter((g) => !g.done).slice(0, 5);
  if (!past.length && !next.length) return null;
  return (
    <section aria-labelledby="sched-h" style={{ borderBottom: "1px solid rgba(243,238,230,.1)" }}>
      <div className="wrap" style={{ paddingTop: 22, paddingBottom: 22, display: "flex", alignItems: "center", gap: 18 }}>
        <h2 id="sched-h" className="se" style={{ margin: 0, flex: "none", fontSize: 26, fontWeight: 400 }}>Schedule</h2>
        <ol style={{ listStyle: "none", margin: 0, padding: "2px 0", display: "flex", gap: 10, overflowX: "auto", flex: 1, minWidth: 0, scrollbarWidth: "none" }}>
          {[...past, ...next].map((g) => (
            <li key={g.id} style={{ flex: "none" }}>
              <div className="chip" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2, padding: "8px 14px", borderRadius: 14, borderColor: g.live ? "#E5484D" : g.done ? "rgba(243,238,230,.12)" : "rgba(217,184,120,.35)", minWidth: 118 }}>
                <span className="k muted" style={{ fontSize: 10.5 }}>{g.live ? "Live" : fmtDay(g.tipISO)}</span>
                <span style={{ fontWeight: 700, fontSize: 14.5, display: "flex", alignItems: "center", gap: 6 }}>
                  {g.logo ? <img src={g.logo} alt="" width={18} height={18} /> : null}{g.home ? "vs" : "@"} {g.oppAbbr}
                </span>
                {g.done || g.live ? (
                  <span className="mono" style={{ fontSize: 13, color: g.wl === "W" ? "var(--gold)" : g.wl === "L" ? "var(--soft)" : "var(--ink)" }}>{g.wl ?? ""} {g.us}–{g.them}</span>
                ) : <span className="mono soft" style={{ fontSize: 13 }}>{g.tbd ? "TBD" : fmtTime(g.tipISO)}</span>}
              </div>
            </li>
          ))}
        </ol>
        <Link href="/schedule" className="k gold" style={{ flex: "none", whiteSpace: "nowrap" }}>Full schedule →</Link>
      </div>
    </section>
  );
}
