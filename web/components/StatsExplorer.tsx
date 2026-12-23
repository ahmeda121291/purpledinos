"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/supabase";
import { playerHref } from "@/lib/slug";
import { track } from "./Analytics";
import Tip from "./Tip";
import ChartStudio, { ShareActions, vizQuery } from "./ChartStudio";
import { TimeMachine, BestSeasons, TeamHistory, SimilarSeasons, CareerArcs, GameLogs, Clutch, CareerProgress, BiggestJumps, machineQs, bestQs, teamsQs, similarQs, arcQs, progressQs, jumpsQs } from "./LabHistory";

type Season = { season_id: string; has_lineups: boolean };
type Col = { key: string; label: string; fmt?: "1" | "int" | "signed"; title?: string; tip?: string };

// Main tabs show as buttons; the rest sit under "More" so the row stays short. Every tab id still works from a link.
const TABS = [
  { id: "players", label: "Players", mode: "now", main: true },
  { id: "lineups", label: "Lineups", mode: "now", main: true },
  { id: "gamelog", label: "Game logs", mode: "now", main: true },
  { id: "clutch", label: "Clutch", mode: "now" },
  { id: "leaders", label: "All-time leaders", mode: "then", main: true },
  { id: "best", label: "Best seasons", mode: "then", main: true },
  { id: "machine", label: "Time Machine", mode: "then", main: true },
  { id: "teams", label: "Team history", mode: "then" },
  { id: "progress", label: "Career progress", mode: "then" },
  { id: "arcs", label: "Career arcs", mode: "then" },
  { id: "similar", label: "Similar seasons", mode: "then" },
  { id: "jumps", label: "Biggest jumps", mode: "then" },
  { id: "compare", label: "First N games", mode: "then" },
  { id: "chart", label: "Chart Studio", mode: "chart" },
];
const MODES = [
  { id: "now", label: "This season", sub: "Players, lineups, game logs", first: "players" },
  { id: "then", label: "History", sub: "Every Raptors season since 1995", first: "leaders" },
  { id: "chart", label: "Make a chart", sub: "Turn anything into a shareable image", first: "chart" },
];

const f1 = (v: any) => (v === null || v === undefined || Number.isNaN(Number(v)) ? "—" : Number(v).toFixed(1));
const fint = (v: any) => (v === null || v === undefined ? "—" : Math.round(Number(v)).toLocaleString("en-CA"));
const fsigned = (v: any) => (v === null || v === undefined ? "—" : (Number(v) > 0 ? "+" : Number(v) < 0 ? "−" : "") + Math.abs(Number(v)).toFixed(1));
const show = (c: Col, v: any) => (c.fmt === "int" ? fint(v) : c.fmt === "signed" ? fsigned(v) : c.fmt === "1" ? f1(v) : v ?? "—");

function useParams() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const get = (k: string, d: string) => sp.get(k) ?? d;
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) (v === null || v === "" ? next.delete(k) : next.set(k, v));
    router.replace(`${path}?${next.toString()}#explorer`, { scroll: false });
  };
  return { get, set, sp };
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="ctl">
      <span className="k muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function Pills({ value, onChange, options, label, tip }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string; tip?: string }) {
  return (
    <div className="ctl">
      <span className="k muted">{label}{tip ? <Tip term={tip} /> : null}</span>
      <div className="pills" role="group" aria-label={label}>
        {options.map(([v, l]) => (
          <button key={v} type="button" className={v === value ? "pill on" : "pill"} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>
        ))}
      </div>
    </div>
  );
}

