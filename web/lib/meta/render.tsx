/* eslint-disable @typescript-eslint/no-explicit-any */
// Images for Instagram (1080x1350, 4:5, every carousel slide the same size) and Facebook (1200x630).
// Same look as the X cards (lib/cardkit), laid out for each feed.
import { ImageResponse } from "next/og";
import { GOLD, INK, MUTED, SOFT, LILAC, MONO, SANS, fonts, K, Serif, Logo } from "../cardkit";
import type { Kind } from "./build";
import { takeBallot } from "./ballots";

export const SIZE = { ig: { w: 1080, h: 1350 }, fb: { w: 1200, h: 630 }, story: { w: 1080, h: 1920 } };
const GREEN = "#7DD3A0", RED = "#F08A8A";

function SFrame({ w, h, label, children, page, pages, foot = "purpledinos.ca" }: { w: number; h: number; label: string; children: any; page?: number; pages?: number; foot?: string }) {
  const tall = h > w;
  const story = h / w > 1.6; // keep clear of Instagram's own top and bottom bars
  return (
    <div style={{ width: w, height: h, display: "flex", flexDirection: "column", position: "relative", background: "#0A090C", color: INK, fontFamily: SANS, padding: story ? "230px 72px 260px" : tall ? "60px 64px 52px" : "36px 52px 30px" }}>
      <div style={{ position: "absolute", left: -300, top: -380, width: 1000, height: 1000, borderRadius: 500, background: "radial-gradient(circle, rgba(107,63,212,.55), rgba(107,63,212,0) 65%)", display: "flex" }} />
      <div style={{ position: "absolute", right: -300, bottom: -440, width: 900, height: 900, borderRadius: 450, background: "radial-gradient(circle, rgba(217,184,120,.18), rgba(217,184,120,0) 65%)", display: "flex" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Logo size={tall ? 60 : 46} />
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontWeight: 800, fontSize: tall ? 34 : 28, letterSpacing: -1, color: "#A88BF8" }}>PURPLE</span>
            <Serif size={tall ? 40 : 33}>Dinos</Serif>
          </div>
        </div>
        <div style={{ display: "flex", padding: "10px 20px", borderRadius: 999, border: `1.5px solid rgba(217,184,120,.55)`, background: "rgba(10,9,12,.55)" }}><K size={tall ? 18 : 15}>{label}</K></div>
      </div>
      <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", position: "relative" }}>{children}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1.5px solid rgba(217,184,120,.35)", paddingTop: tall ? 22 : 14 }}>
        <K size={tall ? 20 : 16}>{foot}</K>
        {pages && pages > 1 ? (
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {Array.from({ length: pages }, (_, i) => <div key={i} style={{ display: "flex", width: i === (page ?? 0) ? 28 : 10, height: 10, borderRadius: 5, background: i === (page ?? 0) ? GOLD : "rgba(243,238,230,.25)" }} />)}
          </div>
        ) : <div style={{ display: "flex", fontFamily: MONO, fontSize: tall ? 18 : 15, letterSpacing: 2, color: SOFT }}>RAPTORS, BY THE NUMBERS</div>}
      </div>
    </div>
  );
}

const Box = ({ children, gold = false, style = {} }: any) => (
  <div style={{ display: "flex", flexDirection: "column", padding: "26px 30px", borderRadius: 26, border: gold ? "1.5px solid rgba(217,184,120,.5)" : "1.5px solid rgba(243,238,230,.14)", background: gold ? "rgba(217,184,120,.07)" : "rgba(30,26,40,.72)", ...style }}>{children}</div>
);
const gradeColor = (g: string) => (/^A/.test(g) ? GREEN : /^B/.test(g) ? GOLD : /^C/.test(g) ? SOFT : RED);

