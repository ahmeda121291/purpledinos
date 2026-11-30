/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "@/components/Chrome";
import { CopyLink } from "@/components/FanBits";
import EmailSignup from "@/components/EmailSignup";
import { db } from "@/lib/supabase";
import { archetypeById, compById, METERS, askIntent, roastIntent, type FanResult } from "@/lib/fanData";
import { SITE, tagShare } from "@/lib/slug";

export const revalidate = 120;

async function load(raw: string) {
  const handle = decodeURIComponent(raw).replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_]{1,15}$/.test(handle)) return { handle, row: null, pending: null };
  const [{ data: row }, { data: pending }] = await Promise.all([
    db.from("v_fan").select("*").eq("handle", handle).maybeSingle(),
    db.from("v_fan_pending").select("handle, created_at, status").order("created_at"),
  ]);
  const pos = ((pending as any[]) ?? []).findIndex((p) => p.handle === handle);
  return { handle, row: row as any, pending: pos >= 0 ? { position: pos + 1, status: (pending as any[])[pos].status } : null };
}

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const { handle, row } = await load((await params).handle);
  if (!row?.result) return { title: `@${handle} · Fan Diagnosis · Purple Dinos`, robots: { index: false } };
  const a = archetypeById(row.result.archetype);
  const title = `@${row.display_handle ?? handle} is ${/^the /i.test(a.name) ? a.name.replace(/^The/, "the") : `a ${a.name}`}`;
  const description = `${row.result.headline} The Purple Dinos Lab's Raptors Fan Diagnosis.`;
  const img = `/api/fan/card/${handle}?v=${row.id}`;
  return {
    title: `${title} · Fan Diagnosis · Purple Dinos`, description, robots: { index: false, follow: true },
    alternates: { canonical: `/fan/${handle}` },
    openGraph: { title, description, images: [{ url: img, width: 1200, height: 675 }] },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}

function Meter({ id, v, color }: { id: string; v: number; color: string }) {
  const m = METERS.find((x) => x.id === id)!;
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }} className="k muted">
        <span>{m.lo}</span><span>{m.hi}</span>
      </div>
      <div className="track" style={{ position: "relative", height: 10 }} role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={`${m.lo} to ${m.hi}`}>
        <span className="bar" style={{ height: 10, width: `${Math.max(4, v)}%`, background: `linear-gradient(90deg, var(--purple), ${color})` }} />
        <span style={{ position: "absolute", top: -5, left: `calc(${Math.min(100, Math.max(0, v))}% - 10px)`, width: 20, height: 20, borderRadius: "50%", background: "var(--ink)", border: `3px solid ${color}` }} />
      </div>
    </div>
  );
}

