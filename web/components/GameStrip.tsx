import Link from "next/link";
import Countdown from "./Countdown";

// The slim scoreboard under the home lead: next game with a live countdown, the record, the last
// result. One line on desktop, a tight 2x2 on phones. The big Jumbotron only runs during a game.
export type StripNext = { label: string; when: string; tv?: string | null; tipISO: string; href: string };
export type StripLast = { wl: string; score: string; vs: string; href: string };

export default function GameStrip({ next, last, record, l10 }: { next: StripNext | null; last: StripLast | null; record: string | null; l10: string | null }) {
  if (!next && !last && !record) return null;
  return (
    <section className="wrap" aria-label="Next game and record" style={{ paddingTop: 6 }}>
      <div className="gstrip glass row-fill">
        {next ? (
          <Link href={next.href} className="gs-cell gs-next">
            <span className="k gold">Next</span>
            <span className="gs-main">{next.label}</span>
            <span className="muted gs-sub">{next.when}{next.tv ? ` · ${next.tv}` : ""}</span>
          </Link>
        ) : null}
        {next ? (
          <div className="gs-cell">
            <span className="k muted">Tip-off in</span>
            <span className="gs-main"><Countdown tipISO={next.tipISO} compact /></span>
          </div>
        ) : null}
        {record ? (
          <Link href="/stats-lab" className="gs-cell">
            <span className="k muted">Record</span>
            <span className="gs-main mono">{record}</span>
            {l10 ? <span className="muted gs-sub">Last 10: {l10}</span> : null}
          </Link>
        ) : null}
        {last ? (
          <Link href={last.href} className="gs-cell">
            <span className="k muted">Last game</span>
            <span className="gs-main"><span className={last.wl === "W" ? "gold" : undefined}>{last.wl}</span> <span className="mono">{last.score}</span></span>
            <span className="muted gs-sub">{last.vs} · recap →</span>
          </Link>
        ) : null}
      </div>
    </section>
  );
}
