/* eslint-disable @typescript-eslint/no-explicit-any */
// Raptordle: one mystery Raptor a day, 8 guesses, stats-only clues. The answer never leaves
// the server: every guess is checked here, and each player (signed in or not) gets one board a day.
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { admin } from "./ingest";
import { getMember } from "./auth";

export const MAX = 8;
export const ANON_COOKIE = "pd_rd";
export const LAUNCH = "2026-12-01";

export type Col = { key: "debut" | "seasons" | "gp" | "ppg" | "rpg" | "apg"; label: string; close: number; fmt: (v: number) => string };
export const COLS: Col[] = [
  { key: "debut", label: "Debut", close: 2, fmt: (v) => `'${String(v).slice(2)}` },
  { key: "seasons", label: "Seasons", close: 1, fmt: (v) => String(v) },
  { key: "gp", label: "Games", close: 40, fmt: (v) => String(v) },
  { key: "ppg", label: "PPG", close: 2, fmt: (v) => Number(v).toFixed(1) },
  { key: "rpg", label: "RPG", close: 1.5, fmt: (v) => Number(v).toFixed(1) },
  { key: "apg", label: "APG", close: 1, fmt: (v) => Number(v).toFixed(1) },
];

export type Cell = { v: string; hit: "exact" | "close" | "miss"; dir: "up" | "down" | null };
export type Row = { player_id: number; name: string; cells: Cell[]; correct: boolean };

export const etToday = (t = Date.now()) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });

export function compare(g: any, a: any): Row {
  const cells = COLS.map((c) => {
    const gv = Number(g[c.key]), av = Number(a[c.key]);
    const diff = av - gv;
    const exact = Math.abs(diff) < 0.05;
    return { v: c.fmt(gv), hit: exact ? "exact" : Math.abs(diff) <= c.close ? "close" : "miss", dir: exact ? null : diff > 0 ? "up" : "down" } as Cell;
  });
  return { player_id: Number(g.player_id), name: g.full_name, cells, correct: Number(g.player_id) === Number(a.player_id) };
}

export const points = (solved: boolean, n: number) => (solved ? Math.max(1, MAX + 1 - n) : 0);

export function shareText(no: number, rows: Row[], solved: boolean) {
  const grid = rows.map((r) => r.cells.map((c) => (c.hit === "exact" ? "🟩" : c.hit === "close" ? "🟨" : "⬜")).join("")).join("\n");
  return `Raptordle #${no} · ${solved ? rows.length : "X"}/${MAX} 🦖\n${grid}`;
}

// Who is playing: a signed-in member, or an anonymous browser (cookie set on first guess).
export async function whoAmI() {
  const m: any = await getMember();
  const anon = (await cookies()).get(ANON_COOKIE)?.value ?? null;
  return { member: m, anon, key: m ? `m:${m.x_user_id}` : anon ? `a:${anon}` : null };
}
export const newAnon = () => randomBytes(16).toString("hex");

async function puzzle(db: any, day: string) {
  const { data } = await db.from("raptordle_days").select("day, puzzle_no, player_id").eq("day", day).maybeSingle();
  if (!data) return null;
  const { data: a } = await db.from("raptordle_players").select("*").eq("player_id", data.player_id).maybeSingle();
  return { day: data.day as string, no: Number(data.puzzle_no), answer: a };
}

async function rowsFor(db: any, ids: number[], answer: any) {
  if (!ids.length) return [];
  const { data } = await db.from("raptordle_players").select("*").in("player_id", ids);
  const by = new Map(((data as any[]) ?? []).map((p) => [Number(p.player_id), p]));
  return ids.map((id) => compare(by.get(Number(id)), answer));
}

// Signing in after playing: today's anonymous board becomes the member's (if they don't have one).
export async function adoptAnon(db: any, member: any, anon: string | null, day = etToday()) {
  if (!member || !anon) return;
  const { data: mine } = await db.from("raptordle_plays").select("day").eq("day", day).eq("player_key", `m:${member.x_user_id}`).maybeSingle();
  if (mine) return;
  await db.from("raptordle_plays").update({ player_key: `m:${member.x_user_id}`, member_id: member.x_user_id }).eq("day", day).eq("player_key", `a:${anon}`);
}

