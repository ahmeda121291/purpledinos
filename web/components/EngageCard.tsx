"use client";
import { useState } from "react";
import { lintDraft } from "@/lib/engageLint";

type Draft = { format: string; kind: "reply" | "quote"; text: string };
type Props = {
  id: string; source: string; handle: string; text: string; ageMin: number; replies: number; likes: number;
  quoteLeft: boolean; replyLeft: boolean; accountLeft: boolean;
};

const age = (m: number) => (m < 60 ? `${m} min` : `${Math.round(m / 60)} h`);
const FORMAT: Record<string, string> = {
  number_they_missed: "The number they missed", agree_and_extend: "Agree, then go further", polite_disagreement: "Polite disagreement",
  honest_reaction: "Honest reaction", specific_question: "Specific question",
  push_back: "Push back", go_further: "Go further", the_comparison: "The comparison", the_tension: "The tension", his_call: "Ask for his call",
};

export default function EngageCard(p: Props) {
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const postUrl = `https://x.com/${p.handle}/status/${p.id}`;

  const draft = async () => {
    setBusy(true); setErr("");
    const r = await fetch("/api/admin/engage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "draft", id: p.id, source: p.source }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok || !j.drafts) return setErr(j.error ?? "Drafting failed. Try again.");
    if (!j.drafts.length) return setErr("Every draft failed the checks (made-up number or a banned pattern). Write this one yourself or skip it.");
    setDrafts(j.drafts);
  };
  const log = async (kind: "reply" | "quote", text: string) => {
    const r = await fetch("/api/admin/engage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "log", id: p.id, handle: p.handle, kind, text }) });
    setDone(r.ok ? kind : "");
    if (!r.ok) setErr("Didn't log. Try again.");
  };

  if (done) return <article className="glass" style={{ padding: 16, opacity: 0.6 }}><span className="k gold">Logged as posted ({done}) · @{p.handle}</span></article>;
  return (
    <article className="glass" style={{ padding: 18, display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
        <a href={postUrl} target="_blank" rel="noopener" className="gold mono">@{p.handle}</a>
        <span className="muted mono">{age(p.ageMin)} old · {p.replies} replies · {p.likes} likes{p.accountLeft ? "" : " · account cap reached today"}</span>
      </div>
      <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{p.text}</p>
      {!drafts ? (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-o" disabled={busy || !p.accountLeft} onClick={draft} style={{ cursor: "pointer", fontFamily: "inherit" }}>{busy ? "Drafting…" : "Draft 3 options"}</button>
          <a className="muted" href={postUrl} target="_blank" rel="noopener" style={{ fontSize: 13 }}>Open the post</a>
        </div>
      ) : drafts.map((d, i) => <DraftBox key={i} d={d} id={p.id} postUrl={postUrl} replyLeft={p.replyLeft} quoteLeft={p.quoteLeft} onPosted={log} />)}
      {err ? <p className="muted" style={{ margin: 0, fontSize: 13, color: "#E5484D" }}>{err}</p> : null}
    </article>
  );
}

function DraftBox({ d, id, postUrl, replyLeft, quoteLeft, onPosted }: { d: Draft; id: string; postUrl: string; replyLeft: boolean; quoteLeft: boolean; onPosted: (k: "reply" | "quote", t: string) => void }) {
  const [text, setText] = useState(d.text);
  const [opened, setOpened] = useState<"" | "reply" | "quote">("");
  const lint = lintDraft(text);
  const edited = text.trim() !== d.text.trim();
  const blocked = lint.block.length > 0;
  const replyHref = `https://x.com/intent/post?in_reply_to=${id}&text=${encodeURIComponent(text)}`;
  const quoteHref = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(postUrl)}`;
  return (
    <div style={{ borderTop: "1px solid rgba(255,255,255,.08)", paddingTop: 10, display: "grid", gap: 6 }}>
      <div className="k muted" style={{ fontSize: 11 }}>{FORMAT[d.format] ?? d.format} · suggested as {d.kind}</div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} style={{ width: "100%", background: "#000", color: "#E7E9EA", border: "1px solid #2F3336", borderRadius: 10, padding: 10, fontFamily: "inherit", fontSize: 15 }} />
      {[...lint.block.map((m) => ({ m, bad: true })), ...lint.warn.map((m) => ({ m, bad: false }))].map((x) => (
        <span key={x.m} style={{ fontSize: 12, color: x.bad ? "#E5484D" : "#D9B878" }}>{x.bad ? "Blocked: " : "Check: "}{x.m}</span>
      ))}
      {!edited ? <span className="muted" style={{ fontSize: 12 }}>Change at least a word before posting. Your edit is what keeps it human.</span> : null}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <a className={`btn ${blocked || !edited || !replyLeft ? "btn-o" : "btn-g"}`} aria-disabled={blocked || !edited || !replyLeft}
          href={blocked || !edited || !replyLeft ? undefined : replyHref} target="_blank" rel="noopener" onClick={() => setOpened("reply")}
          style={{ pointerEvents: blocked || !edited || !replyLeft ? "none" : "auto", opacity: blocked || !edited || !replyLeft ? 0.5 : 1 }}>Reply on X</a>
        <a className="btn btn-o" aria-disabled={blocked || !edited || !quoteLeft}
          href={blocked || !edited || !quoteLeft ? undefined : quoteHref} target="_blank" rel="noopener" onClick={() => setOpened("quote")}
          style={{ pointerEvents: blocked || !edited || !quoteLeft ? "none" : "auto", opacity: blocked || !edited || !quoteLeft ? 0.5 : 1 }}>Quote on X</a>
        {opened ? <button type="button" className="btn btn-o" onClick={() => onPosted(opened, text)} style={{ cursor: "pointer", fontFamily: "inherit" }}>I posted the {opened}</button> : null}
      </div>
    </div>
  );
}
