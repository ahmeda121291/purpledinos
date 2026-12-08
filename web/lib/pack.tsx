/* eslint-disable @typescript-eslint/no-explicit-any */
// The 6ix Pack: six Raptors cards, fresh every day, free for creators to post.
// Every slot has a fallback so the pack is always full, game day or not.
import { vibeDelta } from "./vibeDelta";
import { GOLD, INK, MUTED, SOFT, PURPLE, LILAC, MONO, SANS, K, Serif, Logo } from "./cardkit";
import { pickCompany, headline as companyHeadline, LABEL as COMPANY_LABEL } from "./company";
import { oneBig } from "@/lib/oneNumber";

export const FORMATS = {
  post: { w: 1080, h: 1350, name: "Post", ratio: "4:5", use: "X, Instagram" },
  story: { w: 1080, h: 1920, name: "Story", ratio: "9:16", use: "TikTok, Reels, Stories" },
  wide: { w: 1920, h: 1080, name: "Wide", ratio: "16:9", use: "YouTube, podcasts" },
} as const;
export type PackFormat = keyof typeof FORMATS;
export const SLOTS = ["next", "talking", "lineups", "heaters", "history", "vibes"] as const;
export type PackSlot = (typeof SLOTS)[number];

const TZ = "America/Toronto";
const todayET = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }).replace(/\./g, "");
const tipLabel = (iso: string) => new Date(iso).toLocaleString("en-CA", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).replace(/\./g, "");
const short = (full: string) => { const p = String(full).split(" "); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(" ")}` : full; };
const CAT: Record<string, string> = { points: "points", rebounds: "rebounds", assists: "assists", steals: "steals", blocks: "blocks", threes: "threes" };

export type PackCard = { slot: PackSlot; kind: string; label: string; kicker: string; title: string; serif?: string; blurb: string; caption: string; data: any };

/* ---------------- what goes in today's pack ---------------- */
async function nextCard(db: any): Promise<PackCard | null> {
  const { data: pv } = await db.from("v_previews").select("*").gte("game_date", todayET()).order("game_date").limit(1).maybeSingle();
  if (oneBig(pv?.content?.one_number) && Date.parse(pv.facts?.game?.tip) - Date.now() < 40 * 3600000) {
    const g = pv.facts.game, vs = `${g.home ? "vs" : "at"} ${g.opponent}`;
    return { slot: "next", kind: "number", label: "Next game", kicker: `Raptors ${vs} · ${tipLabel(g.tip)} ET`, title: "The one", serif: "number",
      blurb: `${oneBig(pv.content.one_number)}: ${pv.content.one_number.label}. The stat that decides ${vs}.`,
      caption: `Raptors ${vs}: the one number that decides it 👀`, data: { on: pv.content.one_number, opp: g.opponent } };
  }
  const { data } = await db.rpc("on_this_day");
  const o = (data as any[])?.[0];
  if (!o) return null;
  return { slot: "next", kind: "otd", label: "On this day", kicker: `On this day · ${longDay(o.game_date)}`, title: "From the", serif: "archives",
    blurb: `Raptors ${o.wl === "W" ? "beat" : "fell to"} ${o.opponent_abbr} ${o.team_pts}–${o.opp_pts}${o.top_name ? `, ${o.top_name} with ${o.top_pts}` : ""}.`,
    caption: `On this day in Raptors history 🦖`, data: o };
}

async function vibeRow(db: any) {
  const { data } = await db.from("v_vibes").select("*").order("check_date", { ascending: false }).limit(2);
  const rows = (data as any[]) ?? [];
  const fresh = rows[0] && Date.parse(`${rows[0].check_date}T12:00:00Z`) > Date.now() - 2.5 * 86400000;
  return fresh ? { v: rows[0], prev: rows[1] ?? null } : null;
}

function talkingCard(vr: any): PackCard | null {
  const t = vr?.v?.themes?.[0];
  if (!t) return null;
  return { slot: "talking", kind: "talking", label: "Talking point", kicker: "Today on Raptors Twitter", title: "The talking", serif: "point",
    blurb: `${t.title}: ${t.take}`, caption: `Today's Raptors Twitter talking point: ${t.title}`, data: { t, v: vr.v } };
}