export default async function FanResultPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle, row, pending } = await load((await params).handle);

  if (!row?.result) {
    return (
      <div style={{ overflow: "hidden" }}>
        <Header active="fan" />
        <main className="wrap" style={{ paddingTop: 96, paddingBottom: 40, position: "relative" }}>
          <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -200, top: -160, width: 560, height: 560, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.3), rgba(107,63,212,0) 65%)", pointerEvents: "none" }} />
          <div className="k gold" style={{ marginBottom: 14, position: "relative" }}>Fan Diagnosis · @{handle}</div>
          {pending ? (
            <>
              <h1 className="h2" style={{ position: "relative" }}>In the Lab <span className="se" style={{ fontSize: "1.1em" }}>right now</span></h1>
              <p className="soft" style={{ fontSize: 19, maxWidth: "34em", marginTop: 18, position: "relative" }}>
                {pending.status === "running" ? "Reading the posts as we speak. Results land here and as a reply on X in a minute or two." : `#${pending.position} in line. Results land here and as a reply on X as soon as it's your turn.`}
              </p>
            </>
          ) : (
            <>
              <h1 className="h2" style={{ position: "relative" }}>Not diagnosed <span className="se" style={{ fontSize: "1.1em" }}>yet</span></h1>
              <p className="soft" style={{ fontSize: 19, maxWidth: "34em", marginTop: 18, position: "relative" }}>
                Diagnoses are self-serve only. If this is you, tag us on X and say &quot;diagnose me&quot;. The Lab reads your Raptors posts and replies with your card.
              </p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 28, position: "relative" }}>
                <a className="btn btn-g" href={askIntent()}>Get diagnosed on X</a>
                <Link className="btn btn-o" href="/fan">How it works</Link>
              </div>
            </>
          )}
        </main>
        <Footer />
      </div>
    );
  }

  const r = row.result as FanResult;
  const a = archetypeById(r.archetype);
  const c = compById(r.comp.id);
  const shown = row.display_handle ?? handle;
  const url = `${SITE}/fan/${handle}`;
  const shareText = `The @PurpleDinosTO Lab says I'm ${/^the /i.test(a.name) ? a.name.replace(/^The/, "the") : `a ${a.name}`} ${a.emoji}\n\n"${r.headline}"\n\n`;
  const { data: twins } = await db.from("v_fan").select("handle, display_handle, avatar_url").eq("status", "done").neq("handle", handle).filter("result->>archetype", "eq", r.archetype).order("finished_at", { ascending: false }).limit(8);
  const ld = { "@context": "https://schema.org", "@type": "WebPage", name: `@${shown}: ${a.name}`, description: r.headline, isPartOf: { "@id": `${SITE}/#site` } };

  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="fan" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <main className="wrap" style={{ paddingTop: 72, position: "relative" }}>
        <div aria-hidden="true" className="drift" style={{ position: "absolute", left: -240, top: -200, width: 680, height: 680, borderRadius: "50%", background: `radial-gradient(circle, ${a.color}40, transparent 65%)`, pointerEvents: "none" }} />
        <div aria-hidden="true" className="drift2" style={{ position: "absolute", right: -260, top: 120, width: 560, height: 560, borderRadius: "50%", background: "radial-gradient(circle, rgba(107,63,212,.28), transparent 65%)", pointerEvents: "none" }} />

        <section className="rise" style={{ position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 28 }}>
            {row.avatar_url ? <img src={row.avatar_url} alt="" width={64} height={64} style={{ borderRadius: "50%", border: `3px solid ${a.color}` }} /> : null}
            <div>
              <a href={`https://x.com/${shown}`} className="mono" style={{ fontSize: 18, textDecoration: "none" }}>@{shown}</a>
              {row.name ? <div className="soft" style={{ fontSize: 15 }}>{row.name}</div> : null}
            </div>
          </div>
          <div className="k muted" style={{ marginBottom: 10 }}>The Lab&apos;s diagnosis</div>
          <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(48px,8.5vw,124px)", lineHeight: 0.9, letterSpacing: "-.05em", color: a.color }}>
            {a.name} <span aria-hidden="true" style={{ fontSize: ".8em" }}>{a.emoji}</span>
          </h1>
          {r.trait ? <div className="se" style={{ fontSize: "clamp(26px,3vw,38px)", marginTop: 10 }}>{r.trait}</div> : null}
          <p style={{ margin: "26px 0 0", maxWidth: "24em", fontWeight: 700, fontSize: "clamp(24px,3vw,38px)", lineHeight: 1.15, letterSpacing: "-.02em" }}>{r.headline}</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 32 }}>
            <a className="btn btn-g" href={`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(tagShare(url, "x", "fan"))}`}>Share on X</a>
            <CopyLink url={url} />
            <a className="btn btn-o" href={askIntent()}>Diagnose yourself</a>
          </div>
          {r.tone !== "roast" ? (
            <p className="muted" style={{ marginTop: 16, fontSize: 14 }}>Want it spicier? <a href={roastIntent()}>Ask the Lab to roast you</a> instead.</p>
          ) : null}
        </section>

        <section className="sec" style={{ paddingTop: 72, position: "relative" }}>
          <div style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fit,minmax(min(420px,100%),1fr))" }}>
            <article className="glass" style={{ padding: 30, display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="k gold">The chart</div>
              <p style={{ margin: 0, fontSize: 19, lineHeight: 1.55 }}>{r.diagnosis}</p>
              {r.receipts.length ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 6 }}>
                  <div className="k muted">The receipts</div>
                  {r.receipts.map((x, i) => (
                    <a key={i} href={x.id ? `https://x.com/${shown}/status/${x.id}` : undefined} className="row" style={{ display: "block", textDecoration: "none", color: "var(--ink)", padding: "14px 16px", borderLeft: `3px solid ${a.color}`, background: "rgba(243,238,230,.03)" }}>
                      <div style={{ fontSize: 17, fontWeight: 600 }}>&ldquo;{x.quote}&rdquo;</div>
                      {x.note ? <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{x.note}</div> : null}
                    </a>
                  ))}
                </div>
              ) : null}
            </article>

            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <article className="glass" style={{ padding: 30 }}>
                <div className="k gold" style={{ marginBottom: 10 }}>Raptors comp</div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 800, fontSize: 38, letterSpacing: "-.03em" }}>{c.name}</span>
                  <span className="k muted">{c.era}</span>
                </div>
                <p className="soft" style={{ margin: "8px 0 0", fontSize: 17 }}>{r.comp.line}</p>
                {r.their_guy ? (
                  <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid rgba(243,238,230,.1)" }}>
                    <div className="k muted" style={{ marginBottom: 6 }}>Their guy</div>
                    <div style={{ fontWeight: 700, fontSize: 22 }}>{r.their_guy.name}</div>
                    {r.their_guy.line ? <p className="soft" style={{ margin: "4px 0 0" }}>{r.their_guy.line}</p> : null}
                  </div>
                ) : null}
              </article>
              <article className="glass" style={{ padding: 30, display: "flex", flexDirection: "column", gap: 20 }}>
                <div className="k gold">Vitals</div>
                {(["doom", "spreadsheet", "heat", "loyalty"] as const).map((k) => <Meter key={k} id={k} v={r.meters[k]} color={a.color} />)}
              </article>
            </div>
          </div>

          <article className="glass" style={{ marginTop: 24, padding: "26px 30px", display: "flex", alignItems: "center", gap: 22, flexWrap: "wrap" }}>
            <span className="se" style={{ fontSize: 64, lineHeight: 0.8 }}>Rx</span>
            <p style={{ margin: 0, fontSize: "clamp(19px,2vw,24px)", fontWeight: 600, flex: "1 1 300px" }}>{r.prescription}</p>
          </article>

          {r.superpower || r.signature || r.game_night || r.stats ? (
            <div style={{ display: "grid", gap: 24, marginTop: 24, gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))" }}>
              {r.superpower ? (
                <article className="glass" style={{ padding: 26 }}>
                  <div className="k gold" style={{ marginBottom: 8 }}>Superpower</div>
                  <p style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>{r.superpower}</p>
                </article>
              ) : null}
              {r.signature ? (
                <article className="glass" style={{ padding: 26 }}>
                  <div className="k gold" style={{ marginBottom: 8 }}>Signature move</div>
                  <p style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>{r.signature}</p>
                </article>
              ) : null}
              {r.game_night ? (
                <article className="glass" style={{ padding: 26 }}>
                  <div className="k gold" style={{ marginBottom: 8 }}>On game night</div>
                  <p style={{ margin: 0, fontSize: 17 }} className="soft">{r.game_night}</p>
                </article>
              ) : null}
              {r.stats ? (
                <article className="glass" style={{ padding: 26, display: "flex", gap: 18, flexWrap: "wrap" }}>
                  {[["Posts a week", String(r.stats.per_week)], ["On game nights", `${r.stats.game_night_pct}%`], ["After midnight", `${r.stats.late_night_pct}%`]].map(([k, v]) => (
                    <div key={k} style={{ flex: "1 1 90px" }}>
                      <div className="mono" style={{ fontSize: 30, color: a.color }}>{v}</div>
                      <div className="k muted">{k}</div>
                    </div>
                  ))}
                  {r.stats.top_players.length ? <div className="soft" style={{ flexBasis: "100%", fontSize: 15 }}>Talks about most: {r.stats.top_players.join(", ")}</div> : null}
                </article>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className="sec" style={{ paddingTop: 72 }}>
          <div className="k gold" style={{ marginBottom: 14 }}>The share cards</div>
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "flex-start" }}>
            {([["wide", "For X and links", 1200, 675, 560], ["square", "For feeds", 1080, 1080, 300], ["story", "For stories", 1080, 1920, 200]] as const).map(([f, label, w, h, show]) => (
              <figure key={f} style={{ margin: 0, display: "flex", flexDirection: "column", gap: 10, flex: `0 1 ${show}px`, minWidth: 0 }}>
                <img src={`/api/fan/card/${handle}?v=${row.id}&f=${f}`} alt={`Fan Diagnosis card for @${shown}, ${f} size`} width={w} height={h} loading="lazy" style={{ width: "100%", height: "auto", borderRadius: 16, border: "1px solid rgba(243,238,230,.14)" }} />
                <figcaption style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                  <span className="k muted">{label}</span>
                  <a className="btn btn-o sm" href={`/api/fan/card/${handle}?v=${row.id}&f=${f}&dl=1`} download>Download</a>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {(twins?.length ?? 0) >= 3 ? (
          <section className="sec" style={{ paddingTop: 72 }}>
            <div className="k gold" style={{ marginBottom: 14 }}>Also diagnosed {a.name}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {(twins as any[]).map((t) => (
                <Link key={t.handle} href={`/fan/${t.handle}`} className="chip" style={{ textDecoration: "none", color: "var(--ink)" }}>
                  {t.avatar_url ? <img src={t.avatar_url} alt="" width={22} height={22} style={{ borderRadius: "50%" }} /> : null}@{t.display_handle ?? t.handle}
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <section className="glass" style={{ marginTop: 48, padding: "22px 24px", borderRadius: 24, maxWidth: 640 }}>
          <p style={{ margin: "0 0 12px", fontWeight: 700, fontSize: 18 }}>Now prove it. Grade the players after every game.</p>
          <EmailSignup source="fan" pitch="The grades link, the morning after every game" />
        </section>

        <p className="muted" style={{ marginTop: 40, fontSize: 14, maxWidth: "48em" }}>
          Diagnosed from {r.evidence.posts} public Raptors post{r.evidence.posts === 1 ? "" : "s"} from the last {r.evidence.days} days, written by the Purple Dinos Lab, because you asked. Want it gone? Tweet &quot;@PurpleDinosTO delete my diagnosis&quot; and it disappears, card and reply included.
        </p>
      </main>
      <Footer />
    </div>
  );
}