// ---------------- Shared pieces, borrowed from the X vibe check card ----------------
// Mood slider (lottery tabs to a parade), love/heat chips, numbered storylines and a printed ballot.
// Every redesigned card has a point of view (a verdict line) and something to answer (the ballot).
const moodColor = (s: number) => (s >= 70 ? GOLD : s >= 45 ? LILAC : s >= 25 ? "#8C8CB8" : "#6E7390");
function MoodSlider({ score, s = 1, left = "Lottery tabs open", right = "Parade on Bay St." }: { score: number; s?: number; left?: string; right?: string }) {
  const c = moodColor(score);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 * s }}>
      <div style={{ display: "flex", position: "relative", height: 12 * s, borderRadius: 6 * s, background: "rgba(243,238,230,.09)" }}>
        <div style={{ display: "flex", width: `${Math.max(3, score)}%`, height: 12 * s, borderRadius: 6 * s, background: `linear-gradient(90deg, #3B2A7A, #6B3FD4, ${c})` }} />
        <div style={{ display: "flex", position: "absolute", left: `${Math.min(96, Math.max(0, score - 2))}%`, top: -6 * s, width: 24 * s, height: 24 * s, borderRadius: 12 * s, background: INK, border: `${4 * s}px solid ${c}` }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 14 * s, letterSpacing: 1.5, color: MUTED, textTransform: "uppercase" }}><span>{left}</span><span>{right}</span></div>
    </div>
  );
}
function Chip({ heat = false, label, name, why, s = 1 }: { heat?: boolean; label: string; name: string; why?: string | null; s?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: `${12 * s}px ${16 * s}px`, borderRadius: 16 * s, border: heat ? "1.5px solid rgba(185,164,240,.45)" : "1.5px solid rgba(217,184,120,.45)", background: heat ? "rgba(107,63,212,.12)" : "rgba(217,184,120,.08)" }}>
      <K size={13 * s} color={heat ? LILAC : GOLD}>{`${heat ? "🧊" : "🔥"} ${label}`}</K>
      <span style={{ display: "flex", fontSize: 22 * s, fontWeight: 800, marginTop: 4 * s }}>{name}</span>
      {why ? <span style={{ display: "flex", fontSize: 16 * s, color: SOFT, lineHeight: 1.3, marginTop: 4 * s }}>{why}</span> : null}
    </div>
  );
}
function Storylines({ items, s = 1 }: { items: { title: string; take: string }[]; s?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 * s }}>
      {items.map((t, i) => (
        <div key={i} style={{ display: "flex", gap: 14 * s, paddingTop: i ? 14 * s : 0, borderTop: i ? "1px solid rgba(243,238,230,.12)" : "none" }}>
          <div style={{ display: "flex", width: 26 * s, flexShrink: 0 }}><Serif size={32 * s}>{i + 1}</Serif></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 * s, flex: 1 }}>
            <span style={{ fontSize: 23 * s, fontWeight: 800 }}>{t.title}</span>
            {t.take ? <span style={{ fontSize: 18 * s, color: SOFT, lineHeight: 1.3 }}>{t.take}</span> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
/** The question, printed on the card, with the answers as pills. On Instagram the real poll sits under the post. */
function Ballot({ q, options, s = 1, hint = "Vote below" }: { q: string; options: string[]; s?: number; hint?: string | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 * s, padding: `${16 * s}px ${18 * s}px`, borderRadius: 18 * s, border: "1.5px dashed rgba(217,184,120,.55)", background: "rgba(217,184,120,.05)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ display: "flex", fontSize: 24 * s, fontWeight: 800 }}>{q}</span>
        {hint ? <K size={13 * s} color={GOLD}>{`${hint} ↓`}</K> : null}
      </div>
      <div style={{ display: "flex", gap: 10 * s }}>
        {options.map((o, i) => (
          <div key={o} style={{ display: "flex", flex: 1, alignItems: "center", gap: 10 * s, padding: `${10 * s}px ${12 * s}px`, borderRadius: 999, border: "1.5px solid rgba(243,238,230,.18)", background: "rgba(30,26,40,.8)" }}>
            <div style={{ display: "flex", width: 26 * s, height: 26 * s, borderRadius: 13 * s, alignItems: "center", justifyContent: "center", background: "rgba(217,184,120,.18)", fontFamily: MONO, fontSize: 14 * s, color: GOLD }}>{String.fromCharCode(65 + i)}</div>
            <span style={{ display: "flex", fontSize: 19 * s, fontWeight: 600 }}>{o}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
const lastName = (n: string) => String(n).split(" ").slice(-1)[0];
const shortDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });

// ---------------- Instagram ----------------
function igPostgame(d: any, slide: number) {
  const { w, h } = SIZE.ig;
  const S = 1.6;
  const label = d.won ? "Final · Win" : "Final · Loss";
  const margin = Math.abs(d.us - d.them);
  if (slide === 0) return (
    <SFrame w={w} h={h} label={label} page={0} pages={3}>
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <K size={22} color={MUTED}>{d.dateLong}</K>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", fontWeight: 800, fontSize: 96, letterSpacing: -4, lineHeight: 0.95 }}>{d.verdict ?? (d.won ? "Raptors win" : "Raptors lose")}</div>
          <Serif size={52}>{`${d.won ? "won" : "lost"} by ${margin} ${d.home ? "vs" : "at"} the ${d.opp}`}</Serif>
        </div>
        <div style={{ display: "flex", gap: 22 }}>
          {[["TOR", d.us, d.won], [d.oppAbbr, d.them, !d.won]].map(([n, s, w2]: any) => (
            <div key={n} style={{ display: "flex", flex: 1, flexDirection: "column", padding: "18px 26px", borderRadius: 26, border: w2 ? "1.5px solid rgba(217,184,120,.5)" : "1.5px solid rgba(243,238,230,.14)", background: w2 ? "rgba(217,184,120,.07)" : "rgba(30,26,40,.72)" }}>
              <K size={20} color={w2 ? GOLD : MUTED}>{n}</K>
              <span style={{ fontFamily: MONO, fontSize: 130, lineHeight: 1, color: w2 ? GOLD : MUTED }}>{s}</span>
            </div>
          ))}
        </div>
        {d.quarters?.length ? (
          <div style={{ display: "flex", gap: 12 }}>
            {d.quarters.map((q: any, i: number) => (
              <div key={i} style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", padding: "10px 0", borderRadius: 16, background: q.tor > q.opp ? "rgba(217,184,120,.12)" : "rgba(30,26,40,.72)" }}>
                <K size={15} color={MUTED}>{i < 4 ? `Q${i + 1}` : `OT${i > 4 ? i - 3 : ""}`}</K>
                <span style={{ fontFamily: MONO, fontSize: 28, color: q.tor > q.opp ? GOLD : INK, marginTop: 4 }}>{q.tor}-{q.opp}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div style={{ display: "flex", gap: 18 }}>
          <Chip s={S} label="Carried it" name={`${d.top[0].name} · ${d.top[0].lab}`} why={`${d.top[0].pts} pts, ${d.top[0].reb} reb, ${d.top[0].ast} ast`} />
          {d.low ? <Chip s={S} heat label="Rough night" name={`${d.low.name} · ${d.low.lab}`} why={`${d.low.pts} pts on ${d.low.fgm}/${d.low.fga} in ${d.low.min} min`} /> : null}
        </div>
        <K size={20} color={MUTED}>{`Toronto is ${d.record}${d.streak >= 2 ? ` · ${d.streak} straight ${d.won ? "wins" : "losses"}` : ""} · swipe for grades →`}</K>
      </div>
    </SFrame>
  );
  if (slide === 1) return (
    <SFrame w={w} h={h} label="The Lab's grades" page={1} pages={3}>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <span style={{ fontWeight: 800, fontSize: 72, letterSpacing: -3, lineHeight: 1 }}>Our grades.</span>
          <Serif size={72}>Yours?</Serif>
        </div>
        {d.top.map((p: any) => (
          <Box key={p.name} style={{ flexDirection: "row", alignItems: "center", gap: 24, padding: "22px 26px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
              <span style={{ fontWeight: 800, fontSize: 42, letterSpacing: -1 }}>{p.name}</span>
              <span style={{ fontFamily: MONO, fontSize: 23, color: SOFT }}>{p.pts} PTS · {p.reb} REB · {p.ast} AST · {p.fgm}/{p.fga} FG</span>
              {p.normal ? <span style={{ display: "flex", fontSize: 23, color: LILAC }}>vs his normal: {p.normal}</span> : null}
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <K size={14} color={MUTED}>Lab</K>
              <div style={{ display: "flex", width: 112, height: 112, borderRadius: 22, alignItems: "center", justifyContent: "center", border: `2px solid ${gradeColor(p.lab)}`, fontWeight: 800, fontSize: 60, color: gradeColor(p.lab) }}>{p.lab}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <K size={14} color={GOLD}>You</K>
              <div style={{ display: "flex", width: 112, height: 112, borderRadius: 22, alignItems: "center", justifyContent: "center", border: "2px dashed rgba(217,184,120,.6)", fontWeight: 800, fontSize: 60, color: "rgba(217,184,120,.45)" }}>?</div>
            </div>
          </Box>
        ))}
        <K size={20} color={MUTED}>Grade all of them yourself · link in bio</K>
      </div>
    </SFrame>
  );
  const items = [
    ...(d.deciders ?? []).map((line: string) => { const [k, v] = line.split(/:\s(.+)/); return { title: k, take: (v ?? "").replace(/\.$/, "") }; }),
    ...(d.oppTop ? [{ title: `Their best: ${d.oppTop.name}`, take: `${d.oppTop.pts} points` }] : []),
    ...(d.missing?.length ? [{ title: "Who was missing", take: d.missing.join(", ") }] : []),
  ].slice(0, 3);
  return (
    <SFrame w={w} h={h} label="What decided it" page={2} pages={3}>
      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 88, letterSpacing: -4, lineHeight: 1 }}>{d.won ? "How they won it" : "Where it got away"}</div>
        {items.length ? <Storylines s={2} items={items} /> : <span style={{ display: "flex", fontSize: 38 }}>No single stat ran away with this one.</span>}
        <Ballot s={S} q="Your player of the game?" options={d.top.slice(0, 3).map((p: any) => lastName(p.name))} />
      </div>
    </SFrame>
  );
}

function Grid({ cells = 6, rows = 4, filled = 0, cw = 140, ch = 70 }: { cells?: number; rows?: number; filled?: number; cw?: number; ch?: number }) {
  const cols = ["DEBUT", "SEAS", "GP", "PPG", "RPG", "APG"].slice(0, cells);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 12 }}>{cols.map((c) => <div key={c} style={{ display: "flex", width: cw, justifyContent: "center" }}><K size={cw < 120 ? 14 : 18} color={MUTED}>{c}</K></div>)}</div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} style={{ display: "flex", gap: 12 }}>
          {cols.map((c, i) => <div key={c} style={{ display: "flex", width: cw, height: ch, borderRadius: 14, border: "1.5px solid rgba(243,238,230,.16)", background: r < filled ? (i % 3 === 0 ? "rgba(125,211,160,.35)" : i % 3 === 1 ? "rgba(217,184,120,.35)" : "rgba(243,238,230,.08)") : "rgba(30,26,40,.6)" }} />)}
        </div>
      ))}
    </div>
  );
}

function igRaptordle(d: any, slide: number) {
  const { w, h } = SIZE.ig;
  const pages = d.y ? 2 : 1;
  if (slide === 0) return (
    <SFrame w={w} h={h} label={`Raptordle #${d.no}`} page={0} pages={pages}>
      <div style={{ display: "flex", flexDirection: "column", gap: 40, alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 800, fontSize: 120, letterSpacing: -5, lineHeight: 0.92 }}>Can you get</span>
          <Serif size={140}>today&apos;s?</Serif>
        </div>
        <div style={{ display: "flex", fontSize: 38, color: SOFT, lineHeight: 1.3 }}>One mystery Raptor. Eight guesses. His stats as a Raptor are the only clues.</div>
        <Grid rows={3} />
        <K size={24}>Play free · link in bio</K>
      </div>
    </SFrame>
  );
  const y = d.y;
  const max = Math.max(1, ...(y.dist ?? [1]));
  return (
    <SFrame w={w} h={h} label={`Raptordle #${y.no} · answer`} page={1} pages={pages}>
      <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
        <K size={24} color={MUTED}>Yesterday&apos;s answer</K>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 104, letterSpacing: -4, lineHeight: 0.95 }}>{y.answer}</div>
        {y.showRate ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
            <Box gold style={{ flexDirection: "row", alignItems: "baseline", gap: 24 }}>
              <span style={{ fontFamily: MONO, fontSize: 150, lineHeight: 1, color: GOLD }}>{y.pct}%</span>
              <span style={{ display: "flex", fontSize: 38, fontWeight: 600 }}>of {y.played} players got him</span>
            </Box>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <K size={18} color={MUTED}>Solved in</K>
              {(y.dist as number[]).map((n, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <span style={{ fontFamily: MONO, fontSize: 24, width: 30, color: SOFT }}>{i + 1}</span>
                  <div style={{ display: "flex", height: 30, width: Math.max(8, Math.round((640 * n) / max)), borderRadius: 8, background: n ? "rgba(154,114,245,.85)" : "rgba(243,238,230,.12)" }} />
                  <span style={{ fontFamily: MONO, fontSize: 22, color: SOFT }}>{n}</span>
                </div>
              ))}
            </div>
          </div>
        ) : <div style={{ display: "flex", fontSize: 40, color: SOFT }}>Did you get him? Today&apos;s puzzle is up now.</div>}
      </div>
    </SFrame>
  );
}