export async function getState(key: string | null, member: any, day = etToday()) {
  const db = admin();
  const p = await puzzle(db, day);
  if (!p) return null;
  const { data: play } = key ? await db.from("raptordle_plays").select("*").eq("day", day).eq("player_key", key).maybeSingle() : { data: null };
  const ids = ((play?.guesses as number[]) ?? []).map(Number);
  const rows = await rowsFor(db, ids, p.answer);
  const done = Boolean(play?.solved) || ids.length >= MAX;
  const today = done ? await todayStats(db, day).catch(() => null) : null;
  return {
    no: p.no, day: p.day, max: MAX, cols: COLS.map((c) => ({ key: c.key, label: c.label })), rows, done, solved: Boolean(play?.solved),
    answer: done ? { name: p.answer.full_name, ...Object.fromEntries(COLS.map((c) => [c.key, c.fmt(Number(p.answer[c.key]))])) } : null,
    share: done ? shareText(p.no, rows, Boolean(play?.solved)) : null,
    today: today ? { played: today.played, solved: today.solved, avg: today.avg } : null,
    signedIn: Boolean(member), name: member ? (member.kind === "email" ? member.display_name : `@${member.handle}`) : null, tagOk: Boolean(member?.tag_ok), kind: member?.kind ?? null,
  };
}

export async function makeGuess(key: string, member: any, playerId: number, day = etToday()) {
  const db = admin();
  const p = await puzzle(db, day);
  if (!p) return { error: "No puzzle today." };
  const { data: g } = await db.from("raptordle_players").select("player_id").eq("player_id", playerId).maybeSingle();
  if (!g) return { error: "Pick a Raptor from the list." };
  const { data: play } = await db.from("raptordle_plays").select("*").eq("day", day).eq("player_key", key).maybeSingle();
  const ids: number[] = ((play?.guesses as number[]) ?? []).map(Number);
  if (play?.solved || ids.length >= MAX) return { error: "Today's board is done. Come back tomorrow." };
  if (ids.includes(playerId)) return { error: "Already guessed." };
  ids.push(playerId);
  const solved = playerId === Number(p.answer.player_id);
  const finished = solved || ids.length >= MAX;
  const row = { day, player_key: key, member_id: member?.x_user_id ?? null, guesses: ids, solved, finished_at: finished ? new Date().toISOString() : null };
  // Guarded write: only if the board still has the guesses we read (a double tap can't add two).
  if (play) {
    const { data: upd } = await db.from("raptordle_plays").update(row).eq("day", day).eq("player_key", key).eq("guesses", `{${(play.guesses as number[]).join(",")}}`).select("day");
    if (!upd?.length) return { error: "Try that again." };
  } else {
    const { error } = await db.from("raptordle_plays").insert(row);
    if (error) return { error: "Try that again." };
  }
  return { ok: true };
}

export async function getBoards(member: any) {
  const db = admin();
  const today = etToday();
  // Week runs Monday to Sunday, Toronto time.
  const d = new Date(`${today}T12:00:00Z`);
  const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
  const [{ data: week }, { data: season }] = await Promise.all([
    db.rpc("raptordle_board", { p_from: monday, p_to: today, p_limit: 10 }),
    db.rpc("raptordle_board", { p_from: LAUNCH, p_to: today, p_limit: 10 }),
  ]);
  let me: any = null;
  if (member) {
    const { data } = await db.rpc("raptordle_me", { p_member: member.x_user_id, p_week_from: monday, p_today: today });
    me = (data as any[])?.[0] ?? null;
  }
  return { week: week ?? [], season: season ?? [], me, weekOf: monday };
}

