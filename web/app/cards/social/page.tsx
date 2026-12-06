/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import { LogoMark } from "@/components/Logo";
import * as B from "@/lib/meta/build";
import { KIND_META, type Kind } from "@/lib/meta/build";
import { SAMPLES } from "@/lib/meta/samples";
import * as E from "@/lib/meta/engage";
import { admin } from "@/lib/ingest";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Instagram + Facebook preview · Purple Dinos", robots: { index: false, follow: false } };

const CAPTION: Record<Kind, (d: any) => B.Built> = {
  ig_postgame: B.igPostgame, ig_raptordle: B.igRaptordle, ig_statweek: B.igStatWeek, ig_milestone: B.igMilestone, ig_take: B.igTake,
  fb_recap: B.fbRecap, fb_gameday: B.fbGameday, fb_raptordle: B.fbRaptordle, fb_schedule: B.fbSchedule, fb_take: B.fbTake,
  igs_raptordle: B.storyOf, igs_gameday: B.storyOf, igs_final: B.storyOf, igs_grade: B.storyOf,
  ig_launch: B.igLaunch, fb_launch: B.fbLaunch, igs_launch: B.storyOf,
  ig_predict: E.igPredict, ig_thisorthat: E.igThisOrThat, fb_question: E.fbQuestion,
  ig_reel: (d) => ({ caption: d?.caption ?? "", payload: d, slides: 1 }), fb_reel: (d) => ({ caption: d?.caption ?? "", payload: d, slides: 1 }),
};

// Launch weekend: every saved launch post, in the order it will go out.
async function launchRows() {
  try {
    const { data } = await admin().from("social_posts").select("id, platform, kind, status, caption, slides, permalink, posted_at, created_at").like("kind", "%_launch").neq("status", "skipped").order("created_at", { ascending: true }).limit(60);
    return (data as any[]) ?? [];
  } catch { return null; }
}

async function videos() {
  try {
    const { data } = await admin().from("social_videos").select("key, file, status, caption, created_at").order("created_at", { ascending: false }).limit(8);
    return (data as any[]) ?? [];
  } catch { return null; }
}

async function queue() {
  try {
    const { data } = await admin().from("social_posts").select("id, platform, kind, status, caption, slides, error, permalink, created_at, payload").neq("status", "skipped").order("created_at", { ascending: false }).limit(20);
    return (data as any[]) ?? [];
  } catch { return null; }
}

function Poll({ options }: { options?: string[] }) {
  if (!options?.length) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, margin: "0 12px 12px" }}>
      {options.map((o) => <div key={o} style={{ padding: "9px 14px", borderRadius: 10, border: "1px solid #363636", fontSize: 14, fontWeight: 600 }}>{o}</div>)}
      <span style={{ fontSize: 12, color: "#A8A8A8" }}>Instagram poll · open 3 days</span>
    </div>
  );
}

function Post({ kind, caption, imgs, poll }: { kind: Kind; caption: string; imgs: string[]; poll?: string[] }) {
  const ig = kind.startsWith("ig_");
  return (
    <article style={{ background: ig ? "#000" : "#242526", border: `1px solid ${ig ? "#262626" : "#3A3B3C"}`, borderRadius: 12, overflow: "hidden", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", color: "#E4E6EB" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 12 }}>
        <LogoMark size={32} />
        <strong style={{ fontSize: 14 }}>{ig ? "purpledinosto" : "Purple Dinos"}</strong>
        {!ig ? <span style={{ fontSize: 12, color: "#B0B3B8" }}>· now</span> : null}
      </div>
      {!ig ? <p style={{ margin: "0 12px 12px", fontSize: 15, lineHeight: 1.35, whiteSpace: "pre-wrap" }}>{caption}</p> : null}
      <div style={{ display: "flex", gap: 4, overflowX: "auto", scrollSnapType: "x mandatory" }}>
        {imgs.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={src} alt={`${KIND_META[kind].name} slide ${i + 1}`} style={{ width: imgs.length > 1 ? "88%" : "100%", flex: "none", height: "auto", scrollSnapAlign: "start", display: "block" }} />
        ))}
      </div>
      {ig ? <Poll options={poll} /> : null}
      {ig ? <p style={{ margin: 12, fontSize: 14, lineHeight: 1.4, whiteSpace: "pre-wrap" }}><strong>purpledinosto</strong> {caption}</p> : null}
    </article>
  );
}

