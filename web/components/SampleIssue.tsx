"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

// The game-day sample Ahmed approved on Dec 23, 2026, as it looks in an inbox. All numbers are from that
// morning (102-109 at Washington, Memphis that night). Once issues are archived, link the latest one instead.
const S = "https://www.purpledinos.ca";
const Row = ({ g, n, s, bad = false }: { g: string; n: string; s: string; bad?: boolean }) => (
  <div className="si-row"><b className={bad ? "si-g bad" : "si-g"}>{g}</b><div><b>{n}</b><small>{s}</small></div></div>
);
const News = ({ href, t, s }: { href: string; t: string; s: string }) => <a className="si-it" href={href} target="_blank" rel="noopener"><b>{t}</b><small>{s}</small></a>;

export default function SampleIssue() {
  const [open, setOpen] = useState(false);
  return (
    <figure id="sample" className="si-fig">
      <figcaption>A sample issue: Wednesday, December 23</figcaption>
      <div className={open ? "si open" : "si"}>
        <div className="si-body" id="sample-body">
          <div className="si-top"><b>🦖 Purple Dinos</b><small>Wed, Dec 23</small></div>
          <div className="si-hero">
            <div className="si-lab">The 9 AM Raptors catch-up</div>
            <div className="si-hl">Quickley scored 40. The Raptors still lost by 7.</div>
            <small>102–109 at Washington. Tonight: at Memphis, 8:00 PM.</small>
          </div>
          <div className="si-card"><div className="si-lab">Last night</div>
            <Row g="A+" n="Immanuel Quickley" s="40 pts · 3 reb · 6 ast" />
            <Row g="A" n="Collin Murray-Boyles" s="22 pts · 11 reb · 4 ast" />
            <Row g="B" n="Jamison Battle" s="11 pts · 3 reb · 0 ast" />
            <Row g="F" n="RJ Barrett" s="9 pts on 4-of-16 · 4 turnovers" bad />
            <p className="si-stat">Toronto was <b>+13</b> in Quickley&apos;s 35 minutes and <b>−20</b> in the 13 he sat.</p>
          </div>
          <div className="si-card"><div className="si-lab">Tonight</div>
            <p><b>at Memphis Grizzlies · 8:00 PM ET</b></p>
            <p><b>Out:</b> Scottie Barnes (knee), Kawhi Leonard (knee), Trayce Jackson-Davis (ankle). <b>Questionable:</b> Jakob Poeltl (oblique).</p>
            <p className="si-stat">The matchup: Memphis takes 38.6 threes a game and makes 14.2. We usually hold teams to 12.2 makes.</p>
          </div>
          <div className="si-card">
            <a className="si-who" href="https://x.com/ahmedawad" target="_blank" rel="noopener"><img src="/email/ahmed.jpg" alt="" width={28} height={28} loading="lazy" /><b>From Ahmed</b><small>@ahmedawad</small></a>
            <blockquote>Hate the Tyler Herro fit here, personally. Someone persuade me otherwise.</blockquote>
          </div>
          <div className="si-card"><div className="si-lab">Vibe score</div>
            <div className="si-row"><b className="si-big">42</b><div><b>Frustrated, pointing fingers</b><small>Down 5 from 47 yesterday</small></div></div>
            <p>A blown lead in Washington ended the two-game win streak, and Barrett and Rajaković are wearing this one.</p>
          </div>
          <div className="si-card"><div className="si-lab">News</div>
            <News href="https://x.com/JLew1050/status/2134722568221532488" t="Barnes: no structural damage, out at least a week" s="Then he'll be re-evaluated, per Rajaković. · Josh Lewenberg" />
            <News href="https://x.com/BlakeMurphyODC/status/2135124987719917687" t="Poeltl questionable with an oblique strain" s="Memphis grabs 12.6 offensive boards a game, so his status matters tonight. · Blake Murphy" />
          </div>
          <div className="si-card"><div className="si-lab">Play today</div>
            <p>Raptordle #23 is up. Eight guesses to find today&apos;s Raptor.</p>
            <a className="btn btn-g sm" href={`${S}/raptordle`}>Play Raptordle</a>
          </div>
          <div className="si-card"><div className="si-lab">One question</div><p style={{ marginBottom: 0 }}>Should RJ Barrett close games right now?</p></div>
        </div>
        {open ? null : <div className="si-more"><button type="button" className="btn btn-o sm" aria-expanded={false} aria-controls="sample-body" onClick={() => setOpen(true)}>Read the whole issue</button></div>}
      </div>
    </figure>
  );
}