function igStatWeek(d: any) {
  const { w, h } = SIZE.ig;
  return (
    <SFrame w={w} h={h} label="Stat of the week">
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <span style={{ fontFamily: MONO, fontSize: 340, lineHeight: 0.85, color: GOLD, letterSpacing: -12 }}>{d.big}</span>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 76, letterSpacing: -3, lineHeight: 1 }}>{d.bigLabel}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <span style={{ fontWeight: 800, fontSize: 56, letterSpacing: -2 }}>{d.name}</span>
          <Serif size={50}>{d.home ? "vs" : "at"} {d.opp}</Serif>
        </div>
        <Box style={{ flexDirection: "row", justifyContent: "space-between" }}>
          {[["PTS", d.pts], ["REB", d.reb], ["AST", d.ast], ["FG", `${d.fgm}/${d.fga}`], ["TS%", d.ts ?? "-"]].map(([k, v]) => (
            <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <K size={18} color={MUTED}>{k}</K><span style={{ fontFamily: MONO, fontSize: 44 }}>{v}</span>
            </div>
          ))}
        </Box>
        {d.seasonRank === 1 && d.seasonGames >= 5 ? <div style={{ display: "flex", fontSize: 32, color: LILAC }}>His best game of the season by Game Score.</div> : null}
      </div>
    </SFrame>
  );
}