function SortTable({ cols, rows, sort, dir, onSort, highlight }: { cols: Col[]; rows: any[]; sort: string; dir: string; onSort: (k: string) => void; highlight?: (r: any) => boolean }) {
  return (
    <div className="glass scroll" style={{ padding: "8px 22px" }}>
      <table className="t">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key} title={c.title} aria-sort={sort === c.key ? (dir === "asc" ? "ascending" : "descending") : "none"}>
                <button type="button" className="th-btn" onClick={() => onSort(c.key)} style={{ color: sort === c.key ? "var(--gold)" : undefined }}>
                  {c.label}{sort === c.key ? (dir === "asc" ? " ↑" : " ↓") : ""}
                </button>
                {c.tip ? <Tip term={c.tip} /> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r._key ?? i} style={highlight?.(r) ? { color: "var(--gold)", fontWeight: 700 } : undefined}>
              {cols.map((c) => (
                <td key={c.key} className={sort === c.key ? "sorted" : undefined}>
                  {c.key === "full_name" ? <Link className="ul" href={playerHref(String(r.full_name))} style={{ color: "inherit", fontWeight: 600 }}>{r.full_name}</Link> : show(c, r[c.key])}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length ? <tr><td colSpan={cols.length} className="muted" style={{ padding: 24 }}>No results for these filters.</td></tr> : null}
        </tbody>
      </table>
    </div>
  );
}

function useSorted(rows: any[], sort: string, dir: string) {
  return useMemo(() => {
    const out = [...rows];
    out.sort((a, b) => {
      const x = a[sort], y = b[sort];
      if (typeof x === "string" || typeof y === "string") return dir === "asc" ? String(x).localeCompare(String(y)) : String(y).localeCompare(String(x));
      return dir === "asc" ? Number(x ?? -1e9) - Number(y ?? -1e9) : Number(y ?? -1e9) - Number(x ?? -1e9);
    });
    return out;
  }, [rows, sort, dir]);
}

/* ---------------- Players ---------------- */
function Players({ seasons, p }: { seasons: Season[]; p: ReturnType<typeof useParams> }) {
  const season = p.get("season", seasons[0]?.season_id ?? "");
  const type = p.get("type", "Regular Season");
  const split = p.get("split", "all");
  const mode = p.get("mode", "pg");
  const mingp = p.get("mingp", "3");
  const sort = p.get("sort", "ppg"), dir = p.get("dir", "desc");
  const [raw, setRaw] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let off = false;
    setLoading(true);
    db.rpc("player_stats", { p_season: season, p_type: type, p_split: split, p_min_gp: Number(mingp) || 1 }).then(({ data }) => {
      if (!off) { setRaw((data as any[]) ?? []); setLoading(false); }
    });
    return () => { off = true; };
  }, [season, type, split, mingp]);

  const rows = useMemo(() => mode === "adv" ? raw.map((r) => ({ ...r, _key: r.player_id })) : raw.map((r) => {
    const per36 = (v: any) => (r.mpg > 0 ? (Number(v) * 36) / Number(r.mpg) : null);
    const base = { _key: r.player_id, full_name: r.full_name, gp: r.gp, mpg: mode === "tot" ? r.minutes : r.mpg, fg_pct: r.fg_pct, fg3_pct: r.fg3_pct, ft_pct: r.ft_pct, ts_pct: r.ts_pct, usg_pct: r.usg_pct, pm: r.pm, gmsc: r.gmsc };
    if (mode === "tot") return { ...base, ppg: r.pts, rpg: r.reb, apg: r.ast, spg: r.stl, bpg: r.blk, tpg: r.tov };
    if (mode === "p36") return { ...base, ppg: per36(r.ppg), rpg: per36(r.rpg), apg: per36(r.apg), spg: per36(r.spg), bpg: per36(r.bpg), tpg: per36(r.tpg) };
    return { ...base, ppg: r.ppg, rpg: r.rpg, apg: r.apg, spg: r.spg, bpg: r.bpg, tpg: r.tpg };
  }), [raw, mode]);
  const sorted = useSorted(rows, sort, dir);
  const n = mode === "tot" ? "int" : "1";
  const advCols: Col[] = [
    { key: "full_name", label: "Player" }, { key: "gp", label: "GP", fmt: "int" }, { key: "mpg", label: "MPG", fmt: "1" },
    { key: "per", label: "PER", fmt: "1", tip: "per" },
    { key: "ts_pct", label: "TS%", fmt: "1", tip: "ts" }, { key: "efg_pct", label: "eFG%", fmt: "1", tip: "efg" }, { key: "par3_pct", label: "3PAr", fmt: "1", tip: "par3" },
    { key: "ftr", label: "FTr", fmt: "1", tip: "ftr" }, { key: "usg_pct", label: "USG%", fmt: "1", tip: "usg" }, { key: "ast_pct", label: "AST%", fmt: "1", tip: "astpct" },
    { key: "tov_pct", label: "TOV%", fmt: "1", tip: "tovpct" }, { key: "ast_to", label: "AST/TO", fmt: "1", tip: "astto" }, { key: "trb_pct", label: "TRB%", fmt: "1", tip: "trbpct" },
    { key: "oreb_pct", label: "ORB%", fmt: "1", tip: "orebpct" }, { key: "drb_pct", label: "DRB%", fmt: "1", tip: "drbpct" },
    { key: "stl_pct", label: "STL%", fmt: "1", tip: "stlpct" }, { key: "blk_pct", label: "BLK%", fmt: "1", tip: "blkpct" }, { key: "pts100", label: "PTS/100", fmt: "1", tip: "per100" }, { key: "stocks36", label: "Stk/36", fmt: "1", tip: "stocks" },
    { key: "gmsc36", label: "GmSc/36", fmt: "1", tip: "gmsc" }, { key: "lab_gpa", label: "Lab GPA", fmt: "1", tip: "labgpa" },
  ];
  const cols: Col[] = mode === "adv" ? advCols : [
    { key: "full_name", label: "Player" }, { key: "gp", label: "GP", fmt: "int" }, { key: "mpg", label: mode === "tot" ? "MIN" : "MPG", fmt: n },
    { key: "ppg", label: "PTS", fmt: n }, { key: "rpg", label: "REB", fmt: n }, { key: "apg", label: "AST", fmt: n }, { key: "spg", label: "STL", fmt: n },
    { key: "bpg", label: "BLK", fmt: n }, { key: "tpg", label: "TOV", fmt: n }, { key: "fg_pct", label: "FG%", fmt: "1" }, { key: "fg3_pct", label: "3P%", fmt: "1" },
    { key: "ft_pct", label: "FT%", fmt: "1" }, { key: "ts_pct", label: "TS%", fmt: "1", tip: "ts" }, { key: "usg_pct", label: "USG%", fmt: "1", tip: "usg" },
    { key: "pm", label: "+/-", fmt: "signed", tip: "pm" }, { key: "gmsc", label: "GmSc", fmt: "1", tip: "gmsc" },
  ];
  const onSort = (k: string) => p.set({ sort: k, dir: sort === k && dir === "desc" ? "asc" : "desc" });

  return (
    <>
      <div className="controls">
        <Select label="Season" value={season} onChange={(v) => p.set({ season: v })} options={seasons.map((s) => [s.season_id, s.season_id])} />
        <Pills label="Games" value={type} onChange={(v) => p.set({ type: v })} options={[["Regular Season", "Regular season"], ["Playoffs", "Playoffs"]]} />
        <Select label="Split" value={split} onChange={(v) => p.set({ split: v })} options={[["all", "All games"], ["last5", "Last 5"], ["last10", "Last 10"], ["home", "Home"], ["away", "Road"], ["wins", "Wins"], ["losses", "Losses"]]} />
        <Pills label="View" tip="per36" value={mode} onChange={(v) => p.set({ mode: v })} options={[["pg", "Per game"], ["p36", "Per 36"], ["tot", "Totals"], ["adv", "Advanced"]]} />
        <Select label="Min games" value={mingp} onChange={(v) => p.set({ mingp: v })} options={[["1", "1+"], ["3", "3+"], ["5", "5+"], ["10", "10+"], ["20", "20+"], ["41", "41+"]]} />
      </div>
      <p className="k muted" style={{ margin: "0 0 12px", fontSize: 11 }}>{loading ? "Loading…" : `${sorted.length} players · tap a column to sort`}</p>
      <SortTable cols={cols} rows={sorted} sort={sort} dir={dir} onSort={onSort} />
    </>
  );
}

