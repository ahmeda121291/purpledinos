/* eslint-disable @typescript-eslint/no-explicit-any */
// Images for Instagram (1080x1350, 4:5, every carousel slide the same size) and Facebook (1200x630).
// Same look as the X cards (lib/cardkit), laid out for each feed.
import { ImageResponse } from "next/og";
import { GOLD, INK, MUTED, SOFT, LILAC, MONO, SANS, fonts, K, Serif, Logo } from "../cardkit";
import type { Kind } from "./build";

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

// ---------------- Instagram ----------------
function igPostgame(d: any, slide: number) {
  const { w, h } = SIZE.ig;
  const label = d.won ? "Final · Win" : "Final · Loss";
  if (slide === 0) return (
    <SFrame w={w} h={h} label={label} page={0} pages={3}>
      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        <K size={24} color={MUTED}>{d.dateLong}</K>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {[["Raptors", d.us, d.won], [d.opp, d.them, !d.won]].map(([n, s, w2]: any) => (
            <div key={n} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontWeight: 800, fontSize: 104, letterSpacing: -4, color: w2 ? INK : MUTED }}>{n}</span>
              <span style={{ fontFamily: MONO, fontSize: 150, lineHeight: 1, color: w2 ? GOLD : MUTED }}>{s}</span>
            </div>
          ))}
        </div>
        {d.quarters?.length ? (
          <div style={{ display: "flex", gap: 14 }}>
            {d.quarters.map((q: any, i: number) => (
              <Box key={i} style={{ padding: "16px 20px", flex: 1, alignItems: "center" }}>
                <K size={16} color={MUTED}>{i < 4 ? `Q${i + 1}` : `OT${i > 4 ? i - 3 : ""}`}</K>
                <span style={{ fontFamily: MONO, fontSize: 32, color: q.tor > q.opp ? GOLD : INK, marginTop: 6 }}>{q.tor}-{q.opp}</span>
              </Box>
            ))}
          </div>
        ) : null}
        <div style={{ display: "flex", fontSize: 34, color: SOFT, lineHeight: 1.3 }}>
          {`${d.home ? "Home" : "Away"}${d.venue ? ` · ${d.venue}` : ""} · Toronto is ${d.record}${d.streak >= 2 ? `, ${d.streak} straight ${d.won ? "wins" : "losses"}` : ""}`}
        </div>
      </div>
    </SFrame>
  );
  if (slide === 1) return (
    <SFrame w={w} h={h} label="The Lab's grades" page={1} pages={3}>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 64, letterSpacing: -2, lineHeight: 1 }}>Top 3 grades</div>
        {d.top.map((p: any) => (
          <Box key={p.name} gold={false} style={{ flexDirection: "row", alignItems: "center", gap: 30, padding: "26px 30px" }}>
            <div style={{ display: "flex", width: 130, height: 130, borderRadius: 24, alignItems: "center", justifyContent: "center", border: `2px solid ${gradeColor(p.lab)}`, fontWeight: 800, fontSize: 70, color: gradeColor(p.lab) }}>{p.lab}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
              <span style={{ fontWeight: 800, fontSize: 44, letterSpacing: -1 }}>{p.name}</span>
              <span style={{ fontFamily: MONO, fontSize: 26, color: SOFT }}>{p.pts} PTS · {p.reb} REB · {p.ast} AST · {p.fgm}/{p.fga} FG · {p.min} MIN</span>
              {p.normal ? <span style={{ display: "flex", fontSize: 26, color: LILAC }}>vs his normal: {p.normal}</span> : null}
            </div>
          </Box>
        ))}
        <div style={{ display: "flex", fontSize: 26, color: MUTED }}>The Lab grades every minute, adjusted for role. Grades for every player at the link in bio.</div>
      </div>
    </SFrame>
  );
  const dec: string[] = d.deciders?.length ? d.deciders : [];
  return (
    <SFrame w={w} h={h} label="What decided it" page={2} pages={3}>
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 64, letterSpacing: -2, lineHeight: 1.02 }}>{d.won ? "How they won it" : "Where it got away"}</div>
        {dec.length ? dec.map((line, i) => {
          const [k, v] = line.split(/:\s(.+)/);
          return (
            <Box key={i} gold={i === 0}>
              <K size={20} color={i === 0 ? GOLD : MUTED}>{k}</K>
              <span style={{ display: "flex", fontSize: 40, fontWeight: 600, lineHeight: 1.2, marginTop: 10 }}>{(v ?? "").replace(/\.$/, "")}</span>
            </Box>
          );
        }) : <Box><span style={{ display: "flex", fontSize: 40 }}>No single stat ran away with this one.</span></Box>}
        {d.team?.length ? (
          <Box style={{ gap: 14, padding: "24px 30px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <K size={18} color={MUTED}>Team stats</K>
              <div style={{ display: "flex", gap: 0 }}><div style={{ display: "flex", width: 170, justifyContent: "flex-end" }}><K size={18} color={GOLD}>TOR</K></div><div style={{ display: "flex", width: 170, justifyContent: "flex-end" }}><K size={18} color={MUTED}>{d.oppAbbr}</K></div></div>
            </div>
            {d.team.map(([k, a, b, better]: any) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 30 }}>
                <span style={{ color: SOFT }}>{k}</span>
                <div style={{ display: "flex" }}>
                  <span style={{ display: "flex", width: 170, justifyContent: "flex-end", fontFamily: MONO, color: better === 1 ? GOLD : INK }}>{a}</span>
                  <span style={{ display: "flex", width: 170, justifyContent: "flex-end", fontFamily: MONO, color: better === -1 ? GOLD : MUTED }}>{b}</span>
                </div>
              </div>
            ))}
          </Box>
        ) : null}
        {d.oppTop ? <div style={{ display: "flex", fontSize: 30, color: SOFT }}>{`${d.opp} leader: ${d.oppTop.name}, ${d.oppTop.pts} points.`}</div> : null}
        {d.missing?.length ? <div style={{ display: "flex", fontSize: 30, color: SOFT }}>{`Toronto played without ${d.missing.join(", ")}.`}</div> : null}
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
  return (
    <SFrame w={w} h={h} label="Career high">
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 84, letterSpacing: -3, lineHeight: 1 }}>{d.name}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
          <span style={{ fontFamily: MONO, fontSize: 300, lineHeight: 0.85, color: GOLD, letterSpacing: -10 }}>{d.value}</span>
          <Serif size={80}>{d.stat}</Serif>
        </div>
        <Box gold>
          <span style={{ display: "flex", fontSize: 40, fontWeight: 600, lineHeight: 1.25 }}>{`His most ${d.stat} in ${d.games + 1} games as a Raptor. His previous high was ${d.prev}.`}</span>
        </Box>
        <div style={{ display: "flex", fontSize: 32, color: SOFT }}>{`${d.home ? "vs" : "at"} the ${d.opp} · ${new Date(d.date + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}`}</div>
        {d.others?.length ? <div style={{ display: "flex", fontSize: 30, color: LILAC }}>{`Also a career high: ${d.others.map((o: any) => `${o.name} (${o.value} ${o.stat})`).join(", ")}`}</div> : null}
      </div>
    </SFrame>
  );
}