function igMilestone(d: any) {
  const { w, h } = SIZE.ig;
  const max = Math.max(d.value, d.prev, 1);
  const bar = (label: string, v: number, gold: boolean) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}><K size={18} color={gold ? GOLD : MUTED}>{label}</K><span style={{ fontFamily: MONO, fontSize: 30, color: gold ? GOLD : SOFT }}>{v}</span></div>
      <div style={{ display: "flex", height: 26, borderRadius: 13, background: "rgba(243,238,230,.07)" }}>
        <div style={{ display: "flex", width: `${(100 * v) / max}%`, height: 26, borderRadius: 13, background: gold ? `linear-gradient(90deg, #6B3FD4, ${GOLD})` : "rgba(243,238,230,.28)" }} />
      </div>
    </div>
  );
  return (
    <SFrame w={w} h={h} label="Career high">
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <K size={22} color={MUTED}>{`${d.home ? "vs" : "at"} the ${d.opp} · ${new Date(d.date + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" })}`}</K>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 84, letterSpacing: -3, lineHeight: 0.95 }}>{`${d.name} found another gear`}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
          <span style={{ fontFamily: MONO, fontSize: 250, lineHeight: 0.85, color: GOLD, letterSpacing: -10 }}>{d.value}</span>
          <Serif size={76}>{d.stat}</Serif>
        </div>
        <Box style={{ gap: 18 }}>
          {bar(`Previous high, first ${d.games} games`, d.prev, false)}
          {bar("This game", d.value, true)}
        </Box>
        {d.others?.length ? <div style={{ display: "flex", fontSize: 28, color: LILAC }}>{`Also a career high: ${d.others.map((o: any) => `${o.name} (${o.value} ${o.stat})`).join(", ")}`}</div> : null}
        <Ballot s={1.6} q="New normal or one-off?" options={["New normal", "One-off"]} />
      </div>
    </SFrame>
  );
}

// ---------------- Facebook ----------------
function fbRecap(d: any) {
  const { w, h } = SIZE.fb;
  const t = d.top[0];
  const margin = Math.abs(d.us - d.them);
  const items = (d.deciders ?? []).slice(0, 2).map((line: string) => { const [k, v] = line.split(/:\s(.+)/); return { title: k, take: (v ?? "").replace(/\.$/, "") }; });
  return (
    <SFrame w={w} h={h} label={`${d.won ? "Final · Win" : "Final · Loss"} · ${d.record}`} foot="Every grade: purpledinos.ca">
      <div style={{ display: "flex", gap: 44, alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 500 }}>
          <K size={15}>{`${d.home ? "vs" : "at"} the ${d.opp} · ${d.won ? "won" : "lost"} by ${margin}`}</K>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginTop: 6 }}>
            <span style={{ fontFamily: MONO, fontSize: 120, lineHeight: 0.95, color: d.won ? GOLD : INK }}>{d.us}</span>
            <span style={{ fontFamily: MONO, fontSize: 60, color: MUTED }}>-{d.them}</span>
          </div>
          <div style={{ display: "flex", fontSize: 50, fontWeight: 800, letterSpacing: -2, lineHeight: 1, marginTop: 14 }}>{d.verdict ?? (d.won ? "Raptors win" : "Raptors lose")}</div>
          {d.quarters?.length ? (
            <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
              {d.quarters.map((q: any, i: number) => (
                <div key={i} style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", padding: "6px 0", borderRadius: 10, background: q.tor > q.opp ? "rgba(217,184,120,.12)" : "rgba(30,26,40,.72)" }}>
                  <K size={11} color={MUTED}>{i < 4 ? `Q${i + 1}` : "OT"}</K>
                  <span style={{ fontFamily: MONO, fontSize: 17, color: q.tor > q.opp ? GOLD : INK }}>{q.tor}-{q.opp}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 14 }}>
          {items.length ? <Storylines items={items} /> : null}
          <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
            <Chip label="Carried it" name={`${lastName(t.name)} · ${t.lab}`} why={`${t.pts} pts, ${t.reb} reb, ${t.ast} ast`} />
            {d.low ? <Chip heat label="Rough night" name={`${lastName(d.low.name)} · ${d.low.lab}`} why={`${d.low.pts} pts on ${d.low.fgm}/${d.low.fga}`} /> : null}
          </div>
        </div>
      </div>
    </SFrame>
  );
}

function fbGameday(d: any) {
  const { w, h } = SIZE.fb;
  const Slot = ({ team }: { team: string }) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <K size={14} color={MUTED}>{team}</K>
      <div style={{ display: "flex", width: 104, height: 74, borderRadius: 16, border: "2px dashed rgba(217,184,120,.55)", alignItems: "center", justifyContent: "center", fontFamily: MONO, fontSize: 34, color: "rgba(217,184,120,.4)" }}>?</div>
    </div>
  );
  return (
    <SFrame w={w} h={h} label={`Game day · ${d.tip} ET`} foot="Preview: purpledinos.ca">
      <div style={{ display: "flex", gap: 44, alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 560, gap: 8 }}>
          <K size={15}>{`${d.day}${d.venue ? ` · ${d.venue}` : ""}`}</K>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
            <span style={{ fontWeight: 800, fontSize: 76, letterSpacing: -3, lineHeight: 0.95 }}>Raptors</span>
            <Serif size={56}>{d.home ? "vs" : "at"} {d.opp}</Serif>
          </div>
          {d.headline ? <div style={{ display: "flex", fontWeight: 800, fontSize: 34, lineHeight: 1.1, letterSpacing: -1, marginTop: 10, color: SOFT }}>{d.headline}</div> : null}
          {d.one ? (
            <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 18, paddingTop: 16, borderTop: "1px solid rgba(243,238,230,.12)" }}>
              <span style={{ fontFamily: MONO, fontSize: 64, lineHeight: 1, color: GOLD }}>{d.one.big}</span>
              <div style={{ display: "flex", flexDirection: "column" }}><K size={13} color={MUTED}>The one number</K><span style={{ display: "flex", fontSize: 22, fontWeight: 600 }}>{d.one.label}</span></div>
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 16, padding: "24px 26px", borderRadius: 22, border: "1.5px dashed rgba(217,184,120,.55)", background: "rgba(217,184,120,.05)" }}>
          <span style={{ display: "flex", fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>Your call: the final score?</span>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18 }}>
            <Slot team="TOR" /><span style={{ fontFamily: MONO, fontSize: 34, color: MUTED, marginTop: 20 }}>-</span><Slot team={d.oppAbbr ?? d.opp.slice(0, 3).toUpperCase()} />
          </div>
          <K size={13} color={MUTED}>The Lab's three calls are in the preview</K>
        </div>
      </div>
    </SFrame>
  );
}

function fbRaptordle(d: any) {
  const { w, h } = SIZE.fb;
  return (
    <SFrame w={w} h={h} label={d.board ? "Raptordle · last week" : `Raptordle #${d.no}`} foot="Play: purpledinos.ca/raptordle">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, width: 480 }}>
          <span style={{ fontWeight: 800, fontSize: 76, letterSpacing: -3, lineHeight: 0.95 }}>Guess the Raptor</span>
          <div style={{ display: "flex", fontSize: 28, color: SOFT, lineHeight: 1.3 }}>Eight tries. His stats as a Raptor are the only clues. A new one every day.</div>
        </div>
        {d.board ? (
          <Box style={{ width: 500, gap: 12 }}>
            <K size={15} color={MUTED}>Last week&apos;s leaders</K>
            {d.board.slice(0, 5).map((r: any) => (
              <div key={r.rank} style={{ display: "flex", justifyContent: "space-between", fontSize: 26 }}>
                <span style={{ display: "flex", gap: 14 }}><span style={{ fontFamily: MONO, color: GOLD }}>{r.rank}</span>{r.name}</span>
                <span style={{ fontFamily: MONO, color: SOFT }}>{r.points} pts</span>
              </div>
            ))}
          </Box>
        ) : (
          <Grid rows={4} filled={2} cw={74} ch={50} />
        )}
      </div>
    </SFrame>
  );
}

