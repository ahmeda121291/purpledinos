import type { Metadata } from "next";
import { Header, Footer, SUPPORT_EMAIL } from "@/components/Chrome";

export const metadata: Metadata = {
  title: "Privacy policy · Purple Dinos",
  description: "What purpledinos.ca and the Purple Dinos social accounts collect, why, and how to have your data deleted.",
  alternates: { canonical: "/privacy" },
};

const H = ({ id, children }: { id?: string; children: React.ReactNode }) => <h2 id={id} className="h3" style={{ margin: "40px 0 12px" }}>{children}</h2>;

// Plain-language privacy policy. Also the privacy and data-deletion URL for the Meta (Instagram/Facebook) app.
export default function Privacy() {
  return (
    <div style={{ overflow: "hidden" }}>
      <Header active="none" />
      <main className="wrap" style={{ paddingTop: 72, maxWidth: 820, lineHeight: 1.6, fontSize: 17 }}>
        <div className="k gold" style={{ marginBottom: 14 }}>Last updated December 23, 2026</div>
        <h1 className="h2" style={{ margin: 0 }}>Privacy <span className="se" style={{ fontSize: "1.1em" }}>policy</span></h1>
        <p className="soft">Purple Dinos is an independent Toronto Raptors fan site at purpledinos.ca, with accounts on X, Instagram and Facebook. It is not affiliated with the Toronto Raptors, MLSE or the NBA. This page explains what we collect, why, and how to have it deleted. Questions: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>

        <H>What we collect</H>
        <ul>
          <li><strong>Without an account:</strong> a random ID in a cookie so Raptordle can keep your daily board and streak, and your guesses and grades tied to that ID. No name, no email.</li>
          <li><strong>Email:</strong> if you sign up for our emails or sign in by email, we keep your email address and the display name you choose. Your email is never shown on the site.</li>
          <li><strong>Sign in with X:</strong> your X user ID, handle, name and profile picture. We ask only for read access and never post for you.</li>
          <li><strong>Fan Diagnosis:</strong> only when you ask (by mentioning @PurpleDinosTO on X), we read your public posts about the Raptors to write your result.</li>
          <li><strong>Analytics:</strong> PostHog and Vercel Analytics record pages visited and buttons used, so we can tell what works. We don&apos;t sell this or use it for ads.</li>
        </ul>

        <H>Instagram and Facebook</H>
        <p>We use Meta&apos;s Graph API only to publish posts and stories to our own Purple Dinos Instagram account and Facebook Page. We do not collect, store or process data about people who view, like, follow or comment on those accounts.</p>

        <H>Who we share it with</H>
        <p>Only the services that run the site: Vercel (hosting), Supabase (database), Resend (confirmation and sign-in emails), beehiiv (the daily email), PostHog (analytics), Anthropic (writes text such as previews and Fan Diagnosis results), and X and Meta for posting to our own accounts. We never sell personal information.</p>

        <H>How long we keep it</H>
        <p>Until you ask us to delete it, or until it is no longer needed to run the site. Every email has a one-click unsubscribe link.</p>

        <H id="delete">Deleting your data</H>
        <p>Email <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20data`}>{SUPPORT_EMAIL}</a> with the subject &quot;Delete my data&quot; and the email address or X handle you used. We delete your account, email, grades, picks, Raptordle history and any Fan Diagnosis within 30 days and reply to confirm. If you reached us through Instagram or Facebook, we hold no data about you from those platforms, but you can still write to us.</p>

        <H>Children</H>
        <p>The site is not aimed at children under 13, and we don&apos;t knowingly collect their information.</p>

        <H>Changes</H>
        <p>If this policy changes, we&apos;ll update the date at the top of this page.</p>
      </main>
      <Footer />
    </div>
  );
}