async function lineupsCard(db: any): Promise<PackCard | null> {
  const { data: season } = await db.from("seasons").select("season_id").order("season_id", { ascending: false }).limit(1).maybeSingle();
  if (!season) return null;
  const { data } = await db.from("v_lineups").select("minutes, net_rtg, raw").eq("season_id", season.season_id).eq("group_size", 3).eq("garbage_filtered", false).gte("minutes", 60).order("net_rtg", { ascending: false }).limit(4);
  const rows = ((data as any[]) ?? []).map((r) => ({ names: String(r.raw?.GROUP_NAME ?? "").split(" - ").map((n) => n.trim()), min: Math.round(Number(r.minutes)), net: Number(r.net_rtg) }));
  if (rows.length < 2) return null;
  return { slot: "lineups", kind: "lineups", label: "Lineups", kicker: "This season · min. 60 minutes · per 100", title: "The best", serif: "trios",
    blurb: `${rows[0].names.join(", ")}: ${rows[0].net > 0 ? "+" : ""}${rows[0].net.toFixed(1)} per 100 possessions.`, caption: "The Raptors trios that win their minutes 📈", data: { rows } };
}

async function heatersCard(db: any): Promise<PackCard | null> {
  const { data } = await db.rpc("trend_report");
  const t = ((data as any[]) ?? []).filter((r) => Number(r.gp) >= 5);
  const up = t.filter((r) => Number(r.ts_delta) > 0).slice(0, 3);
  const down = [...t].reverse().filter((r) => Number(r.ts_delta) < 0).slice(0, 3);
  if (!up.length && !down.length) return null;
  return { slot: "heaters", kind: "heaters", label: "Heaters", kicker: "True shooting · last 5 games vs season", title: "Who's", serif: "heating up",
    blurb: up[0] ? `${up[0].full_name}: ${up[0].ts_last5}% true shooting over the last five, up ${Number(up[0].ts_delta).toFixed(1)}.` : "Who's hot and who's cold over the last five.",
    caption: "Who's heating up for the Raptors 🔥", data: { up, down } };
}

async function historyCard(db: any): Promise<PackCard | null> {
  const { data: lg } = await db.from("games").select("game_id, game_date, opponent_abbr, is_home").order("game_date", { ascending: false }).limit(1).maybeSingle();
  if (lg && Date.parse(`${lg.game_date}T12:00:00Z`) > Date.now() - 3 * 86400000) {
    const c: any = await pickCompany(db, lg.game_id).catch(() => null);
    if (c) {
      const h = companyHeadline(c);
      return { slot: "history", kind: "company", label: "Franchise history", kicker: `Raptors history · ${longDay(lg.game_date)}`, title: h.big, serif: "",
        blurb: `${c.full_name}: ${COMPANY_LABEL[c.tmpl](c.stats).req.toLowerCase()}. ${h.big} ${h.small}`, caption: `${c.full_name} just joined some rare Raptors company 🦖`,
        data: { c, label: COMPANY_LABEL[c.tmpl](c.stats), head: h, game: lg } };
    }
  }
  const { data } = await db.rpc("record_watch", { p_limit: 4 });
  const rows = (data as any[]) ?? [];
  if (!rows.length) return null;
  return { slot: "history", kind: "watch", label: "Record watch", kicker: "Franchise all-time leaderboards", title: "Record", serif: "watch",
    blurb: `${rows[0].full_name} is ${rows[0].gap} ${CAT[rows[0].category] ?? rows[0].category} from passing ${rows[0].next_name}.`, caption: "Raptors records about to fall 👀", data: { rows } };
}

function vibesCard(vr: any): PackCard | null {
  if (!vr) return null;
  return { slot: "vibes", kind: "vibes", label: "Vibe check", kicker: `Raptors Twitter · ${longDay(vr.v.check_date)}`, title: "Vibe", serif: "check",
    blurb: `${vr.v.score}/100: ${vr.v.label} ${vr.v.emoji ?? ""}`, caption: `Raptors Twitter vibe check: ${vr.v.score}/100 ${vr.v.emoji ?? ""}`, data: vr };
}

export async function getPack(db: any): Promise<PackCard[]> {
  const vr = await vibeRow(db).catch(() => null);
  const cards = await Promise.all([
    nextCard(db).catch(() => null), Promise.resolve(talkingCard(vr)), lineupsCard(db).catch(() => null),
    heatersCard(db).catch(() => null), historyCard(db).catch(() => null), Promise.resolve(vibesCard(vr)),
  ]);
  return cards.filter(Boolean) as PackCard[];
}