function fbSchedule(d: any) {
  const { w, h } = SIZE.fb;
  const games = d.games.slice(0, 5);
  return (
    <SFrame w={w} h={h} label={`The week ahead · ${games.length} game${games.length === 1 ? "" : "s"}`} foot="Schedule: purpledinos.ca/schedule">
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", gap: 14 }}>
          {games.map((g: any, i: number) => (
            <Box key={i} gold={i === 0} style={{ flex: 1, gap: 4, padding: "16px 18px", borderRadius: 18 }}>
              <K size={14} color={i === 0 ? GOLD : MUTED}>{g.day}</K>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 4 }}>
                <Serif size={24} color={SOFT}>{g.home ? "vs" : "at"}</Serif>
                <span style={{ display: "flex", fontWeight: 800, fontSize: games.length > 3 ? 32 : 42, letterSpacing: -1, lineHeight: 1 }}>{g.opp}</span>
              </div>
              <span style={{ fontFamily: MONO, fontSize: 19, color: INK, marginTop: 6 }}>{g.time} ET{g.tv ? ` · ${g.tv}` : ""}</span>
            </Box>
          ))}
        </div>
        <Ballot q="Your call: how many wins this week?" options={Array.from({ length: games.length + 1 }, (_, i) => `${i}-${games.length - i}`)} hint={null} />
      </div>
    </SFrame>
  );
}

// ---------------- Take of the day ----------------
const TAKE_LABEL: Record<string, string> = { vibe: "Vibe check", stat: "Take of the day · Hot stat", rumor: "Take of the day · Trade talk" };
const vibeOf = (t: any) => (t?.kind === "vibe" && t.facts?.themes?.length ? t.facts : null);
function TsBars({ f, s = 1 }: { f: any; s?: number }) {
  const rows: [string, number, boolean][] = [["Last 5 games", Number(f.ts_last5), true], ["Season", Number(f.ts_season), false]];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 * s }}>
      {rows.map(([k, v, hot]) => (
        <div key={k} style={{ display: "flex", flexDirection: "column", gap: 6 * s }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><K size={14 * s} color={hot ? GOLD : MUTED}>{k}</K><span style={{ fontFamily: MONO, fontSize: 22 * s, color: hot ? GOLD : SOFT }}>{v}% TS</span></div>
          <div style={{ display: "flex", height: 16 * s, borderRadius: 8 * s, background: "rgba(243,238,230,.07)" }}>
            <div style={{ display: "flex", width: `${Math.min(100, Math.max(5, (v - 35) * 2.5))}%`, height: 16 * s, borderRadius: 8 * s, background: hot ? `linear-gradient(90deg, #6B3FD4, ${GOLD})` : "rgba(243,238,230,.28)" }} />
          </div>
        </div>
      ))}
    </div>
  );
}
function igTake(t: any, slide = 0) {
  const { w, h } = SIZE.ig;
  const S = 1.6;
  const f = vibeOf(t);
  if (f) {
    const day = shortDay(f.date);
    const delta = f.earlier ? f.score - f.earlier.score : 0;
    if (slide === 0) return (
      <SFrame w={w} h={h} label={`Vibe check · ${day}`} page={0} pages={3}>
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <K size={24}>Raptors fans online, today</K>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
            <span style={{ fontFamily: MONO, fontSize: 300, lineHeight: 0.85, color: moodColor(f.score), letterSpacing: -10 }}>{f.score}</span>
            <span style={{ fontFamily: MONO, fontSize: 56, color: MUTED }}>/100</span>
          </div>
          {delta ? <div style={{ display: "flex", fontFamily: MONO, fontSize: 26, color: delta > 0 ? GOLD : LILAC, letterSpacing: 2 }}>{`${delta > 0 ? "UP" : "DOWN"} ${Math.abs(delta)} SINCE ${shortDay(f.earlier.date).split(",")[0].toUpperCase()}`}</div> : null}
          <div style={{ display: "flex", fontSize: f.label.length > 24 ? 82 : 96, fontWeight: 800, letterSpacing: -4, lineHeight: 0.98 }}>{`${f.label} ${f.emoji ?? ""}`}</div>
          <MoodSlider score={f.score} s={S} />
          <K size={20} color={MUTED}>Swipe: what's driving it →</K>
        </div>
      </SFrame>
    );
    if (slide === 1) return (
      <SFrame w={w} h={h} label="What fans are talking about" page={1} pages={3}>
        <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          <div style={{ display: "flex", fontWeight: 800, fontSize: 76, letterSpacing: -3, lineHeight: 1 }}>Three storylines</div>
          <Storylines s={2.05} items={f.themes.slice(0, 3)} />
        </div>
      </SFrame>
    );
    const b = takeBallot(t);
    return (
      <SFrame w={w} h={h} label="Love and heat" page={2} pages={3}>
        <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
          <div style={{ display: "flex", fontWeight: 800, fontSize: 76, letterSpacing: -3, lineHeight: 1 }}>Who's getting it</div>
          {f.hot ? <div style={{ display: "flex" }}><Chip s={2} label="Getting the love" name={f.hot.name} why={f.hot.why} /></div> : null}
          {f.cold ? <div style={{ display: "flex" }}><Chip s={2} heat label="Taking the heat" name={f.cold.name} why={f.cold.why} /></div> : null}
          <Ballot s={S} q={b.q} options={b.options} />
        </div>
      </SFrame>
    );
  }
  const v = t.ig;
  const b = takeBallot(t);
  return (
    <SFrame w={w} h={h} label={TAKE_LABEL[t.kind] ?? "Take of the day"}>
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: v.headline.length > 34 ? 70 : 86, letterSpacing: -3, lineHeight: 1 }}>{v.headline}</div>
        {t.kind === "stat" && t.facts?.ts_last5 ? (
          <Box gold style={{ gap: 10 }}><K size={18}>{t.facts.player}</K><TsBars f={t.facts} s={S} /></Box>
        ) : (
          <Box gold style={{ flexDirection: "row", alignItems: "baseline", gap: 24 }}>
            <span style={{ fontFamily: MONO, fontSize: v.big.length > 5 ? 110 : 150, lineHeight: 1, color: GOLD }}>{v.big}</span>
            <span style={{ display: "flex", fontSize: 34, fontWeight: 600, lineHeight: 1.2, flex: 1 }}>{v.bigLabel}</span>
          </Box>
        )}
        <div style={{ display: "flex", fontSize: v.take.length > 220 ? 32 : 38, lineHeight: 1.3, color: INK }}>{v.take}</div>
        {t.credit ? <K size={20} color={MUTED}>{t.credit}</K> : null}
        <Ballot s={S} q={b.q} options={b.options} />
      </div>
    </SFrame>
  );
}
function fbTake(t: any) {
  const { w, h } = SIZE.fb;
  const f = vibeOf(t);
  if (f) {
    const delta = f.earlier ? f.score - f.earlier.score : 0;
    return (
      <SFrame w={w} h={h} label={`Vibe check · ${shortDay(f.date)}`}>
        <div style={{ display: "flex", gap: 48, alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 470 }}>
            <K size={16}>Raptors fans online</K>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 2 }}>
              <span style={{ fontFamily: MONO, fontSize: 150, lineHeight: 0.95, color: moodColor(f.score) }}>{f.score}</span>
              <span style={{ fontFamily: MONO, fontSize: 30, color: MUTED }}>/100</span>
              {delta ? <span style={{ fontFamily: MONO, fontSize: 20, color: delta > 0 ? GOLD : LILAC, marginLeft: 8 }}>{`${delta > 0 ? "UP" : "DOWN"} ${Math.abs(delta)}`}</span> : null}
            </div>
            <div style={{ display: "flex", fontSize: f.label.length > 20 ? 44 : 52, fontWeight: 800, letterSpacing: -2, lineHeight: 1, marginTop: 14 }}>{`${f.label} ${f.emoji ?? ""}`}</div>
            <div style={{ display: "flex", marginTop: 22 }}><div style={{ display: "flex", flexDirection: "column", width: 470 }}><MoodSlider score={f.score} /></div></div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 12 }}>
            <Storylines items={f.themes.slice(0, 3)} s={0.92} />
            <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
              {f.hot ? <Chip label="Getting the love" name={f.hot.name} /> : null}
              {f.cold ? <Chip heat label="Taking the heat" name={f.cold.name} /> : null}
            </div>
          </div>
        </div>
      </SFrame>
    );
  }
  const v = t.fb;
  return (
    <SFrame w={w} h={h} label={TAKE_LABEL[t.kind] ?? "Take of the day"}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 600 }}>
          <div style={{ display: "flex", fontWeight: 800, fontSize: v.headline.length > 34 ? 48 : 58, letterSpacing: -2, lineHeight: 1.02 }}>{v.headline}</div>
          {v.question ? <div style={{ display: "flex", fontSize: 26, color: GOLD, lineHeight: 1.25 }}>{v.question}</div> : null}
          {t.credit ? <K size={15} color={MUTED}>{t.credit}</K> : null}
        </div>
        {t.kind === "stat" && t.facts?.ts_last5 ? (
          <Box gold style={{ width: 420, gap: 10 }}><K size={14}>{t.facts.player}</K><TsBars f={t.facts} /></Box>
        ) : (
          <Box gold style={{ width: 380 }}>
            <span style={{ fontFamily: MONO, fontSize: v.big.length > 5 ? 70 : 96, lineHeight: 1, color: GOLD }}>{v.big}</span>
            <span style={{ display: "flex", fontSize: 24, fontWeight: 600, lineHeight: 1.2, marginTop: 10 }}>{v.bigLabel}</span>
          </Box>
        )}
      </div>
    </SFrame>
  );
}