// ---------------- Facebook ----------------
function fbRecap(d: any) {
  const { w, h } = SIZE.fb;
  const t = d.top[0];
  return (
    <SFrame w={w} h={h} label={d.won ? "Final · Win" : "Final · Loss"} foot="Full recap: purpledinos.ca">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {[["Raptors", d.us, d.won], [d.opp, d.them, !d.won]].map(([n, s, w2]: any) => (
            <div key={n} style={{ display: "flex", alignItems: "baseline", gap: 28 }}>
              <span style={{ fontFamily: MONO, fontSize: 104, lineHeight: 1, width: 200, color: w2 ? GOLD : MUTED }}>{s}</span>
              <span style={{ fontWeight: 800, fontSize: 64, letterSpacing: -2, color: w2 ? INK : MUTED }}>{n}</span>
            </div>
          ))}
          <div style={{ display: "flex", fontSize: 24, color: SOFT, marginTop: 14 }}>{`${d.dateLong} · Toronto is ${d.record}`}</div>
        </div>
        <Box gold style={{ width: 400 }}>
          <K size={15}>Best grade</K>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16, marginTop: 8 }}>
            <span style={{ fontWeight: 800, fontSize: 72, color: gradeColor(t.lab) }}>{t.lab}</span>
            <span style={{ fontWeight: 800, fontSize: 32, letterSpacing: -1 }}>{t.name}</span>
          </div>
          <span style={{ fontFamily: MONO, fontSize: 20, color: SOFT, marginTop: 6 }}>{t.pts} PTS · {t.reb} REB · {t.ast} AST</span>
          {t.normal ? <span style={{ display: "flex", fontSize: 20, color: LILAC, marginTop: 8 }}>vs his normal: {t.normal}</span> : null}
        </Box>
      </div>
    </SFrame>
  );
}

