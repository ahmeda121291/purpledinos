/* eslint-disable @typescript-eslint/no-explicit-any */
// Take of the day: one strong, number-backed opinion a day. Instagram gets it at noon,
// Facebook gets a differently worded version (with a link) at 5 PM.
//
// Rotation: a sourced trade report beats everything (when one exists and hasn't been used);
// otherwise even days are the Vibe Index, odd days a hot stat from the last five games.
// Rumors: only a post from one of our tracked writers that Claude judges to be a sourced
// report (not a wish, not a trade-machine idea). We credit the writer by name and never add
// to what they reported.
//
// Every number Claude writes must appear in the facts it was given; otherwise we use a plain
// template instead. No key, no model reply: the template still posts.
import { setting } from "../feed";
import { db as anon } from "../supabase";
import { logClaude } from "@/lib/aiUsage";

export type TakeKind = "vibe" | "stat" | "rumor";
export type Take = {
  kind: TakeKind; date: string; facts: any;
  ig: { headline: string; big: string; bigLabel: string; take: string; caption: string };
  fb: { headline: string; big: string; bigLabel: string; take: string; caption: string; question?: string | null };
  credit?: string | null; path: string;
};

const LABEL: Record<TakeKind, string> = { vibe: "Vibe Index", stat: "Hot stat", rumor: "Trade talk" };
export const takeLabel = (k: TakeKind) => LABEL[k];

// ---------- Facts ----------
async function vibeFacts() {
  const { data } = await anon.from("v_vibes").select("check_date, reading, score, label, summary, emoji, themes, hot, cold").order("check_date", { ascending: false }).limit(4);
  const rows = ((data as any[]) ?? []).filter((r) => r.score != null);
  if (!rows.length) return null;
  const [now, ...prev] = rows;
  const week = prev.find((r) => r.check_date <= new Date(Date.parse(now.check_date) - 2 * 86400000).toISOString().slice(0, 10)) ?? prev[0] ?? null;
  const { data: season } = await anon.from("seasons").select("wins, losses").order("season_id", { ascending: false }).limit(1).maybeSingle();
  return { score: now.score, label: now.label, emoji: now.emoji ?? null, themes: (now.themes ?? []).slice(0, 3), hot: now.hot ?? null, cold: now.cold ?? null, summary: now.summary, date: now.check_date, record: season ? `${(season as any).wins}-${(season as any).losses}` : null, earlier: week ? { score: week.score, date: week.check_date } : null };
}

async function statFacts() {
  const { data } = await anon.rpc("trend_report");
  const rows = ((data as any[]) ?? []).filter((r) => Number(r.gp) >= 8 && Number(r.mpg) >= 15);
  if (!rows.length) return null;
  const r = [...rows].sort((a, b) => Math.abs(Number(b.ts_delta)) - Math.abs(Number(a.ts_delta)))[0];
  return { player: r.full_name, ts_last5: r.ts_last5, ts_season: r.ts_season, ts_change: r.ts_delta, usage_last5: r.usg_last5, usage_season: r.usg_season, mpg: r.mpg, games: r.gp };
}

const RUMOR = /\b(trade|traded|dealing|deal for|interest(ed)? in|talks|sources?|league sources|exploring|inquir|shopping|on the block|available)\b/i;
async function rumorCandidates(adminDb: any) {
  const since = new Date(Date.now() - 36 * 3600000).toISOString();
  const { data: writers } = await adminDb.from("feed_accounts").select("handle").eq("lane", "writers").eq("active", true);
  const hs = ((writers as any[]) ?? []).map((w) => w.handle);
  if (!hs.length) return [];
  const { data } = await adminDb.from("feed_posts").select("id, handle, text, created_at").in("handle", hs).gte("created_at", since).order("created_at", { ascending: false }).limit(200);
  const { data: used } = await adminDb.from("social_posts").select("payload").eq("kind", "ig_take").gte("created_at", new Date(Date.now() - 14 * 86400000).toISOString());
  const usedIds = new Set(((used as any[]) ?? []).map((u) => u.payload?.facts?.post_id).filter(Boolean));
  return ((data as any[]) ?? []).filter((p) => RUMOR.test(p.text) && !usedIds.has(p.id)).slice(0, 12).map((p) => ({ post_id: p.id, writer: p.handle, text: String(p.text).slice(0, 600), at: p.created_at }));
}

