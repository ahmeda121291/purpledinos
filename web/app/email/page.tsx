import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import EmailSignup, { MarkOnList } from "@/components/EmailSignup";
import SampleIssue from "@/components/SampleIssue";
import { sharePreview } from "@/lib/seo";

export const metadata: Metadata = {
  title: "The daily Raptors email · Purple Dinos",
  description: "The Raptors in two minutes, every morning at 9: last night's grades, the news that matters, the fan vibe score and tonight's game. Free.",
  alternates: { canonical: "/email" }, ...sharePreview("The Raptors in two minutes, every morning at 9", "Last night's grades, the news that matters, the fan vibe score and tonight's game. Free.", "/opengraph-image"),
};

export default async function EmailPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  // stopped / unsubscribed: links inside the old Monday and grades emails still land here.
  const note = sp.confirmed ? "You're in. Your next one lands at 9 AM Toronto time 🦖" : sp.stopped || sp.unsubscribed ? "Done. We've stopped those emails." : sp.bad ? "That link didn't work. It may be old: sign up again below." : null;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="email" />
      {sp.confirmed ? <MarkOnList /> : null}
      <main className="wrap email-top" style={{ paddingTop: 56 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(44px,6.4vw,88px)", lineHeight: 0.92, letterSpacing: "-.05em" }}>The Raptors in two minutes, <span className="se" style={{ fontSize: "1.04em" }}>every morning</span></h1>
          {note ? <p className="glass" style={{ padding: "14px 18px", borderRadius: 16, margin: "24px 0 0", fontSize: 17 }} role="status">{note}</p> : null}
          <p className="soft" style={{ margin: "22px 0 24px", maxWidth: "30em", fontSize: 19 }}>Wake up knowing what happened, who played well and what&apos;s next. In your inbox at 9 AM Toronto time.</p>
          {sp.confirmed ? null : <div className="ask"><EmailSignup source="email-page" /></div>}
          <ul className="email-what">
            <li><b>After every game</b><span className="soft">The score, the Lab&apos;s grades and the number that explains it.</span></li>
            <li><b>On game day</b><span className="soft">Who&apos;s out, the matchup to watch and the Lab&apos;s calls to beat.</span></li>
            <li><b>Every day</b><span className="soft">The news that matters, how fans are feeling out of 100, and a new Raptordle.</span></li>
            <li><b>On Mondays</b><span className="soft">The week in review and what&apos;s coming up.</span></li>
          </ul>
        </div>
        <SampleIssue />
      </main>
      <Footer />
    </div>
  );
}