function fbGameday(d: any) {
  const { w, h } = SIZE.fb;
  return (
    <SFrame w={w} h={h} label="Game day" foot="Preview: purpledinos.ca">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, width: 640 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <span style={{ fontWeight: 800, fontSize: 84, letterSpacing: -3, lineHeight: 0.9 }}>Raptors</span>
            <Serif size={60}>{d.home ? "vs" : "at"} {d.opp}</Serif>
          </div>
          <div style={{ display: "flex", fontSize: 26, color: SOFT }}>{`${d.day} · ${d.tip} ET${d.venue ? ` · ${d.venue}` : ""}`}</div>
          {d.headline ? <div style={{ display: "flex", fontWeight: 800, fontSize: 38, lineHeight: 1.1, letterSpacing: -1, marginTop: 14 }}>{d.headline}</div> : null}
        </div>
        {d.one ? (
          <Box gold style={{ width: 400 }}>
            <K size={15}>The one number</K>
            <span style={{ fontFamily: MONO, fontSize: 84, lineHeight: 1, color: GOLD, marginTop: 6 }}>{d.one.big}</span>
            <span style={{ display: "flex", fontSize: 22, fontWeight: 600, lineHeight: 1.2, marginTop: 8 }}>{d.one.label}</span>
          </Box>
        ) : (
          <Box style={{ width: 380 }}>
            <K size={15} color={MUTED}>After the final</K>
            <span style={{ display: "flex", fontSize: 30, fontWeight: 600, lineHeight: 1.2, marginTop: 8 }}>Grade every Raptor and see the Lab&apos;s grades beside yours.</span>
          </Box>
        )}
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
    <SFrame w={w} h={h} label="The week ahead" foot="Schedule: purpledinos.ca/schedule">
      <div style={{ display: "flex", gap: 16 }}>
        {games.map((g: any, i: number) => (
          <Box key={i} gold={i === 0} style={{ flex: 1, gap: 8, padding: "24px 22px" }}>
            <K size={16} color={i === 0 ? GOLD : MUTED}>{g.day}</K>
            <span style={{ display: "flex", fontSize: 26, color: SOFT }}>{g.home ? "vs" : "at"}</span>
            <span style={{ display: "flex", fontWeight: 800, fontSize: games.length > 3 ? 36 : 46, letterSpacing: -1, lineHeight: 1 }}>{g.opp}</span>
            <span style={{ fontFamily: MONO, fontSize: 22, color: INK, marginTop: 6 }}>{g.time} ET</span>
            {g.tv ? <span style={{ display: "flex", fontSize: 18, color: MUTED }}>{g.tv}</span> : null}
          </Box>
        ))}
      </div>
    </SFrame>
  );
}