// ---------------- Instagram Stories (1080x1920) ----------------
function storyRaptordle(d: any) {
  const { w, h } = SIZE.story;
  return (
    <SFrame w={w} h={h} label={`Raptordle #${d.no}`} foot="purpledinos.ca/raptordle">
      <div style={{ display: "flex", flexDirection: "column", gap: 56 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 800, fontSize: 140, letterSpacing: -6, lineHeight: 0.92 }}>Today&apos;s</span>
          <span style={{ fontWeight: 800, fontSize: 140, letterSpacing: -6, lineHeight: 0.92 }}>Raptor</span>
          <Serif size={150}>is up.</Serif>
        </div>
        <Grid rows={4} filled={1} />
        <div style={{ display: "flex", fontSize: 42, color: SOFT, lineHeight: 1.3 }}>{d.y?.answer ? `Yesterday's answer: ${d.y.answer}${d.y.showRate ? `. ${d.y.pct}% got him.` : "."}` : "Eight guesses. Stats only."}</div>
        <K size={28}>Play free · link in bio</K>
      </div>
    </SFrame>
  );
}
function storyGameday(d: any) {
  const { w, h } = SIZE.story;
  return (
    <SFrame w={w} h={h} label="Game day">
      <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
        <span style={{ fontWeight: 800, fontSize: 170, letterSpacing: -7, lineHeight: 0.9 }}>Raptors</span>
        <Serif size={130}>{d.home ? "vs" : "at"} {d.opp}</Serif>
        <div style={{ display: "flex", fontFamily: MONO, fontSize: 64, color: GOLD }}>{d.tip} ET</div>
        <div style={{ display: "flex", fontSize: 38, color: SOFT }}>{`${d.day}${d.venue ? ` · ${d.venue}` : ""}`}</div>
        {d.one ? (
          <Box gold style={{ marginTop: 20 }}>
            <K size={22}>The one number</K>
            <span style={{ fontFamily: MONO, fontSize: 150, lineHeight: 1, color: GOLD, marginTop: 10 }}>{d.one.big}</span>
            <span style={{ display: "flex", fontSize: 40, fontWeight: 600, marginTop: 10 }}>{d.one.label}</span>
          </Box>
        ) : null}
      </div>
    </SFrame>
  );
}
function storyFinal(d: any) {
  const { w, h } = SIZE.story;
  return (
    <SFrame w={w} h={h} label={d.won ? "Final · Win" : "Final · Loss"}>
      <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
        {[["Raptors", d.us, d.won], [d.opp, d.them, !d.won]].map(([n, s, w2]: any) => (
          <div key={n} style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontWeight: 800, fontSize: 110, letterSpacing: -4, color: w2 ? INK : MUTED }}>{n}</span>
            <span style={{ fontFamily: MONO, fontSize: 260, lineHeight: 0.9, color: w2 ? GOLD : MUTED }}>{s}</span>
          </div>
        ))}
        <div style={{ display: "flex", fontSize: 44, color: SOFT }}>{`Toronto is ${d.record}`}</div>
        <K size={28}>Grades for every player · link in bio</K>
      </div>
    </SFrame>
  );
}
function storyGrade(d: any) {
  const { w, h } = SIZE.story;
  const t = d.top[0];
  return (
    <SFrame w={w} h={h} label="Top grade">
      <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
        <K size={30} color={MUTED}>{`Last night ${d.home ? "vs" : "at"} the ${d.opp}`}</K>
        <div style={{ display: "flex", width: 340, height: 340, borderRadius: 48, alignItems: "center", justifyContent: "center", border: `4px solid ${gradeColor(t.lab)}`, fontWeight: 800, fontSize: 200, color: gradeColor(t.lab) }}>{t.lab}</div>
        <span style={{ fontWeight: 800, fontSize: 110, letterSpacing: -4, lineHeight: 0.95 }}>{t.name}</span>
        <span style={{ fontFamily: MONO, fontSize: 46, color: SOFT }}>{t.pts} PTS · {t.reb} REB · {t.ast} AST</span>
        {t.normal ? <span style={{ display: "flex", fontSize: 42, color: LILAC, lineHeight: 1.25 }}>vs his normal: {t.normal}</span> : null}
        <K size={28}>Agree? Grade him yourself · link in bio</K>
      </div>
    </SFrame>
  );
}

