import { createHash } from "node:crypto";
import { admin } from "@/lib/ingest";
import { setting } from "@/lib/feed";
import { answerQuestion, checkAnswer } from "@/lib/ask";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Ask from the website. Same lookups and checks as on X; 5 questions a day per visitor.
export async function POST(req: Request) {
  const db = admin();
  if ((await setting(db, "ask_mode", "live")) !== "live") return Response.json({ ok: false, error: "The Lab is closed right now." }, { status: 503 });
  const b = await req.json().catch(() => ({}));
  const question = String(b?.q ?? "").trim().slice(0, 280);
  if (question.length < 6) return Response.json({ ok: false, error: "Ask a full question." }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const who = `web:${createHash("sha256").update(ip + "pd-salt").digest("hex").slice(0, 12)}`;
  const day = new Date(Date.now() - 86400000).toISOString();
  const [{ count: mine }, { count: all }] = await Promise.all([
    db.from("lab_questions").select("id", { count: "exact", head: true }).eq("handle", who).gte("created_at", day),
    db.from("lab_questions").select("id", { count: "exact", head: true }).gte("created_at", day),
  ]);
  const cap = Number(await setting(db, "ask_daily_cap", "40")) || 40;
  if ((mine ?? 0) >= 5) return Response.json({ ok: false, error: "That's five questions today. The Lab needs a nap. Come back tomorrow." }, { status: 429 });
  if ((all ?? 0) >= cap * 2) return Response.json({ ok: false, error: "The Lab is slammed today. Try again tomorrow." }, { status: 429 });
  const { data: row } = await db.from("lab_questions").insert({ handle: who, question, status: "answering" }).select("id").single();
  try {
    const { answer, log } = await answerQuestion(db, question);
    const checked = checkAnswer(answer, log, question);
    await db.from("lab_questions").update({ status: checked ? "answered" : "unanswerable", answer: checked, tool_log: log, answered_at: new Date().toISOString() }).eq("id", row!.id);
    return Response.json(checked ? { ok: true, id: row!.id, ...checked } : { ok: false, error: "The Lab can't answer that from the box scores. Try a player, a stat line or a matchup." });
  } catch {
    await db.from("lab_questions").update({ status: "failed" }).eq("id", row!.id);
    return Response.json({ ok: false, error: "The Lab tripped over a cable. Try again." }, { status: 500 });
  }
}