// ---------------- Take of the day ----------------
const TAKE_LABEL: Record<string, string> = { vibe: "Take of the day · Vibe Index", stat: "Take of the day · Hot stat", rumor: "Take of the day · Trade talk" };
function igTake(t: any) {
  const { w, h } = SIZE.ig;
  const v = t.ig;
  return (
    <SFrame w={w} h={h} label={TAKE_LABEL[t.kind] ?? "Take of the day"}>
      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: v.headline.length > 34 ? 70 : 86, letterSpacing: -3, lineHeight: 1 }}>{v.headline}</div>
        <Box gold style={{ flexDirection: "row", alignItems: "baseline", gap: 24 }}>
          <span style={{ fontFamily: MONO, fontSize: v.big.length > 5 ? 110 : 150, lineHeight: 1, color: GOLD }}>{v.big}</span>
          <span style={{ display: "flex", fontSize: 34, fontWeight: 600, lineHeight: 1.2, flex: 1 }}>{v.bigLabel}</span>
        </Box>
        <div style={{ display: "flex", fontSize: v.take.length > 220 ? 34 : 40, lineHeight: 1.3, color: INK }}>{v.take}</div>
        {t.credit ? <K size={20} color={MUTED}>{t.credit}</K> : null}
      </div>
    </SFrame>
  );
}
function fbTake(t: any) {
  const { w, h } = SIZE.fb;
  const v = t.fb;
  return (
    <SFrame w={w} h={h} label={TAKE_LABEL[t.kind] ?? "Take of the day"}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 680 }}>
          <div style={{ display: "flex", fontWeight: 800, fontSize: v.headline.length > 34 ? 48 : 58, letterSpacing: -2, lineHeight: 1.02 }}>{v.headline}</div>
          {t.credit ? <K size={15} color={MUTED}>{t.credit}</K> : null}
        </div>
        <Box gold style={{ width: 360 }}>
          <span style={{ fontFamily: MONO, fontSize: v.big.length > 5 ? 70 : 96, lineHeight: 1, color: GOLD }}>{v.big}</span>
          <span style={{ display: "flex", fontSize: 24, fontWeight: 600, lineHeight: 1.2, marginTop: 10 }}>{v.bigLabel}</span>
        </Box>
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
  return (
    <SFrame w={w} h={h} label="Game day poll">
      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        <K size={24}>{`Raptors ${d.home ? "vs" : "at"} the ${d.opp} · ${d.tip} ET`}</K>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 84, letterSpacing: -3, lineHeight: 1 }}>Who leads the Raptors in scoring tonight?</div>
        <Box style={{ padding: "10px 30px" }}>
          <Rows rows={d.top.map((t: any) => [t.name, Number(t.ppg).toFixed(1)] as [string, string])} size={38} />
        </Box>
        <div style={{ display: "flex", justifyContent: "space-between" }}><K size={20} color={MUTED}>{`Points per game, last ${d.span} games`}</K><PollHint size={20} /></div>
      </div>
    </SFrame>
  );
}
function igThisOrThat(d: any) {
  const { w, h } = SIZE.ig;
  const col = (c: any, gold: boolean) => (
    <Box gold={gold} style={{ flex: 1, gap: 18 }}>
      <div style={{ display: "flex", fontWeight: 800, fontSize: 46, letterSpacing: -1.5, lineHeight: 1.02, height: 100, alignItems: "flex-end" }}>{c.name}</div>
      <K size={20} color={MUTED}>{`${c.from}-${String(c.to).slice(2)} · ${c.gp} games`}</K>
      {[["PTS", c.ppg], ["REB", c.rpg], ["AST", c.apg]].map(([k, v]) => (
        <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: "1.5px solid rgba(243,238,230,.10)", paddingTop: 12 }}>
          <K size={22}>{k}</K>
          <span style={{ fontFamily: MONO, fontSize: 64, lineHeight: 1, color: gold ? GOLD : INK }}>{v}</span>
        </div>
      ))}
    </Box>
  );
  return (
    <SFrame w={w} h={h} label="This or that">
      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: 92, letterSpacing: -3, lineHeight: 1 }}>Better Raptor?</div>
        <div style={{ display: "flex", gap: 24 }}>{col(d.a, true)}{col(d.b, false)}</div>
        <div style={{ display: "flex", justifyContent: "space-between" }}><K size={20} color={MUTED}>Per game, regular season, as a Raptor</K><PollHint size={20} /></div>
      </div>
    </SFrame>
  );
}
function fbQuestion(d: any) {
  const { w, h } = SIZE.fb;
  return (
    <SFrame w={w} h={h} label={d.label ?? "Fan question"}>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", fontWeight: 800, fontSize: d.q.length > 44 ? 58 : 68, letterSpacing: -2, lineHeight: 1.02 }}>{d.q}</div>
        <div style={{ display: "flex", fontSize: 28, lineHeight: 1.3, color: SOFT }}>{d.sub}</div>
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
    case "ig_take": return igTake(d);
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