/* ---------------- Lineups ---------------- */
function Lineups({ seasons, p }: { seasons: Season[]; p: ReturnType<typeof useParams> }) {
  const lineupSeasons = seasons.filter((s) => s.has_lineups);
  const season = p.get("lseason", lineupSeasons[0]?.season_id ?? "");
  const size = p.get("size", "5");
  const minmin = p.get("minmin", "25");
  const q = p.get("q", "");
  const sort = p.get("lsort", "net_rtg"), dir = p.get("ldir", "desc");
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let off = false;
    setLoading(true);
    db.from("v_lineups").select("group_id, minutes, possessions, off_rtg, def_rtg, net_rtg, raw")
      .eq("season_id", season).eq("group_size", Number(size)).eq("garbage_filtered", false).gte("minutes", Number(minmin))
      .order("minutes", { ascending: false }).limit(400)
      .then(({ data }) => {
        if (off) return;
        setRows(((data as any[]) ?? []).map((r) => ({ _key: r.group_id, name: String(r.raw?.GROUP_NAME ?? "").split(" - ").join(" · "), minutes: r.minutes, possessions: r.possessions, off_rtg: r.off_rtg, def_rtg: r.def_rtg, net_rtg: r.net_rtg })));
        setLoading(false);
      });
    return () => { off = true; };
  }, [season, size, minmin]);

  const filtered = useMemo(() => {
    const terms = q.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
    return terms.length ? rows.filter((r) => terms.every((t) => r.name.toLowerCase().includes(t))) : rows;
  }, [rows, q]);
  const sorted = useSorted(filtered, sort, dir).slice(0, 60);
  const cols: Col[] = [
    { key: "name", label: "Unit" }, { key: "minutes", label: "Min", fmt: "int" }, { key: "possessions", label: "Poss", fmt: "int", tip: "poss" },
    { key: "off_rtg", label: "Off rtg", fmt: "1", tip: "ortg" }, { key: "def_rtg", label: "Def rtg", fmt: "1", tip: "drtg" }, { key: "net_rtg", label: "Net", fmt: "signed", tip: "net" },
  ];
  const onSort = (k: string) => p.set({ lsort: k, ldir: sort === k && dir === "desc" ? "asc" : "desc" });

  return (
    <>
      <div className="controls">
        <Select label="Season" value={season} onChange={(v) => p.set({ lseason: v })} options={lineupSeasons.map((s) => [s.season_id, s.season_id])} />
        <Pills label="Unit size" value={size} onChange={(v) => p.set({ size: v })} options={[["5", "5-man"], ["3", "3-man"], ["2", "2-man"]]} />
        <Select label="Min minutes" value={minmin} onChange={(v) => p.set({ minmin: v })} options={[["10", "10+"], ["25", "25+"], ["50", "50+"], ["100", "100+"], ["200", "200+"], ["400", "400+"]]} />
        <label className="ctl" style={{ flex: "1 1 220px" }}>
          <span className="k muted">Must include</span>
          <input type="search" placeholder="e.g. Barnes, Poeltl" defaultValue={q} onChange={(e) => p.set({ q: e.target.value })} />
        </label>
      </div>
      <p className="k muted" style={{ margin: "0 0 12px", fontSize: 11 }}>{loading ? "Loading…" : `${filtered.length} units · per 100 possessions · tap a column to sort`}</p>
      <SortTable cols={cols} rows={sorted} sort={sort} dir={dir} onSort={onSort} />
    </>
  );
}

