import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import EmailSignup from "@/components/EmailSignup";
import { sharePreview } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Raptors grades by email · Purple Dinos",
  description: "The morning after every Raptors game: the Lab's grades and a one-tap link to grade the players yourself. Plus a two-minute recap every Monday.",
  alternates: { canonical: "/email" }, ...sharePreview("Grade the Raptors after every game", "The Lab’s grades and a one-tap link to grade the players yourself, the morning after every game. Plus a Monday recap.", "/opengraph-image"),
};

export default async function EmailPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const note = sp.confirmed ? "You're in. The grades link lands the morning after the next game 🦖" : sp.stopped === "grades" ? "Done. No more game-night emails; you'll still get Mondays." : sp.stopped === "weekly" ? "Done. No more Monday emails; you'll still get the grades link after games." : sp.unsubscribed ? "Done. You won't get The Week in Purple anymore." : sp.bad ? "That link didn't work. It may be old: sign up again below." : null;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="email" />
      <main className="wrap email-top" style={{ paddingTop: 72 }}>
        <div style={{ minWidth: 0 }}>
          <div className="k gold" style={{ marginBottom: 14 }}>After every game · plus Mondays</div>
          <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(48px,7vw,96px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>Grade every <span className="se" style={{ fontSize: "1.04em" }}>game</span></h1>
          {note ? <p className="glass" style={{ padding: "14px 18px", borderRadius: 16, marginTop: 24, fontSize: 17 }}>{note}</p> : null}
          <p className="soft" style={{ margin: "24px 0 28px", maxWidth: "32em", fontSize: 19 }}>The morning after every game: the Lab&apos;s grades and one tap to give yours, with a report card to post on X. Every Monday: the week in two minutes. Turn either off in one click.</p>
          <EmailSignup source="email-page" />
          <ul className="email-what">
            <li><b>After every game</b><span className="soft">The Lab&apos;s top grades and a link to grade every player yourself.</span></li>
            <li><b>Every Monday</b><span className="soft">The week in two minutes: results, the vibe check, the next three games.</span></li>
            <li><b>Never daily</b><span className="soft">Every email has a one-click unsubscribe.</span></li>
          </ul>
        </div>
        <figure className="email-shot">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/email/grades-email.jpg" alt="Sample game-night email: the score, the Lab's top three grades, and a Grade the Raptors button" width={600} height={1192} loading="lazy" />
          <figcaption className="muted">What lands the morning after a game</figcaption>
        </figure>
      </main>
      <Footer />
    </div>
  );
}