// ---------- Claude ----------
const VOICE = `You write the Purple Dinos "take of the day" about the Toronto Raptors: one strong opinion, backed by one number.
Voice: a sharp, plain-spoken Toronto sports columnist. Confident and specific. No slang, no hype words ("insane", "cooking", "elite" as filler), no ALL CAPS, no exclamation marks, no emojis, no hashtags, no @handles.
Rules:
- Use ONLY numbers that appear in FACTS. Never invent a stat, a record, a quote or a source.
- The take is an opinion a reasonable fan could disagree with, not a summary.
- Write two different versions: one for Instagram (punchy, ends with a question fans can answer in the comments) and one for Facebook (slightly longer, one more sentence of reasoning). They must not share sentences.
- fb_question: one specific question for Facebook readers about this take, at most 15 words, that a fan can answer in a sentence (e.g. "Is this his real level or a hot week?"). Never ask people to comment, like, share or tag anyone.
- For a RUMOR: first decide if the post is a sourced report (the writer says they or a named outlet heard or reported it). Opinions, wishes and trade-machine ideas are NOT reports: set is_report false. If it is a report, say plainly who reported it ("Reported by WRITER"), never add details they didn't give, and make the take about whether it makes sense for Toronto.
- headline: at most 8 words. big: one number from FACTS, as written there or rounded. big_label: at most 6 words saying what the number is.`;

const TOOL = {
  name: "write_take", description: "Publish the take.",
  input_schema: { type: "object", properties: {
    is_report: { type: "boolean", description: "RUMOR only: true if the post is a sourced report" },
    rumor_post_id: { type: "string", description: "RUMOR only: the post_id you used" },
    ig_headline: { type: "string" }, ig_big: { type: "string" }, ig_big_label: { type: "string" }, ig_take: { type: "string" },
    fb_headline: { type: "string" }, fb_big: { type: "string" }, fb_big_label: { type: "string" }, fb_take: { type: "string" },
    fb_question: { type: "string", description: "One question for Facebook readers, at most 15 words" },
  }, required: ["ig_headline", "ig_big", "ig_big_label", "ig_take", "fb_headline", "fb_big", "fb_big_label", "fb_take"] },
};

async function claude(model: string, user: string) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model, max_tokens: 8000, system: VOICE, tools: [TOOL], tool_choice: { type: "auto" }, messages: [{ role: "user", content: `${user}\n\nPublish your answer by calling write_take.` }] }),
    signal: AbortSignal.timeout(60000),
  });
  const b: any = await res.json().catch(() => ({}));
  await logClaude("take_of_the_day", b);
  if (!res.ok) console.log(`[take] Claude ${res.status}: ${JSON.stringify(b).slice(0, 200)}`);
  return (b.content ?? []).find((c: any) => c.type === "tool_use")?.input ?? null;
}