/* ---------------- rendering ---------------- */
function Frame({ f, card, children }: { f: PackFormat; card: PackCard; children: any }) {
  const { w, h } = FORMATS[f];
  const wide = f === "wide";
  const head = (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <K size={wide ? 22 : 20}>{card.kicker}</K>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 16, marginTop: 10 }}>
        <span style={{ fontSize: wide ? 96 : 84, fontWeight: 800, letterSpacing: -4, lineHeight: 0.95 }}>{card.title}</span>
        {card.serif ? <Serif size={wide ? 96 : 84}>{card.serif}</Serif> : null}
      </div>
    </div>
  );
  return (
    <div style={{ width: w, height: h, display: "flex", flexDirection: "column", position: "relative", background: "#0A090C", color: INK, fontFamily: SANS, padding: wide ? "64px 88px 52px" : f === "story" ? "110px 64px 90px" : "60px 64px 48px" }}>
      <div style={{ position: "absolute", left: -320, top: -380, width: 1150, height: 1150, borderRadius: 575, background: "radial-gradient(circle, rgba(107,63,212,.55), rgba(107,63,212,0) 65%)", display: "flex" }} />
      <div style={{ position: "absolute", right: -300, bottom: -460, width: 1050, height: 1050, borderRadius: 525, background: "radial-gradient(circle, rgba(217,184,120,.18), rgba(217,184,120,0) 65%)", display: "flex" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Logo size={58} />
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontWeight: 800, fontSize: 32, letterSpacing: -1, color: "#A88BF8" }}>PURPLE</span>
            <Serif size={38}>Dinos</Serif>
          </div>
        </div>
        <div style={{ display: "flex", padding: "11px 22px", borderRadius: 999, border: "1.5px solid rgba(217,184,120,.55)", background: "rgba(10,9,12,.55)" }}><K size={17}>{card.label}</K></div>
      </div>
      {wide ? (
        <div style={{ display: "flex", flex: 1, gap: 72, alignItems: "center" }}>
          <div style={{ display: "flex", width: 560 }}>{head}</div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>{children}</div>
        </div>
      ) : (
        f === "story" ? (
          // Tall: title and card centred together, so the space reads as intentional.
          <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", gap: 64 }}>
            {head}
            <div style={{ display: "flex", flexDirection: "column" }}>{children}</div>
          </div>
        ) : (
          <div style={{ display: "flex", flex: 1, flexDirection: "column" }}>
            <div style={{ display: "flex", marginTop: 52 }}>{head}</div>
            <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center" }}>{children}</div>
          </div>
        )
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1.5px solid rgba(217,184,120,.35)", paddingTop: 20 }}>
        <K size={19}>purpledinos.ca/pack</K>
        <div style={{ display: "flex", fontFamily: MONO, fontSize: 19, letterSpacing: 2, color: SOFT }}>@PurpleDinosTO · THE 6IX PACK</div>
      </div>
    </div>
  );
}

const panel = { display: "flex", flexDirection: "column" as const, padding: "38px 40px", borderRadius: 34, border: "2px solid rgba(217,184,120,.4)", background: "rgba(20,17,28,.8)" };
const Bar = ({ v, max, color = GOLD }: { v: number; max: number; color?: string }) => (
  <div style={{ display: "flex", flex: 1, height: 16, borderRadius: 8, background: "rgba(243,238,230,.08)" }}>
    <div style={{ display: "flex", width: `${Math.max(4, Math.min(100, (v / max) * 100))}%`, height: 16, borderRadius: 8, background: `linear-gradient(90deg, ${PURPLE}, ${color})` }} />
  </div>
);

function Body({ card }: { card: PackCard }) {
  const d = card.data;
  switch (card.kind) {
    case "number": {
      const on = d.on, max = Math.max(Number(on.them ?? 0), Number(on.us ?? 0), Number(on.league ?? 0)) * 1.12 || 1;
      return (
        <div style={panel}>
          <span style={{ fontFamily: MONO, fontSize: 180, lineHeight: 0.9, color: GOLD, letterSpacing: -6 }}>{on.big}</span>
          <span style={{ fontSize: 48, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05, marginTop: 12 }}>{on.label}</span>
          {on.why ? <span style={{ fontSize: 27, color: SOFT, lineHeight: 1.4, marginTop: 18 }}>{on.why}</span> : null}
          {on.them != null && on.league ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 28 }}>
              {([[d.opp, on.them], ["Raptors", on.us], ["League avg", on.league]] as any[]).map(([l, v], i) => (
                <div key={l} style={{ display: "flex", alignItems: "center", gap: 18 }}>
                  <span style={{ fontFamily: MONO, fontSize: 22, color: MUTED, width: 180 }}>{l}</span>
                  <Bar v={Number(v)} max={max} color={i === 0 ? GOLD : LILAC} />
                  <span style={{ fontFamily: MONO, fontSize: 28, width: 90, display: "flex", justifyContent: "flex-end" }}>{v}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      );
    }
    case "otd":
      return (
        <div style={panel}>
          <span style={{ fontFamily: MONO, fontSize: 150, lineHeight: 0.9, color: GOLD }}>{`${d.team_pts}–${d.opp_pts}`}</span>
          <span style={{ fontSize: 46, fontWeight: 800, letterSpacing: -1.5, marginTop: 16 }}>{`Raptors ${d.wl === "W" ? "beat" : "fell to"} ${d.opponent_abbr}${d.is_home ? " at home" : " on the road"}`}</span>
          {d.top_name ? <span style={{ fontSize: 30, color: SOFT, marginTop: 14 }}>{`${d.top_name} led the way with ${d.top_pts} points.`}</span> : null}
        </div>
      );
    case "talking": {
      const v = d.v;
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={panel}>
            <span style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 3, color: MUTED }}>EVERYONE&apos;S TALKING ABOUT</span>
            <span style={{ fontSize: 78, fontWeight: 800, letterSpacing: -3, lineHeight: 1.0, marginTop: 14 }}>{d.t.title}</span>
            <span style={{ fontSize: 36, color: SOFT, lineHeight: 1.36, marginTop: 22 }}>{d.t.take}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "22px 30px", borderRadius: 26, border: "1.5px solid rgba(243,238,230,.14)", background: "rgba(20,17,28,.6)" }}>
            <span style={{ fontFamily: MONO, fontSize: 58, color: GOLD }}>{v.score}</span>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontFamily: MONO, fontSize: 18, letterSpacing: 2.5, color: MUTED }}>FAN MOOD /100</span>
              <span style={{ fontSize: 30, fontWeight: 700 }}>{`${v.label} ${v.emoji ?? ""}`}</span>
            </div>
          </div>
        </div>
      );
    }
    case "lineups":
      return (
        <div style={{ ...panel, padding: "18px 40px" }}>
          {(d.rows as any[]).map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, padding: "24px 0", borderTop: i ? "1.5px solid rgba(243,238,230,.1)" : "none" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {r.names.map((n: string) => <span key={n} style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.15 }}>{short(n)}</span>)}
                <span style={{ fontFamily: MONO, fontSize: 18, color: MUTED, marginTop: 6 }}>{`${r.min} MIN TOGETHER`}</span>
              </div>
              <span style={{ fontFamily: MONO, fontSize: 64, color: r.net >= 0 ? GOLD : LILAC }}>{`${r.net > 0 ? "+" : ""}${r.net.toFixed(1)}`}</span>
            </div>
          ))}
        </div>
      );
    case "heaters": {
      const Row = ({ r, up }: { r: any; up: boolean }) => (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 32, fontWeight: 700 }}>{r.full_name}</span>
            <span style={{ fontFamily: MONO, fontSize: 19, color: MUTED }}>{`${Number(r.ts_last5).toFixed(1)}% TS LAST 5 · ${Number(r.ts_season).toFixed(1)}% SEASON`}</span>
          </div>
          <span style={{ fontFamily: MONO, fontSize: 52, color: up ? GOLD : LILAC }}>{`${up ? "+" : ""}${Number(r.ts_delta).toFixed(1)}`}</span>
        </div>
      );
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {d.up.length ? <div style={{ ...panel, padding: "26px 40px" }}><span style={{ fontFamily: MONO, fontSize: 21, letterSpacing: 3, color: GOLD }}>🔥 EXPRESS LANE</span>{d.up.map((r: any) => <Row key={r.full_name} r={r} up />)}</div> : null}
          {d.down.length ? <div style={{ ...panel, padding: "26px 40px", border: "2px solid rgba(185,164,240,.35)" }}><span style={{ fontFamily: MONO, fontSize: 21, letterSpacing: 3, color: LILAC }}>🧊 STUCK IN THE COLLECTORS</span>{d.down.map((r: any) => <Row key={r.full_name} r={r} up={false} />)}</div> : null}
        </div>
      );
    }
    case "company": {
      const c = d.c, others = (c.club as any[]).filter((m) => m.name !== c.full_name);
      const mline = (m: any) => (d.label.line as any[]).map((x: any) => {
        const k = ({ PTS: "pts", REB: "reb", AST: "ast", STL: "stl", BLK: "blk", "3PM": "fg3m", TOV: "tov", "TS%": "ts" } as any)[x.k];
        return k === "ts" ? `${Math.round(Number(m.ts) * 1000) / 10}` : m[k];
      }).join(" / ");
      const rows = [{ name: c.full_name, date: d.game.game_date, line: mline(c.stats), now: true }, ...others.slice(0, 3).map((m: any) => ({ name: m.name, date: m.date, line: mline(m) }))];
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <span style={{ fontSize: 34, color: SOFT }}>{d.head.small}</span>
          <div style={{ ...panel, padding: "14px 40px" }}>
            {rows.map((r: any, i: number) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 0", borderTop: i ? "1.5px solid rgba(243,238,230,.1)" : "none" }}>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 34, fontWeight: 800, color: r.now ? GOLD : INK }}>{r.name}</span>
                  <span style={{ fontFamily: MONO, fontSize: 18, letterSpacing: 2, color: MUTED }}>{r.now ? "THE NEWEST MEMBER" : longDay(r.date).toUpperCase()}</span>
                </div>
                <span style={{ fontFamily: MONO, fontSize: 36, color: r.now ? GOLD : SOFT }}>{r.line}</span>
              </div>
            ))}
          </div>
          <span style={{ fontFamily: MONO, fontSize: 19, letterSpacing: 2, color: MUTED }}>{`${d.label.req} · SINCE 1995–96`}</span>
        </div>
      );
    }
    case "watch":
      return (
        <div style={{ ...panel, padding: "14px 40px" }}>
          {(d.rows as any[]).map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 26, padding: "24px 0", borderTop: i ? "1.5px solid rgba(243,238,230,.1)" : "none" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 120 }}>
                <span style={{ fontFamily: MONO, fontSize: 60, color: GOLD, lineHeight: 1 }}>{r.gap}</span>
                <span style={{ fontFamily: MONO, fontSize: 15, color: MUTED, letterSpacing: 2 }}>{`${String(CAT[r.category] ?? r.category).toUpperCase()} AWAY`}</span>
              </div>
              <span style={{ fontSize: 30, lineHeight: 1.3, flex: 1 }}>{`${r.full_name} passes ${r.next_name} for #${Number(r.rank_now) - 1} all-time`}</span>
            </div>
          ))}
        </div>
      );
    case "vibes": {
      const v = d.v, delta = vibeDelta(v, d.prev)?.delta ?? 0;
      const c = v.score >= 70 ? GOLD : v.score >= 45 ? LILAC : "#8C8CB8";
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
            <span style={{ fontFamily: MONO, fontSize: 200, lineHeight: 0.85, color: c }}>{v.score}</span>
            <span style={{ fontFamily: MONO, fontSize: 40, color: MUTED }}>/100</span>
            {delta ? <span style={{ fontFamily: MONO, fontSize: 26, color: delta > 0 ? GOLD : LILAC, marginLeft: 14 }}>{`${delta > 0 ? "▲" : "▼"} ${Math.abs(delta)}`}</span> : null}
          </div>
          <span style={{ fontSize: 62, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1.02 }}>{`${v.label} ${v.emoji ?? ""}`}</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", height: 18, borderRadius: 9, background: "rgba(243,238,230,.09)" }}><div style={{ display: "flex", width: `${Math.max(3, v.score)}%`, height: 18, borderRadius: 9, background: `linear-gradient(90deg, #3B2A7A, ${PURPLE}, ${c})` }} /></div>
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 18, letterSpacing: 1.5, color: MUTED }}><span>LOTTERY TABS OPEN</span><span>PARADE ON BAY ST.</span></div>
          </div>
          {v.summary ? <span style={{ fontSize: 28, color: SOFT, lineHeight: 1.4 }}>{v.summary}</span> : null}
          <div style={{ display: "flex", gap: 16 }}>
            {v.hot ? <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "18px 22px", borderRadius: 20, border: "1.5px solid rgba(217,184,120,.45)", background: "rgba(217,184,120,.08)" }}><K size={15}>🔥 Getting the love</K><span style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>{v.hot.name}</span></div> : null}
            {v.cold ? <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "18px 22px", borderRadius: 20, border: "1.5px solid rgba(185,164,240,.45)", background: "rgba(107,63,212,.12)" }}><K size={15} color={LILAC}>🧊 Taking the heat</K><span style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>{v.cold.name}</span></div> : null}
          </div>
        </div>
      );
    }
  }
  return null;
}

export function PackImage({ card, f }: { card: PackCard; f: PackFormat }) {
  return <Frame f={f} card={card}><Body card={card} /></Frame>;
}