/* ---------------- Leaders ---------------- */
const CATS: [string, string][] = [["pts", "Points"], ["reb", "Rebounds"], ["ast", "Assists"], ["stl", "Steals"], ["blk", "Blocks"], ["fg3m", "Threes"], ["gp", "Games"]];
function Leaders({ p }: { p: ReturnType<typeof useParams> }) {
  const cat = p.get("cat", "pts");
  const scope = p.get("scope", "all");
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    let off = false;
    let q = db.from("v_career_totals").select("player_id, full_name, gp, pts, reb, ast, stl, blk, fg3m, last_game").order(cat, { ascending: false }).limit(25);
    if (scope === "active") q = q.gte("last_game", new Date(Date.now() - 300 * 86400000).toISOString().slice(0, 10));
    q.then(({ data }) => { if (!off) setRows(((data as any[]) ?? []).map((r, i) => ({ ...r, _key: r.player_id, rank: i + 1, per: r.gp ? Number(r[cat]) / Number(r.gp) : null }))); });
    return () => { off = true; };
  }, [cat, scope]);
  const label = CATS.find(([k]) => k === cat)?.[1] ?? cat;
  const cols: Col[] = [{ key: "rank", label: "#" }, { key: "full_name", label: "Player" }, { key: cat, label, fmt: "int" }, ...(cat === "gp" ? [] : [{ key: "per", label: "Per game", fmt: "1" } as Col]), { key: "gp", label: "GP", fmt: "int" }];
  return (
    <>
      <div className="controls">
        <Pills label="Category" value={cat} onChange={(v) => p.set({ cat: v })} options={CATS} />
        <Pills label="Players" value={scope} onChange={(v) => p.set({ scope: v })} options={[["all", "All-time"], ["active", "Current Raptors"]]} />
      </div>
      <p className="k muted" style={{ margin: "0 0 12px", fontSize: 11 }}>Regular season, as a Raptor, since 1995-96</p>
      <SortTable cols={cols} rows={rows} sort={cat} dir="desc" onSort={() => {}} />
    </>
  );
}