const nums = (x: string) => (String(x).match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)));
const allowed = (facts: any) => { const s = new Set(nums(JSON.stringify(facts))); for (const n of [...s]) { s.add(String(Math.round(Number(n)))); s.add(String(Math.round(Number(n) * 10) / 10)); } return s; };
const clean = (s: any, max = 400) => String(s ?? "").replace(/@\w+/g, "").replace(/#\w+/g, "").replace(/!/g, ".").replace(/\s+/g, " ").trim().slice(0, max);
const ok = (s: string, set: Set<string>) => nums(s).every((n) => set.has(n));
// The Facebook question (engage_mode): a real question, short, no comment/like/share bait, numbers from the facts only.
const BAIT = /\b(comment|like|share|tag|drop|type|let us know|sound off)\b/i;
const question = (q: any, set: Set<string>) => { const s = clean(q, 140); return s.endsWith("?") && s.split(" ").length <= 18 && !BAIT.test(s) && ok(s, set) ? s : null; };

// ---------- Plain templates (no model, or the model broke a rule) ----------
function template(kind: TakeKind, f: any) {
  if (kind === "vibe") {
    const dir = f.earlier ? (f.score > f.earlier.score ? "up" : f.score < f.earlier.score ? "down" : "flat") : null;
    const ig = `The fanbase reads ${f.score} out of 100 today: ${String(f.label).toLowerCase()}. ${dir && dir !== "flat" ? `That's ${dir} from ${f.earlier.score}. ` : ""}Is that too high or too low?`;
    const fb = `The Vibe Index, our daily read of Raptors fans online, sits at ${f.score} out of 100. ${f.summary}`;
    return { igH: "Where the fanbase is today", fbH: "The Vibe Index today", big: String(f.score), bigLabel: "out of 100", ig, fb, fbQ: "Does that match how you feel about this team right now?" };
  }
  const up = Number(f.ts_change) >= 0;
  const ig = `${f.player} is shooting ${f.ts_last5}% true shooting over his last five, against ${f.ts_season}% for the season. ${up ? "Real or a hot week?" : "Slump or a trend?"}`;
  const fb = `${f.player}'s true shooting over the last five games is ${f.ts_last5}%, ${up ? "up" : "down"} from ${f.ts_season}% on the season, on ${f.usage_last5}% usage.`;
  return { igH: `${f.player.split(" ").slice(-1)[0]}'s last five`, fbH: `${f.player}, last five games`, big: `${f.ts_last5}%`, bigLabel: "true shooting, last 5 games", ig, fb, fbQ: up ? "Is this his real level or a hot week?" : "Slump or a sign of something bigger?" };
}

export async function buildTake(adminDb: any, date: string): Promise<Take | null> {
  const model = await setting(adminDb, "fan_model", "claude-fable-5-2").catch(() => "claude-fable-5-2");
  // 1) A sourced report from a tracked writer.
  const cands = await rumorCandidates(adminDb).catch(() => []);
  if (cands.length) {
    const out = await claude(model, `TYPE: RUMOR\nFACTS (posts from Raptors writers in the last 36 hours, newest first):\n${JSON.stringify(cands)}\n\nPick the single strongest sourced report about the Raptors, if any.`).catch(() => null);
    const post = out?.is_report ? cands.find((c) => c.post_id === out.rumor_post_id) : null;
    if (post) {
      const facts = { ...post };
      const set = allowed(facts);
      const fields = [out.ig_headline, out.ig_take, out.fb_headline, out.fb_take, out.ig_big, out.fb_big];
      if (fields.every((x) => ok(String(x ?? ""), set))) {
        const credit = `Reported by ${post.writer} on X`;
        return finish("rumor", date, facts, {
          igH: clean(out.ig_headline, 80), fbH: clean(out.fb_headline, 80), big: clean(out.ig_big, 12), bigLabel: clean(out.ig_big_label, 50),
          fbBig: clean(out.fb_big, 12), fbBigLabel: clean(out.fb_big_label, 50), ig: clean(out.ig_take), fb: clean(out.fb_take, 500),
          fbQ: question(out.fb_question, set) ?? "Does that make sense for Toronto?",
        }, credit);
      }
    }
  }
  // 2) Vibe Index on even days, hot stat on odd days (falling back to the other).
  const even = Math.floor(Date.parse(date + "T12:00:00Z") / 86400000) % 2 === 0;
  const order: TakeKind[] = even ? ["vibe", "stat"] : ["stat", "vibe"];
  for (const kind of order) {
    const facts = kind === "vibe" ? await vibeFacts().catch(() => null) : await statFacts().catch(() => null);
    if (!facts) continue;
    const t = template(kind, facts);
    const out = await claude(model, `TYPE: ${kind === "vibe" ? "VIBE INDEX (our daily 0-100 read of Raptors fans online)" : "HOT STAT (a player's last five games against his season)"}\nFACTS:\n${JSON.stringify(facts)}`).catch(() => null);
    const set = allowed(facts);
    const good = out && [out.ig_headline, out.ig_take, out.fb_headline, out.fb_take, out.ig_big, out.fb_big].every((x) => ok(String(x ?? ""), set));
    return finish(kind, date, facts, good ? {
      igH: clean(out.ig_headline, 80), fbH: clean(out.fb_headline, 80), big: clean(out.ig_big, 12), bigLabel: clean(out.ig_big_label, 50),
      fbBig: clean(out.fb_big, 12), fbBigLabel: clean(out.fb_big_label, 50), ig: clean(out.ig_take), fb: clean(out.fb_take, 500),
      fbQ: question(out.fb_question, set) ?? t.fbQ,
    } : { ...t, fbBig: t.big, fbBigLabel: t.bigLabel }, null);
  }
  return null;
}

const PATH: Record<TakeKind, string> = { vibe: "/", stat: "/stats-lab", rumor: "/feed" };
function finish(kind: TakeKind, date: string, facts: any, w: any, credit: string | null): Take {
  return {
    kind, date, facts, credit, path: PATH[kind],
    ig: { headline: w.igH, big: w.big, bigLabel: w.bigLabel, take: w.ig, caption: "" },
    fb: { headline: w.fbH, big: w.fbBig ?? w.big, bigLabel: w.fbBigLabel ?? w.bigLabel, take: w.fb, caption: "", question: w.fbQ ?? null },
  };
}