// Display names for email players: shown on a public board, so short, plain and clean.
const BAD = /(f+u+c*k|sh[i1]t|b[i1]tch|c[u*]nt|d[i1]ck|p[u*]ssy|asshole|bastard|retard|f[a@]g|n[i1]gg|whore|slut|nazi|hitler)/i;
export function cleanName(raw: string) {
  const n = String(raw ?? "").normalize("NFKC").replace(/[^\p{L}\p{N} _.\-']/gu, "").replace(/\s+/g, " ").trim().slice(0, 20);
  if (n.length < 2) return { error: "Pick a name with at least 2 letters." };
  if (BAD.test(n.replace(/[\s_.\-']/g, ""))) return { error: "Pick a different name." };
  if (/^@|purple ?dinos|raptors?$/i.test(n)) return { error: "Pick a different name." };
  return { name: n };
}

const addDays = (day: string, n: number) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Only people who opted in get tagged on X, ever.
const taggable = async (db: any, ids: string[]) => {
  if (!ids.length) return new Map<string, string>();
  const { data } = await db.from("members").select("x_user_id, handle").in("x_user_id", ids).eq("kind", "x").eq("tag_ok", true);
  return new Map(((data as any[]) ?? []).map((m) => [m.x_user_id as string, m.handle as string]));
};

// The morning post: today's number, yesterday's answer and how people did.
export async function dailyRecap(db: any, today = etToday()) {
  if (today < addDays(LAUNCH, -1)) return null; // #0 (the day before launch) renders as a launch card, for checking
  const yday = addDays(today, -1);
  const { data: t } = await db.from("raptordle_days").select("puzzle_no").eq("day", today).maybeSingle();
  if (!t) return null;
  const launch = yday < LAUNCH;
  let y: any = null;
  if (!launch) {
    const { data: yd } = await db.from("raptordle_days").select("puzzle_no, player_id").eq("day", yday).maybeSingle();
    const { data: ans } = yd ? await db.from("raptordle_players").select("full_name").eq("player_id", yd.player_id).maybeSingle() : { data: null };
    const { data: plays } = await db.from("raptordle_plays").select("member_id, guesses, solved, finished_at").eq("day", yday).not("finished_at", "is", null);
    const ps = (plays as any[]) ?? [];
    const dist = Array.from({ length: MAX }, (_, i) => ps.filter((p) => p.solved && p.guesses.length === i + 1).length);
    const best = ps.filter((p) => p.solved && p.member_id).sort((a, b) => a.guesses.length - b.guesses.length || Date.parse(a.finished_at) - Date.parse(b.finished_at));
    const tags = await taggable(db, best.map((p) => p.member_id));
    const fastest = best.length ? best[0].guesses.length : null;
    const shout = best.filter((p) => p.guesses.length === fastest && tags.has(p.member_id)).slice(0, 3).map((p) => `@${tags.get(p.member_id)}`);
    y = { no: yd?.puzzle_no, answer: ans?.full_name ?? null, played: ps.length, solved: ps.filter((p) => p.solved).length, dist, fastest, shout };
  }
  return { no: Number(t.puzzle_no), launch, y };
}

// Monday: last week's top five.
export async function lastWeekBoard(db: any, today = etToday()) {
  const d = new Date(`${today}T12:00:00Z`);
  const monday = addDays(today, -((d.getUTCDay() + 6) % 7));
  const from = addDays(monday, -7), to = addDays(monday, -1);
  if (to < LAUNCH) return null;
  const { data } = await db.rpc("raptordle_board", { p_from: from, p_to: to, p_limit: 5 });
  const rows = (data as any[]) ?? [];
  if (rows.length < 5) return null; // matches SHOW_BOARD_FROM: no leaders post for a near-empty board
  const tags = await taggable(db, rows.map((r) => r.member_id));
  return { from, to, rows: rows.map((r) => ({ rank: Number(r.rank), name: r.name, points: Number(r.points), solved: Number(r.solved), played: Number(r.played), avg: r.avg_guesses, tag: tags.get(r.member_id) ?? null })) };
}

// For the homepage: today's puzzle number and how people are doing (no answer, ever).
export async function todayStats(db: any, day = etToday()) {
  const { data: t } = await db.from("raptordle_days").select("puzzle_no").eq("day", day).maybeSingle();
  if (!t) return null;
  const { data: plays } = await db.from("raptordle_plays").select("solved, guesses, finished_at").eq("day", day).not("finished_at", "is", null);
  const ps = (plays as any[]) ?? [];
  const solved = ps.filter((p) => p.solved);
  return { no: Number(t.puzzle_no), played: ps.length, solved: solved.length, avg: solved.length ? Math.round((solved.reduce((a, p) => a + p.guesses.length, 0) / solved.length) * 10) / 10 : null };
}
