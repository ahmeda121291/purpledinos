/* eslint-disable @typescript-eslint/no-explicit-any */
// Reply-to-grade. Fans reply to our Final or Grades Are Open post (or tag us) with grades like
// "Barnes A+, IQ A, CMB B+". We count those grades in the fan consensus and reply with their
// report card image. Only people who wrote to us get a reply, which keeps it within X's rules.
import crypto from "node:crypto";
import { xGet, xPost, xUploadImage } from "./x";
import { setting, setSetting } from "./feed";
import { getLatestGrades } from "./cards";
import { encodeMine } from "./myGrades";

const ME = "PurpleDinosTO";
const SITE = "https://www.purpledinos.ca";
const GRADES = ["A+", "A", "B+", "B", "C+", "C", "D", "F"];
const SALT = "pd-grades-v1";
const hash = (s: string) => crypto.createHash("sha256").update(SALT + s).digest("hex").slice(0, 40);
const READ = 0.005, USER_READ = 0.01, POST = 0.015;
// Nicknames fans actually use.
const NICK: Record<string, string> = {
  iq: "Immanuel Quickley", cmb: "Collin Murray-Boyles", tjd: "Trayce Jackson-Davis", rj: "RJ Barrett", jak: "Jakob Poeltl",
  scottie: "Scottie Barnes", scot: "Scottie Barnes", bones: "Jamal Shead", ja: "Ja'Kobe Walter", jakobe: "Ja'Kobe Walter", kawhi: "Kawhi Leonard",
};
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "'");

/** Every "<player> <grade>" pair in a post, matched against the players who played. */
export function parseGrades(text: string, rows: { player_id: number; full_name: string }[]) {
  const alias = new Map<string, number>();
  for (const r of rows) {
    const n = norm(r.full_name), parts = n.split(/\s+/);
    alias.set(n, r.player_id);
    alias.set(parts[parts.length - 1], r.player_id); // last name, e.g. barnes, murray-boyles
    for (const p of parts[parts.length - 1].split("-")) if (p.length > 3) alias.set(p, r.player_id); // boyles
    if (parts[0].length > 3) alias.set(parts[0], r.player_id); // first name, e.g. scottie
  }
  for (const [k, full] of Object.entries(NICK)) { const r = rows.find((x) => x.full_name === full); if (r) alias.set(k, r.player_id); }
  const names = [...alias.keys()].sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Grade must be a capital letter (or have a +) so "Barnes a monster" isn't an A.
  const re = new RegExp(`(?:^|[^a-z'])(${names.join("|")})\\s*[:=\\-–—]?\\s*([A-DF](?:\\+|-)?|[a-df]\\+)(?![a-z0-9])`, "gi");
  const out: Record<string, string> = {};
  const t = norm(text).replace(/@\w+/g, " ");
  const orig = text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/@\w+/g, " ");
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const raw = orig.slice(m.index, m.index + m[0].length).match(/([A-DFa-df](?:\+|-)?)\s*$/)?.[1] ?? "";
    if (!/^[A-DF]/.test(raw) && !raw.endsWith("+")) continue; // lowercase without a plus: probably a word
    let g = raw.toUpperCase();
    if (g.endsWith("-")) g = g.slice(0, -1); // we don't do minus grades: A- counts as A
    if (g === "D+") g = "D";
    const id = alias.get(m[1].toLowerCase());
    if (id && GRADES.includes(g)) out[String(id)] = g;
  }
  return out;
}

