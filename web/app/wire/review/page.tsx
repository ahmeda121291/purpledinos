/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import WireDecide from "@/components/WireDecide";
import { admin } from "@/lib/ingest";
import { getMember, isAdmin, authConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wire review · Purple Dinos", robots: { index: false, follow: false } };

export default async function WireReview() {
  const me = await getMember();
  const ok = await isAdmin(me);
  const db = admin();
  const { data: rows } = ok ? await db.from("wire_applications").select("*").eq("pending_feature", true).order("created_at") : { data: [] };
  const { data: recent } = ok ? await db.from("wire_applications").select("handle, status, reason, reviewed_at").not("reviewed_at", "is", null).order("reviewed_at", { ascending: false }).limit(15) : { data: [] };
  return (
    <div>
      <Header active="none" />
      <main className="wrap" style={{ paddingTop: 64, paddingBottom: 40 }}>
        <div className="k gold" style={{ marginBottom: 12 }}>Team only</div>
        <h1 className="h2">Wire <span className="se" style={{ fontSize: "1.1em" }}>review</span></h1>
        {!ok ? (
          <div style={{ marginTop: 20 }}>
            <p className="soft">{me ? `@${me.handle} isn't on the team list.` : "Sign in with the team's X account to review applications."}</p>
            {!me && authConfigured() ? <a className="btn btn-g" href="/api/auth/x/login?next=/wire/review">Sign in with X</a> : null}
            {!authConfigured() ? <p className="muted" style={{ fontSize: 14 }}>Sign in with X isn&apos;t switched on yet.</p> : null}
          </div>
        ) : (
          <>
            <p className="soft" style={{ maxWidth: "40em" }}>These accounts passed the Lab&apos;s review and are already Community. Featuring one means @PurpleDinosTO can repost them.</p>
            <div style={{ display: "grid", gap: 16, marginTop: 24 }}>
              {((rows as any[]) ?? []).length ? (rows as any[]).map((r) => (
                <article key={r.id} className="glass" style={{ padding: 22, display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
                  {r.avatar_url ? <img src={r.avatar_url} alt="" width={56} height={56} style={{ borderRadius: "50%" }} /> : null}
                  <div style={{ flex: "1 1 260px" }}>
                    <a href={`https://x.com/${r.display_handle ?? r.handle}`} target="_blank" rel="noopener" className="gold mono">@{r.display_handle ?? r.handle}</a>
                    <span className="muted mono" style={{ fontSize: 12 }}> · {r.followers ?? 0} followers · {r.stats?.per_week ?? "?"} Raptors posts/wk</span>
                    <p style={{ margin: "6px 0 0" }}>{r.review?.summary}</p>
                    <p className="muted mono" style={{ margin: "6px 0 0", fontSize: 12 }}>relevance {r.review?.relevance} · originality {r.review?.originality} · tone {r.review?.tone}{r.review?.concerns?.length ? ` · ${r.review.concerns.join("; ")}` : ""}</p>
                  </div>
                  <WireDecide id={r.id} />
                </article>
              )) : <p className="muted">Nothing waiting. 🦖</p>}
            </div>
            <h2 style={{ fontSize: 20, marginTop: 48 }}>Recent reviews</h2>
            <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
              {((recent as any[]) ?? []).map((r, i) => <div key={i} className="mono" style={{ fontSize: 13 }}><span className="gold">@{r.handle}</span> <span className="soft">{r.status}</span>{r.reason ? <span className="muted"> · {r.reason}</span> : null}</div>)}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