/* ---------------- Compare ---------------- */
function Compare({ p }: { p: ReturnType<typeof useParams> }) {
  const picked = p.get("players", "Scottie Barnes,Vince Carter,Chris Bosh,Kyle Lowry").split(",").filter(Boolean);
  const n = p.get("n", "82");
  const [options, setOptions] = useState<string[]>([]);
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    db.from("v_career_totals").select("full_name, gp").order("gp", { ascending: false }).limit(120)
      .then(({ data }) => setOptions(((data as any[]) ?? []).map((r) => r.full_name).sort()));
  }, []);
  const key = picked.join(",");
  useEffect(() => {
    let off = false;
    db.rpc("legend_comps", { p_games: Number(n), p_names: key.split(",") }).then(({ data }) => {
      if (!off) setRows(((data as any[]) ?? []).map((r) => ({ ...r, _key: r.full_name })));
    });
    return () => { off = true; };
  }, [key, n]);
  const setSlot = (i: number, v: string) => { const next = [...picked]; if (v) next[i] = v; else next.splice(i, 1); p.set({ players: [...new Set(next)].join(",") }); };
  const cols: Col[] = [{ key: "full_name", label: "Player" }, { key: "gp", label: "Games", fmt: "int" }, { key: "ppg", label: "PPG", fmt: "1" }, { key: "rpg", label: "RPG", fmt: "1" }, { key: "apg", label: "APG", fmt: "1" }, { key: "ts_pct", label: "TS%", fmt: "1", tip: "ts" }];
  const sorted = useSorted(rows, "ppg", "desc");
  return (
    <>
      <div className="controls">
        {[0, 1, 2, 3].map((i) => (
          <Select key={i} label={`Player ${i + 1}`} value={picked[i] ?? ""} onChange={(v) => setSlot(i, v)} options={[["", i < picked.length ? "— remove —" : "— add —"], ...options.map((o) => [o, o] as [string, string])]} />
        ))}
        <Select label="First N games as a Raptor" value={n} onChange={(v) => p.set({ n: v })} options={[["41", "41"], ["82", "82"], ["164", "164"], ["246", "246"], ["328", "328"], ["410", "410"], ["9999", "All"]]} />
      </div>
      <p className="k muted" style={{ margin: "0 0 12px", fontSize: 11 }}>Same number of games for everyone, so it&apos;s a fair fight</p>
      <SortTable cols={cols} rows={sorted} sort="ppg" dir="desc" onSort={() => {}} highlight={(r) => r.full_name === picked[0]} />
    </>
  );
}

const METRIC_KEYS = ["ppg", "rpg", "apg", "spg", "bpg", "mpg", "ts_pct", "usg_pct", "fg3_pct", "gmsc", "pm"];