export async function runGradeReplies(db: any) {
  if ((await setting(db, "grade_replies", "live")) !== "live") return [];
  const out: string[] = [];
  const g = await getLatestGrades();
  if (!g) return out;
  const gid = g.game.game_id;
  const rows = (g.rows as any[]).filter((r) => r.lab !== "INC");
  if (!rows.length) return out;
  // The threads to read: our Final and Grades Are Open posts for this game, from the last 30 hours.
  const { data: posts } = await db.from("x_posts").select("x_post_id, post_type, posted_at").in("post_type", ["final", "gradesopen", "grades"]).eq("status", "posted").gte("posted_at", new Date(Date.now() - 30 * 3600000).toISOString());
  const convs = ((posts as any[]) ?? []).map((p) => p.x_post_id).filter(Boolean);
  if (!convs.length) return out; // only around a game: nothing to read the rest of the week
  const sinceKey = `grade_replies_since_${gid}`;
  const since = await setting(db, sinceKey, "");
  const scope = [...convs.map((id) => `conversation_id:${id}`), `(@${ME} (grade OR grades OR graded OR "report card"))`].join(" OR ");
  const params: Record<string, string> = { query: `(${scope}) -is:retweet -from:${ME}`, max_results: "25", "tweet.fields": "author_id,text,note_tweet,created_at", expansions: "author_id", "user.fields": "username" };
  const firstPost = Math.min(...((posts as any[]) ?? []).map((p) => Date.parse(p.posted_at)));
  if (since) params.since_id = since; else params.start_time = new Date(Math.max(firstPost, Date.now() - 30 * 3600000)).toISOString();
  const res = await xGet("/2/tweets/search/recent", params);
  const tweets = ((res.data as any[]) ?? []).reverse();
  const users = new Map(((res.includes?.users as any[]) ?? []).map((u) => [u.id, u]));
  await db.from("x_usage").insert({ kind: "fan_grade_reads", units: tweets.length, cost: tweets.length * READ + users.size * USER_READ });
  if (res.meta?.newest_id) await setSetting(db, sinceKey, res.meta.newest_id);
  const cap = Number(await setting(db, "grade_replies_cap", "40")) || 40;
  const { count: sentToday } = await db.from("x_usage").select("id", { count: "exact", head: true }).eq("kind", "fan_grade_reply").gte("at", new Date(Date.now() - 24 * 3600000).toISOString());
  let sent = sentToday ?? 0;
  for (const t of tweets) {
    const mine = parseGrades(t.note_tweet?.text ?? t.text, rows);
    const n = Object.keys(mine).length;
    if (n < 2) continue; // a real report card, not a passing mention
    const u: any = users.get(t.author_id);
    const voter = hash("x:" + t.author_id);
    // Their grades count, same as on the site (one vote per player per person).
    await db.from("fan_grades").upsert(Object.entries(mine).map(([player_id, grade]) => ({ game_id: gid, player_id: Number(player_id), grade, voter_hash: voter, ip_hash: hash("x"), created_at: new Date().toISOString() })), { onConflict: "game_id,player_id,voter_hash" });
    // One reply per person per game, and a daily cap.
    const key = `gradecard:${gid}:${t.author_id}`;
    if (sent >= cap || (await setting(db, "posting_mode", "preview")) !== "live") { out.push(`grades from @${u?.username}: ${n} counted`); continue; }
    // Claim the reply first (unique key), so two runs can never both answer.
    const { error: claimErr } = await db.from("x_posts").insert({ dedupe_key: key, post_type: "gradecard", status: "posting", payload: { handle: u?.username, grades: mine, tweet_id: t.id } });
    if (claimErr) { out.push(`grades from @${u?.username}: ${n} counted`); continue; }
    try {
      const v = encodeMine(mine);
      const img = await fetch(`${SITE}/api/grades/card/${gid}?v=${v}`, { cache: "no-store" });
      if (!img.ok) throw new Error(`card ${img.status}`);
      const media = await xUploadImage(await img.arrayBuffer());
      const order = (x: string) => GRADES.indexOf(x);
      const diffs = rows.filter((r) => mine[String(r.player_id)]).map((r) => ({ r, d: order(mine[String(r.player_id)]) - order(r.lab) }));
      const big = diffs.sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
      const last = (s: string) => s.split(" ").slice(-1)[0];
      const line = big && Math.abs(big.d) >= 2
        ? (big.d > 0 ? `Tougher on ${last(big.r.full_name)} than the Lab (${big.r.lab}).` : `Higher on ${last(big.r.full_name)} than the Lab (${big.r.lab}).`)
        : "Right in line with the Lab.";
      const p = await xPost(`Your report card 🦖 ${line}`, [media], t.id);
      await db.from("x_usage").insert({ kind: "fan_grade_reply", units: 1, cost: POST });
      await db.from("x_posts").update({ status: "posted", caption: `reply to @${u?.username}: ${line}`, x_post_id: p.id, posted_at: new Date().toISOString(), cost: POST }).eq("dedupe_key", key);
      sent++;
      out.push(`report card → @${u?.username} (${n} grades)`);
    } catch (e: any) {
      await db.from("x_posts").update({ status: "failed", error: String(e?.message ?? e).slice(0, 300) }).eq("dedupe_key", key);
      out.push(`report card for @${u?.username} failed: ${String(e?.message ?? e).slice(0, 80)}`);
    }
  }
  return out;
}
