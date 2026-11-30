import type { Metadata } from "next";
import { Header, Footer } from "@/components/Chrome";
import EmailSignup from "@/components/EmailSignup";

export const metadata: Metadata = {
  title: "The Week in Purple · Raptors weekly email · Purple Dinos",
  description: "One Raptors email every Monday: last week's games, the vibe check, fan diagnoses, Lab answers and what's coming up.",
  alternates: { canonical: "/email" },
};

export default async function EmailPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const note = sp.confirmed ? "You're in. First one lands Monday morning 🦖" : sp.unsubscribed ? "Done. You won't get The Week in Purple anymore." : sp.bad ? "That link didn't work. It may be old: sign up again below." : null;
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="email" />
      <main className="wrap" style={{ paddingTop: 72, maxWidth: 860 }}>
        <div className="k gold" style={{ marginBottom: 14 }}>Every Monday, 9am</div>
        <h1 style={{ margin: 0, fontWeight: 800, fontSize: "clamp(48px,7.5vw,100px)", lineHeight: 0.9, letterSpacing: "-.05em" }}>The Week in <span className="se" style={{ fontSize: "1.04em" }}>Purple</span></h1>
        {note ? <p className="glass" style={{ padding: "14px 18px", borderRadius: 16, marginTop: 24, fontSize: 17 }}>{note}</p> : null}
        <p className="soft" style={{ margin: "24px 0 28px", maxWidth: "32em", fontSize: 19 }}>One email, two minutes: last week&apos;s results, the vibe check, the best fan diagnoses, what fans asked the Lab, new pod episodes and the week ahead. Unsubscribe in one click.</p>
        <EmailSignup source="email-page" />
      </main>
      <Footer />
    </div>
  );
}
