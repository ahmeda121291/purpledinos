/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import { ImageResponse } from "next/og";
import { W, H, fonts, fallbackCard, Frame, K, Serif, GOLD, SOFT, MUTED, MONO, INK, LILAC } from "@/lib/cardkit";
import { getTeamPulse, ordinal, type Team } from "@/lib/teamPulse";
import { getLabDesk } from "@/lib/labDesk";

export const runtime = "nodejs";
export const revalidate = 600;

const WIN = "#C8922E", LOSS = "#7F62D9";
const sign = (n: number, d = 1) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(d)}`;
const PULSE_KINDS = ["point", "overview", "trends", "margins", "power", "ranks", "east", "splits", "ahead"] as const;
const LABEL: Record<string, string> = { overview: "Team pulse", trends: "What's up · what's down", margins: "Game by game", power: "Power rankings", ranks: "League ranks", east: "The East race", splits: "Splits", ahead: "The road ahead" };

const Title = ({ a, b }: { a: string; b: string }) => (
  <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginBottom: 18 }}>
    <span style={{ fontSize: 54, fontWeight: 800, letterSpacing: -2.4, color: INK }}>{a}</span>
    <Serif size={52}>{b}</Serif>
  </div>
);

function body(kind: string, p: any) {
  const { tor, ranks, series, ups, downs, splits, east, teams, ahead } = p;
  switch (kind) {
    case "overview": {
      const tiles = [
        ["Record", `${tor.wins}–${tor.losses}`, `${ordinal(tor.seed)} in the East`],
        ["Power rank", `#${ranks.power}`, "of 30 teams"],
        ["Point diff", sign(tor.diff), `${ordinal(ranks.diff)} in the NBA`],
        ["Last 10", `${tor.l10.w}–${tor.l10.l}`, `Streak ${tor.streak || "–"}`],
      ];
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Title a="Raptors" b="right now" />
          <div style={{ display: "flex", gap: 18 }}>
            {tiles.map(([k, v, s], i) => (
              <div key={k} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "24px 24px", borderRadius: 24, border: "1.5px solid rgba(243,238,230,.14)", background: "rgba(20,17,28,.8)" }}>
                <K size={16} color={MUTED}>{k}</K>
                <span style={{ fontFamily: MONO, fontSize: 64, color: i === 1 ? GOLD : INK, marginTop: 10 }}>{v}</span>
                <span style={{ fontSize: 22, color: SOFT, marginTop: 6 }}>{s}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    case "trends": {
      const col = (title: string, list: any[], color: string, arrow: string) => (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "22px 26px", borderRadius: 24, border: "1.5px solid rgba(243,238,230,.14)", background: "rgba(20,17,28,.8)" }}>
          <K size={17} color={color}>{arrow ? `${arrow} ${title}` : title}</K>
          {(list.length ? list : [{ label: "Nothing big", season: 0, last10: 0, none: true }]).slice(0, 4).map((m: any) => (
            <div key={m.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 16 }}>
              <span style={{ fontSize: 28, fontWeight: 700, color: INK }}>{m.label}</span>
              {m.none ? null : <span style={{ fontFamily: MONO, fontSize: 24, color: SOFT }}>{`${m.season.toFixed(1)} → ${m.last10.toFixed(1)}`}</span>}
            </div>
          ))}
        </div>
      );
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Title a="Last 10" b="vs the season" />
          <div style={{ display: "flex", gap: 18 }}>{col("What's up", ups, GOLD, "")}{col("What's down", downs, LILAC, "")}</div>
        </div>
      );
    }
    case "margins": {
      const max = Math.max(10, ...series.map((g: any) => Math.abs(g.margin)));
      const half = 170, last = series[series.length - 1];
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <Title a="Every margin" b="this season" />
            <span style={{ fontFamily: MONO, fontSize: 24, color: SOFT }}>{`5-game avg ${sign(last?.roll ?? 0)}`}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 4, height: half * 2, borderTop: "1px solid rgba(243,238,230,.1)", borderBottom: "1px solid rgba(243,238,230,.1)", position: "relative" }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: half, height: 1.5, background: "rgba(243,238,230,.35)", display: "flex" }} />
            {series.map((g: any, i: number) => {
              const h = Math.max(3, (Math.abs(g.margin) / max) * (half - 8));
              return (
                <div key={i} style={{ display: "flex", flexDirection: "column", flex: 1, height: half * 2 }}>
                  <div style={{ display: "flex", height: half, alignItems: "flex-end" }}>{g.margin > 0 ? <div style={{ display: "flex", width: "100%", height: h, background: WIN, borderRadius: "6px 6px 0 0" }} /> : null}</div>
                  <div style={{ display: "flex", height: half, alignItems: "flex-start" }}>{g.margin <= 0 ? <div style={{ display: "flex", width: "100%", height: h, background: LOSS, borderRadius: "0 0 6px 6px" }} /> : null}</div>
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 24, marginTop: 12 }}>
            <K size={15} color={SOFT}>{`${series.filter((g: any) => g.wl === "W").length} wins · ${series.filter((g: any) => g.wl === "L").length} losses · biggest win ${sign(Math.max(...series.map((g: any) => g.margin)), 0)}`}</K>
          </div>
        </div>
      );
    }
    case "power": {
      const sorted = [...teams].sort((a: Team, b: Team) => a.powerRank - b.powerRank);
      const i = sorted.findIndex((t: Team) => t.abbr === "TOR");
      const show = i < 8 ? sorted.slice(0, 8) : [...sorted.slice(0, 5), ...sorted.slice(Math.max(5, i - 1), i + 2)];
      const max = Math.max(1, ...teams.map((t: Team) => Math.abs(t.power)));
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Title a="Power" b="rankings" />
          {show.map((t: Team, j: number) => (
            <div key={t.abbr} style={{ display: "flex", alignItems: "center", gap: 16, padding: "5px 14px", borderRadius: 12, background: t.abbr === "TOR" ? "rgba(107,63,212,.35)" : "transparent", marginTop: j === 5 && i >= 8 ? 12 : 0 }}>
              <span style={{ fontFamily: MONO, fontSize: 22, color: MUTED, width: 36 }}>{t.powerRank}</span>
              {t.logo ? <img src={t.logo} width={30} height={30} alt="" /> : <div style={{ display: "flex", width: 30 }} />}
              <span style={{ fontSize: 26, fontWeight: t.abbr === "TOR" ? 800 : 600, width: 330 }}>{`${t.short} ${t.wins}-${t.losses}`}</span>
              <span style={{ fontFamily: MONO, fontSize: 22, width: 90, textAlign: "right", color: INK }}>{sign(t.power)}</span>
              <div style={{ display: "flex", flex: 1, height: 12, position: "relative" }}>
                <div style={{ display: "flex", position: "absolute", left: t.power >= 0 ? "50%" : `${50 - (Math.abs(t.power) / max) * 50}%`, width: `${(Math.abs(t.power) / max) * 50}%`, height: 12, borderRadius: 6, background: t.power >= 0 ? WIN : LOSS }} />
              </div>
            </div>
          ))}
        </div>
      );
    }
    case "ranks": {
      const rows = [["Points scored", `${tor.ppg.toFixed(1)}`, ranks.ppg], ["Points allowed", `${tor.oppg.toFixed(1)}`, ranks.oppg], ["Point differential", sign(tor.diff), ranks.diff], ["Win percentage", `.${String(Math.round(tor.pct * 1000)).padStart(3, "0")}`, ranks.record]];
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Title a="Where they" b="rank" />
          {rows.map(([l, v, r]: any) => (
            <div key={l} style={{ display: "flex", alignItems: "center", padding: "14px 0", borderTop: "1px solid rgba(243,238,230,.12)" }}>
              <span style={{ fontSize: 32, fontWeight: 600, flex: 1 }}>{l}</span>
              <span style={{ fontFamily: MONO, fontSize: 28, color: SOFT, width: 160, textAlign: "right" }}>{v}</span>
              <span style={{ fontFamily: MONO, fontSize: 36, width: 140, textAlign: "right", color: r <= 10 ? GOLD : r >= 21 ? LILAC : INK }}>{ordinal(r)}</span>
            </div>
          ))}
        </div>
      );
    }
    case "east": {
      const i = east.findIndex((t: Team) => t.abbr === "TOR");
      const rows = east.slice(Math.max(0, i - 3), i + 4);
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Title a="The East" b="race" />
          {rows.map((t: Team) => (
            <div key={t.abbr} style={{ display: "flex", alignItems: "center", gap: 18, padding: "7px 16px", borderRadius: 12, background: t.abbr === "TOR" ? "rgba(107,63,212,.35)" : "transparent", borderTop: t.seed === 7 || t.seed === 11 ? "1.5px dashed rgba(217,184,120,.4)" : "none" }}>
              <span style={{ fontFamily: MONO, fontSize: 24, color: MUTED, width: 40 }}>{t.seed}</span>
              {t.logo ? <img src={t.logo} width={30} height={30} alt="" /> : <div style={{ display: "flex", width: 30 }} />}
              <span style={{ fontSize: 28, fontWeight: t.abbr === "TOR" ? 800 : 600, flex: 1 }}>{t.short}</span>
              <span style={{ fontFamily: MONO, fontSize: 26, width: 110 }}>{`${t.wins}-${t.losses}`}</span>
              <span style={{ fontFamily: MONO, fontSize: 22, color: SOFT, width: 130 }}>{`L10 ${t.l10.w}-${t.l10.l}`}</span>
              <span style={{ fontFamily: MONO, fontSize: 22, color: t.diff >= 0 ? GOLD : LILAC, width: 90, textAlign: "right" }}>{sign(t.diff)}</span>
            </div>
          ))}
        </div>
      );
    }
    case "splits":
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Title a="The" b="splits" />
          {splits.map((s: any) => {
            const v = s.w + s.l ? (s.w / (s.w + s.l)) * 100 : 0;
            return (
              <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 20, padding: "8px 0" }}>
                <span style={{ fontSize: 26, fontWeight: 600, width: 390 }}>{s.label}</span>
                <span style={{ fontFamily: MONO, fontSize: 26, width: 90 }}>{`${s.w}–${s.l}`}</span>
                <div style={{ display: "flex", flex: 1, gap: 3, height: 14 }}>
                  <div style={{ display: "flex", width: `${v}%`, background: WIN, borderRadius: "7px 0 0 7px" }} />
                  <div style={{ display: "flex", flex: 1, background: LOSS, borderRadius: "0 7px 7px 0" }} />
                </div>
              </div>
            );
          })}
        </div>
      );
    case "ahead":
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 30 }}>
            <Title a="The road" b="ahead" />
            <span style={{ fontFamily: MONO, fontSize: 64, color: ahead.oppPct > 0.53 ? LILAC : ahead.oppPct < 0.47 ? GOLD : INK }}>{`.${String(Math.round(ahead.oppPct * 1000)).padStart(3, "0")}`}</span>
          </div>
          <span style={{ fontSize: 26, color: SOFT, marginBottom: 20 }}>{`Next ${ahead.games} opponents' combined win rate · ${ahead.oppPct > 0.53 ? "a tough stretch" : ahead.oppPct < 0.47 ? "a soft stretch" : "about average"} · ${ahead.home} at home`}</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {ahead.list.map((g: any, i: number) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 196, padding: "12px 0", borderRadius: 16, border: `1.5px solid ${g.pct != null && g.pct > 0.5 ? "rgba(185,164,240,.6)" : "rgba(217,184,120,.5)"}` }}>
                <span style={{ fontSize: 26, fontWeight: 700 }}>{`${g.home ? "vs" : "@"} ${g.opp}`}</span>
                <span style={{ fontFamily: MONO, fontSize: 18, color: MUTED }}>{g.pct != null ? `.${String(Math.round(g.pct * 1000)).padStart(3, "0")}` : ""}</span>
              </div>
            ))}
          </div>
        </div>
      );
  }
  return null;
}