// ---------------- Launch burst: one history card, three sizes ----------------
function Rows({ rows, size }: { rows: [string, string][]; size: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {rows.map(([a, b], i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 20, padding: `${Math.round(size * 0.42)}px 0`, borderTop: i ? "1.5px solid rgba(243,238,230,.10)" : "none" }}>
          <span style={{ display: "flex", fontSize: size, fontWeight: 600, color: i ? INK : GOLD }}>{a}</span>
          <span style={{ display: "flex", fontFamily: MONO, fontSize: size, color: i ? SOFT : GOLD }}>{b}</span>
        </div>
      ))}
    </div>
  );
}
function igLaunch(f: any) {
  const { w, h } = SIZE.ig;
  const rows = (f.rows ?? []).slice(0, 6);
  return (
    <SFrame w={w} h={h} label={f.label}>
      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: f.headline.length > 40 ? 66 : 80, letterSpacing: -3, lineHeight: 1.02 }}>{f.headline}</div>
        {f.big ? (
          <Box gold style={{ flexDirection: "row", alignItems: "baseline", gap: 24 }}>
            <span style={{ fontFamily: MONO, fontSize: String(f.big).length > 5 ? 120 : 160, lineHeight: 1, color: GOLD }}>{f.big}</span>
            <span style={{ display: "flex", fontSize: 34, fontWeight: 600, lineHeight: 1.2, flex: 1 }}>{f.bigLabel}</span>
          </Box>
        ) : null}
        {rows.length ? <Box style={{ padding: "10px 30px" }}><Rows rows={rows} size={rows.length > 4 ? 31 : 36} /></Box> : null}
        {f.note ? <K size={20} color={MUTED}>{f.note}</K> : null}
      </div>
    </SFrame>
  );
}
function fbLaunch(f: any) {
  const { w, h } = SIZE.fb;
  return (
    <SFrame w={w} h={h} label={f.label}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 640 }}>
          <div style={{ display: "flex", fontWeight: 800, fontSize: f.headline.length > 44 ? 46 : 56, letterSpacing: -2, lineHeight: 1.04 }}>{f.headline}</div>
          {f.note ? <K size={15} color={MUTED}>{f.note}</K> : null}
        </div>
        {f.big ? (
          <Box gold style={{ width: 400 }}>
            <span style={{ fontFamily: MONO, fontSize: String(f.big).length > 5 ? 76 : 100, lineHeight: 1, color: GOLD }}>{f.big}</span>
            <span style={{ display: "flex", fontSize: 24, fontWeight: 600, lineHeight: 1.2, marginTop: 10 }}>{f.bigLabel}</span>
          </Box>
        ) : null}
      </div>
    </SFrame>
  );
}
function storyLaunch(f: any) {
  const { w, h } = SIZE.story;
  return (
    <SFrame w={w} h={h} label={f.label}>
      <div style={{ display: "flex", flexDirection: "column", gap: 56 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: f.headline.length > 40 ? 96 : 116, letterSpacing: -4, lineHeight: 0.98 }}>{f.headline}</div>
        {f.big ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ fontFamily: MONO, fontSize: String(f.big).length > 5 ? 190 : 260, lineHeight: 0.9, color: GOLD }}>{f.big}</span>
            <span style={{ display: "flex", fontSize: 46, fontWeight: 600, lineHeight: 1.2, color: SOFT }}>{f.bigLabel}</span>
          </div>
        ) : null}
        <K size={28}>More at the link in bio</K>
      </div>
    </SFrame>
  );
}

