import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import EngageCard from "@/components/EngageCard";
import { admin } from "@/lib/ingest";
import { getMember, isAdmin, authConfigured } from "@/lib/auth";
import { candidates, currentWindow, todayLog } from "@/lib/engage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Engage · Purple Dinos", robots: { index: false, follow: false } };

export default async function Engage() {
  const me = await getMember();
  const ok = await isAdmin(me);
  if (!ok) {
    return (
      <div>
        <Header active="none" />
        <main className="wrap" style={{ paddingTop: 64, paddingBottom: 40 }}>
          <div className="k gold" style={{ marginBottom: 12 }}>Team only</div>
          <h1 className="h2">Engage</h1>
          <p className="soft">{me ? `@${me.handle} isn't on the team list.` : "Sign in with the team's X account."}</p>
          {!me && authConfigured() ? <a className="btn btn-g" href="/api/auth/x/login?next=/cards/engage">Sign in with X</a> : null}
        </main>
        <Footer />
      </div>
    );
  }
  const db = admin();
  const w = await currentWindow();
  const [cands, log] = await Promise.all([candidates(db, w.mode), todayLog(db)]);
  const replyLeft = log.replies < w.caps.reply, quoteLeft = log.quotes < w.caps.quote;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="none" />
      <main className="wrap" style={{ paddingTop: 64, paddingBottom: 40, maxWidth: 760 }}>
        <div className="k gold" style={{ marginBottom: 12 }}>Team only · nothing here posts by itself</div>
        <h1 className="h2" style={{ marginBottom: 12 }}>Engage</h1>
        <div className="glass" style={{ padding: "16px 20px", margin: "0 0 16px", border: "1px solid #E5484D" }}>
          <b>Check which account X opens in.</b> The buttons open X in this browser. If it shows your personal account, switch to @PurpleDinosTO before you press post. Your personal X never posts from here.
        </div>
        <div className="glass" style={{ padding: "16px 20px", marginBottom: 28, display: "grid", gap: 6 }}>
          <div><b>{w.label}</b> <span className="muted">· {w.advice}</span></div>
          <div className="mono" style={{ fontSize: 13 }}>
            Today: {log.replies} of {w.caps.reply} replies · {log.quotes} of {w.caps.quote} quote posts · max {w.caps.perAccount} per account
          </div>
        </div>
        <div style={{ display: "grid", gap: 16 }}>
          {cands.length ? cands.map((c) => (
            <EngageCard key={c.id} id={c.id} source={c.source} handle={c.handle} text={c.text} ageMin={c.ageMin} replies={c.replies} likes={c.likes}
              replyLeft={replyLeft} quoteLeft={quoteLeft} accountLeft={(log.perAccount[c.handle.toLowerCase()] ?? 0) < w.caps.perAccount} />
          )) : <p className="soft">Nothing fresh from the team, league or media accounts right now.</p>}
        </div>
        {log.rows.length ? (
          <>
            <h2 style={{ fontSize: 20, marginTop: 40 }}>Posted today</h2>
            <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
              {log.rows.map((r) => (
                <div key={`${r.post_id}${r.posted_at}`} style={{ fontSize: 14 }}>
                  <span className="gold mono">{r.kind} · @{r.handle}</span> <span className="soft">{r.text}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