// One talking point from the Stats Lab, big enough to read on a phone.
function pointCard(pt: any) {
  const long = pt.text.length > 190;
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 26, marginBottom: 26 }}>
        <span style={{ fontFamily: MONO, fontSize: pt.big.length > 9 ? 88 : 120, lineHeight: 1, color: GOLD }}>{pt.big}</span>
        <span style={{ fontSize: 26, color: MUTED, maxWidth: 520 }}>{pt.sub}</span>
      </div>
      <span style={{ fontSize: long ? 36 : 42, lineHeight: 1.3, fontWeight: 600, color: INK }}>{pt.text}</span>
    </div>
  );
}

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const kind = (await params).kind.replace(/\.png$/, "");
  if (!(PULSE_KINDS as readonly string[]).includes(kind)) return new Response("Not found", { status: 404 });
  if (kind === "point") {
    const sp = new URL(req.url).searchParams;
    const i = Math.max(0, Math.min(4, Number(sp.get("i")) || 0));
    const desk = await getLabDesk().catch((e) => { console.error("pulse-card: getLabDesk failed", e); return null; });
    const pt = desk?.points[i];
    if (!pt) return sp.get("dl") ? new Response("Not available", { status: 404 }) : fallbackCard();
    try {
      return new ImageResponse(<Frame label={pt.kicker}>{pointCard(pt)}</Frame>, {
        width: W, height: H, fonts: await fonts(),
        headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400", ...(sp.get("dl") ? { "Content-Disposition": `attachment; filename="raptors-${pt.id}.png"` } : {}) },
      });
    } catch (e) {
      console.error("pulse-card: point render failed", e);
      return sp.get("dl") ? new Response("Not available", { status: 500 }) : fallbackCard();
    }
  }
  // This is the share image for /stats-lab. If the data can't be read right now, send the
  // default card instead of an error: X and Facebook keep a broken image for days.
  const dl = new URL(req.url).searchParams.get("dl");
  const p = await getTeamPulse().catch((e) => { console.error("pulse-card: getTeamPulse failed", e); return null; });
  const need: Record<string, boolean> = p ? { overview: Boolean(p.tor && p.ranks), trends: Boolean(p.metrics.length), margins: p.series.length > 0, power: p.teams.length > 0, ranks: Boolean(p.tor && p.ranks), east: p.east.length > 0, splits: p.splits.length > 0, ahead: Boolean(p.ahead) } : {};
  if (!p || !need[kind]) return dl ? new Response("Not available", { status: 404 }) : fallbackCard();
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  try {
    return new ImageResponse(<Frame label={LABEL[kind]}>{body(kind, p)}</Frame>, {
      width: W, height: H, fonts: await fonts(),
      // stale-while-revalidate: the CDN always answers at once with the last good image and redraws it behind the scenes.
      headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400", ...(dl ? { "Content-Disposition": `attachment; filename="raptors-${kind}-${day}.png"` } : {}) },
    });
  } catch (e) {
    console.error("pulse-card: render failed", e);
    return dl ? new Response("Not available", { status: 500 }) : fallbackCard();
  }
}