// ---------------- Engagement posts (lib/meta/engage.ts) ----------------
const PollHint = ({ size = 22 }: { size?: number }) => <K size={size} color={MUTED}>Vote in the poll below</K>;
function igPredict(d: any) {
  const { w, h } = SIZE.ig;
  const max = Math.max(...d.top.map((t: any) => Number(t.ppg)), 1);
  return (
    <SFrame w={w} h={h} label={`Game day poll · ${d.tip} ET`}>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <K size={24}>{`Raptors ${d.home ? "vs" : "at"} the ${d.opp} tonight`}</K>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 88, letterSpacing: -4, lineHeight: 0.98 }}>Who leads in scoring?</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
          {d.top.slice(0, 4).map((t: any, i: number) => (
            <div key={t.name} style={{ display: "flex", flexDirection: "column", width: 466, padding: "22px 24px", gap: 10, borderRadius: 24, border: i === 0 ? "1.5px solid rgba(217,184,120,.5)" : "1.5px solid rgba(243,238,230,.14)", background: i === 0 ? "rgba(217,184,120,.07)" : "rgba(30,26,40,.72)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ display: "flex", width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", background: "rgba(217,184,120,.18)", fontFamily: MONO, fontSize: 22, color: GOLD }}>{String.fromCharCode(65 + i)}</div>
                <span style={{ display: "flex", fontWeight: 800, fontSize: 34, letterSpacing: -1 }}>{lastName(t.name)}</span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <span style={{ fontFamily: MONO, fontSize: 64, lineHeight: 1, color: i === 0 ? GOLD : INK }}>{Number(t.ppg).toFixed(1)}</span>
                <K size={16} color={MUTED}>PPG</K>
              </div>
              <div style={{ display: "flex", height: 10, borderRadius: 5, background: "rgba(243,238,230,.07)" }}><div style={{ display: "flex", width: `${(100 * Number(t.ppg)) / max}%`, height: 10, borderRadius: 5, background: i === 0 ? GOLD : "rgba(185,164,240,.6)" }} /></div>
              {t.high ? <K size={15} color={MUTED}>{`High ${t.high} in this stretch`}</K> : <K size={15} color={MUTED}>{`${t.games} of the last ${d.span} games`}</K>}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}><K size={20} color={MUTED}>{`Last ${d.span} games`}</K><K size={20} color={GOLD}>Pick one in the poll ↓</K></div>
      </div>
    </SFrame>
  );
}
function igThisOrThat(d: any) {
  const { w, h } = SIZE.ig;
  const rows: [string, string, string][] = [["Points", d.a.ppg, d.b.ppg], ["Rebounds", d.a.rpg, d.b.rpg], ["Assists", d.a.apg, d.b.apg], ["Games", String(d.a.gp), String(d.b.gp)]];
  const wins = rows.slice(0, 3).reduce((acc, [, x, y]) => [acc[0] + (Number(x) > Number(y) ? 1 : 0), acc[1] + (Number(y) > Number(x) ? 1 : 0)], [0, 0]);
  const Name = ({ c, right }: { c: any; right?: boolean }) => (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, alignItems: right ? "flex-end" : "flex-start", gap: 6 }}>
      <span style={{ display: "flex", fontWeight: 800, fontSize: 58, letterSpacing: -2, lineHeight: 0.95, textAlign: right ? "right" : "left" }}>{c.name}</span>
      <K size={18} color={MUTED}>{`${c.from}-${String(c.to).slice(2)}`}</K>
    </div>
  );
  return (
    <SFrame w={w} h={h} label="This or that">
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <span style={{ fontWeight: 800, fontSize: 92, letterSpacing: -4, lineHeight: 1 }}>Better</span><Serif size={96}>Raptor?</Serif>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Name c={d.a} />
          <div style={{ display: "flex", width: 92, height: 92, borderRadius: 46, alignItems: "center", justifyContent: "center", border: "2px solid rgba(217,184,120,.55)", background: "rgba(10,9,12,.8)" }}><Serif size={44}>or</Serif></div>
          <Name c={d.b} right />
        </div>
        <Box style={{ padding: "8px 28px" }}>
          {rows.map(([k, x, y], i) => {
            const ax = Number(x) > Number(y), by = Number(y) > Number(x);
            return (
              <div key={k} style={{ display: "flex", alignItems: "center", padding: "16px 0", borderTop: i ? "1.5px solid rgba(243,238,230,.10)" : "none" }}>
                <span style={{ display: "flex", flex: 1, fontFamily: MONO, fontSize: 56, color: ax ? GOLD : MUTED }}>{x}</span>
                <K size={18} color={SOFT}>{k}</K>
                <span style={{ display: "flex", flex: 1, justifyContent: "flex-end", fontFamily: MONO, fontSize: 56, color: by ? GOLD : MUTED }}>{y}</span>
              </div>
            );
          })}
        </Box>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <K size={20} color={MUTED}>{`Per game, as a Raptor · ${lastName(d.a.name)} ${wins[0]}, ${lastName(d.b.name)} ${wins[1]}`}</K>
          <K size={20} color={GOLD}>Vote in the poll ↓</K>
        </div>
      </div>
    </SFrame>
  );
}
function fbQuestion(d: any) {
  const { w, h } = SIZE.fb;
  const slots: string[] = d.slots?.length ? d.slots : ["Your answer"];
  return (
    <SFrame w={w} h={h} label={d.label ?? "Fan question"}>
      <div style={{ display: "flex", gap: 44, alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, width: 560 }}>
          <div style={{ display: "flex", fontWeight: 800, fontSize: d.q.length > 44 ? 54 : 64, letterSpacing: -2, lineHeight: 1.02 }}>{d.q}</div>
          <div style={{ display: "flex", fontSize: 26, lineHeight: 1.3, color: SOFT }}>{d.sub}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: slots.length > 2 ? 12 : 20, padding: "24px 28px", borderRadius: 22, border: "1.5px dashed rgba(217,184,120,.55)", background: "rgba(217,184,120,.05)" }}>
          <K size={14}>Fill it in</K>
          {slots.map((s) => (
            <div key={s} style={{ display: "flex", alignItems: "flex-end", gap: 16, paddingBottom: 6, borderBottom: "2px solid rgba(243,238,230,.22)", height: slots.length > 2 ? 46 : 70 }}>
              <span style={{ display: "flex", fontFamily: MONO, fontSize: 18, color: MUTED, width: slots.length > 2 ? 40 : "auto" }}>{s}</span>
            </div>
          ))}
        </div>
      </div>
    </SFrame>
  );
}

export function slideFor(kind: Kind, d: any, slide: number) {
  switch (kind) {
    case "ig_postgame": return igPostgame(d, slide);
    case "ig_raptordle": return igRaptordle(d, slide);
    case "ig_statweek": return igStatWeek(d);
    case "ig_milestone": return igMilestone(d);
    case "fb_recap": return fbRecap(d);
    case "fb_gameday": return fbGameday(d);
    case "fb_raptordle": return fbRaptordle(d);
    case "ig_take": return igTake(d, slide);
    case "fb_take": return fbTake(d);
    case "igs_raptordle": return storyRaptordle(d);
    case "igs_gameday": return storyGameday(d);
    case "igs_final": return storyFinal(d);
    case "igs_grade": return storyGrade(d);
    case "fb_schedule": return fbSchedule(d);
    case "ig_launch": return igLaunch(d);
    case "fb_launch": return fbLaunch(d);
    case "igs_launch": return storyLaunch(d);
    case "ig_predict": return igPredict(d);
    case "ig_thisorthat": return igThisOrThat(d);
    case "fb_question": return fbQuestion(d);
    default: throw new Error(`${kind} is a video post, not a card`);
  }
}

/** PNG from next/og, turned into a JPEG (Instagram takes JPEG only). */
export async function renderJpeg(kind: Kind, d: any, slide: number) {
  const { w, h } = kind.startsWith("igs_") ? SIZE.story : kind.startsWith("ig_") ? SIZE.ig : SIZE.fb;
  const png = await new ImageResponse(slideFor(kind, d, slide), { width: w, height: h, fonts: await fonts() }).arrayBuffer();
  const sharp = (await import("sharp")).default;
  return sharp(Buffer.from(png)).flatten({ background: "#0A090C" }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