export default function StatsExplorer({ seasons }: { seasons: Season[] }) {
  const p = useParams();
  const tab = p.get("tab", "players");
  const chartThis = () => {
    if (tab === "players") { const m = p.get("sort", "ppg"); p.set({ tab: "chart", kind: "bar", metric: METRIC_KEYS.includes(m) ? m : "ppg" }); }
    else if (tab === "leaders") p.set({ tab: "chart", kind: "bar", src: "leaders" });
    else if (tab === "compare") p.set({ tab: "chart", kind: "compare" });
    else p.set({ tab: "chart", kind: "quadrant" });
    track("viz_chart_this", { from: tab });
  };
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); track("explorer_link_copied", { tab }); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };
  const mode = TABS.find((t) => t.id === tab)?.mode ?? "now";
  const current = seasons[0]?.season_id ?? "";
  const shareQs: Record<string, string> = {
    machine: machineQs(p, current), best: bestQs(p), progress: progressQs(p), jumps: jumpsQs(p), teams: teamsQs(p, 0), similar: similarQs(p, current), arcs: arcQs(p),
  };
  const tableTabs = ["players", "lineups", "leaders", "compare"];
  return (
    <div>
      <div className="modes row-fill" style={{ "--min": "220px" } as React.CSSProperties} role="tablist" aria-label="Stats Lab mode">
        {MODES.map((m) => (
          <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} className={mode === m.id ? "mode on" : "mode"} onClick={() => { p.set({ tab: m.first }); track("lab_mode", { mode: m.id }); }}>
            <b>{m.label}</b><span>{m.sub}</span>
          </button>
        ))}
      </div>
      {mode !== "chart" ? (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "18px 0 24px" }}>
          <div className="tabs" role="tablist" aria-label="Explorer">
            {TABS.filter((t) => t.mode === mode && (t.main || t.id === tab)).map((t) => (
              <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} className={tab === t.id ? "tab on" : "tab"} onClick={() => { p.set({ tab: t.id }); track("explorer_tab", { tab: t.id }); }}>{t.label}</button>
            ))}
            {TABS.some((t) => t.mode === mode && !t.main && t.id !== tab) ? (
              <label className="ctl" style={{ minWidth: 0 }}>
                <select value="" aria-label="More views" onChange={(e) => { if (e.target.value) { p.set({ tab: e.target.value }); track("explorer_tab", { tab: e.target.value }); } }}>
                  <option value="">More…</option>
                  {TABS.filter((t) => t.mode === mode && !t.main && t.id !== tab).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </label>
            ) : null}
          </div>
          <button type="button" className="btn btn-o" style={{ minHeight: 44, padding: "0 18px", fontSize: 14 }} onClick={share}>{copied ? "Link copied" : "Copy link to this view"}</button>
        </div>
      ) : <div style={{ height: 22 }} />}
      {tableTabs.includes(tab) ? (
        <div className="sharebar">
          <span className="k muted" style={{ fontSize: 11 }}>Make it shareable</span>
          <ShareActions qs={vizQuery(new URLSearchParams(p.sp.toString() + `&tab=${tab}`), "table")} label="table" compact />
          <button type="button" className="btn btn-o sm" onClick={chartThis}>✦ Chart this</button>
        </div>
      ) : shareQs[tab] ? (
        <div className="sharebar">
          <span className="k muted" style={{ fontSize: 11 }}>Make it shareable</span>
          <ShareActions qs={shareQs[tab]} label="image" compact />
        </div>
      ) : null}
      {tab === "machine" ? <TimeMachine p={p} current={current} /> : null}
      {tab === "best" ? <BestSeasons p={p} current={current} /> : null}
      {tab === "progress" ? <CareerProgress p={p} /> : null}
      {tab === "jumps" ? <BiggestJumps p={p} current={current} /> : null}
      {tab === "teams" ? <TeamHistory p={p} current={current} /> : null}
      {tab === "similar" ? <SimilarSeasons p={p} current={current} /> : null}
      {tab === "arcs" ? <CareerArcs p={p} /> : null}
      {tab === "gamelog" ? <GameLogs p={p} /> : null}
      {tab === "clutch" ? <Clutch p={p} current={current} /> : null}
      {tab === "chart" ? <ChartStudio p={p} sp={new URLSearchParams(p.sp.toString())} seasons={seasons} /> : null}
      {tab === "players" ? <Players seasons={seasons} p={p} /> : null}
      {tab === "lineups" ? <Lineups seasons={seasons} p={p} /> : null}
      {tab === "leaders" ? <Leaders p={p} /> : null}
      {tab === "compare" ? <Compare p={p} /> : null}
    </div>
  );
}