// Private preview of every Instagram and Facebook post design, with fixed sample data.
export default async function SocialPreview() {
  const [rows, launch, vids] = await Promise.all([queue(), launchRows(), videos()]);
  const launchList = (p: string) => (launch ?? []).filter((r) => r.platform === p).map((r, i) => (
    <section key={r.id} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <span className="k gold">{`#${i + 1} · ${r.status}${r.posted_at ? ` · ${new Date(r.posted_at).toLocaleString("en-CA", { timeZone: "America/Toronto" })}` : ""}`}</span>
      {p === "igs"
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={`/api/social/img/${r.id}/0`} alt="" style={{ width: "100%", maxWidth: 300, height: "auto", borderRadius: 14, border: "1px solid #262626" }} />
        : <Post kind={r.kind} caption={r.caption} imgs={[`/api/social/img/${r.id}/0`]} />}
    </section>
  ));
  const kinds = Object.keys(KIND_META) as Kind[];
  const section = (p: "ig" | "fb" | "igs") => kinds.filter((k) => KIND_META[k].platform === p && k in SAMPLES).map((k) => {
    const s = (SAMPLES as any)[k] as { data: any; note?: string };
    const base = CAPTION[k](s.data);
    const built = E.decorate(k, base) ?? base; // shows the engagement version (engage_mode = live)
    const isNew = (E.ENGAGE_KINDS as readonly string[]).includes(k);
    const changed = !isNew && (built.caption !== base.caption || built.payload?.poll);
    const imgs = Array.from({ length: built.slides }, (_, i) => `/api/social/sample/${k}/${i}`);
    return (
      <section key={k} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <span className="k gold">{isNew ? "New · " : changed ? "Changed · " : ""}{KIND_META[k].name}{built.slides > 1 ? ` · ${built.slides} slides` : ""}</span>
          <span className="k muted">{KIND_META[k].when}</span>
        </div>
        {p === "igs"
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={imgs[0]} alt={KIND_META[k].name} style={{ width: "100%", maxWidth: 300, height: "auto", borderRadius: 14, border: "1px solid #262626" }} />
          : <Post kind={k} caption={built.caption} imgs={imgs} poll={built.payload?.poll} />}
        {s.note ? <p className="soft" style={{ margin: 0, fontSize: 14 }}>Note: {s.note}</p> : null}
      </section>
    );
  });
  const grid = { display: "grid", gap: 40, gridTemplateColumns: "repeat(auto-fit, minmax(min(440px, 100%), 1fr))", alignItems: "start" } as const;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="none" />
      <main className="wrap" style={{ paddingTop: 64 }}>
        <div className="k gold" style={{ marginBottom: 12 }}>Preview · not public</div>
        <h1 className="h2" style={{ marginBottom: 12 }}>Instagram <span className="se" style={{ fontSize: "1.1em" }}>and</span> Facebook</h1>
        <p className="soft" style={{ margin: "0 0 48px", maxWidth: "44em" }}>Every post design, with sample numbers from real games. Instagram and Facebook never get the same post: Instagram gets the swipeable cards, Facebook gets link posts that send people to the site. Nothing posts until the Meta token is in Vercel and posting is switched on.</p>
        <div className="glass" style={{ padding: 18, margin: "0 0 40px", maxWidth: "44em" }}>
          <span className="k gold">Engagement posts</span>
          <p className="soft" style={{ margin: "8px 0 0", fontSize: 15 }}>Posts marked New or Changed show the engagement version: Instagram polls, a question at the end of Facebook posts, two or three hashtags instead of three with #NBA. They only post when <code>app_settings.engage_mode</code> is <code>live</code>; until then every post goes out as it did before.</p>
        </div>
        <h2 className="h3" style={{ margin: "0 0 24px" }}>Instagram</h2>
        <div style={grid}>{section("ig")}</div>
        <h2 className="h3" style={{ margin: "64px 0 24px" }}>Instagram Stories</h2>
        <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))" }}>{section("igs")}</div>
        <h2 className="h3" style={{ margin: "64px 0 24px" }}>Facebook</h2>
        <div style={grid}>{section("fb")}</div>
        {launch?.length ? (
          <>
            <h2 className="h3" style={{ margin: "64px 0 12px" }}>Launch weekend</h2>
            <p className="soft" style={{ margin: "0 0 24px", maxWidth: "44em" }}>Extra posts for Saturday to Monday, on top of the regular schedule, in the order they go out. Every number is read from our database when the card is built.</p>
            <h3 className="k gold" style={{ margin: "0 0 16px" }}>Instagram</h3>
            <div style={grid}>{launchList("ig")}</div>
            <h3 className="k gold" style={{ margin: "40px 0 16px" }}>Instagram Stories</h3>
            <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))" }}>{launchList("igs")}</div>
            <h3 className="k gold" style={{ margin: "40px 0 16px" }}>Facebook</h3>
            <div style={grid}>{launchList("fb")}</div>
          </>
        ) : null}
        {vids?.length ? (
          <>
            <h2 className="h3" style={{ margin: "64px 0 12px" }}>Reels</h2>
            <p className="soft" style={{ margin: "0 0 24px", maxWidth: "44em" }}>The latest rendered videos. They post on the schedule only when video posting is switched to live.</p>
            <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))" }}>
              {vids.map((v) => (
                <section key={v.key} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <span className="k gold">{v.key} · {v.status}</span>
                  {v.status === "rendered" ? <video src={`/api/social/video/${v.file}`} controls muted playsInline style={{ width: "100%", maxWidth: 300, borderRadius: 14 }} /> : null}
                  {v.caption ? <span className="soft" style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{v.caption}</span> : null}
                </section>
              ))}
            </div>
          </>
        ) : null}
        <h2 className="h3" style={{ margin: "64px 0 12px" }}>Queue</h2>
        {rows === null ? <p className="soft">The queue shows on the live site only.</p> : rows.length === 0 ? <p className="soft">Nothing built yet.</p> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {rows.map((r) => (
              <div key={r.id} className="glass" style={{ padding: 14, display: "flex", gap: 14, alignItems: "flex-start" }}>
                {r.payload?.video
                  ? <video src={`/api/social/video/${r.payload.video}`} width={90} muted playsInline controls style={{ borderRadius: 8 }} />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={`/api/social/img/${r.id}/0`} alt="" width={90} style={{ borderRadius: 8, height: "auto" }} />}
                <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                  <span className="k gold">{r.platform === "ig" ? "Instagram" : r.platform === "igs" ? "Instagram Story" : "Facebook"} · {KIND_META[r.kind as Kind]?.name ?? r.kind} · {r.status}</span>
                  <span className="soft" style={{ fontSize: 13 }}>{new Date(r.created_at).toLocaleString("en-CA", { timeZone: "America/Toronto" })}{r.permalink ? <> · <a href={r.permalink}>view</a></> : null}</span>
                  {r.error ? <span style={{ color: "#F08A8A", fontSize: 13 }}>{r.error}</span> : null}
                  <span style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{String(r.caption).slice(0, 220)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
