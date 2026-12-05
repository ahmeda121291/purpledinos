import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";
import Analytics from "@/components/Analytics";
import { SOCIAL_URLS } from "@/lib/socials";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.purpledinos.ca"),
  title: "Purple Dinos · Toronto Raptors fan site: game grades, stats & Raptordle",
  description: "Toronto Raptors stats, game previews, player grades, lineups and franchise history since 1995. An independent fan site, made in the 6ix.",
  applicationName: "Purple Dinos",
  openGraph: { title: "Purple Dinos", description: "Raptors basketball from the 6ix.", siteName: "Purple Dinos", locale: "en_CA", type: "website" },
  twitter: { card: "summary_large_image", site: "@PurpleDinosTO", creator: "@PurpleDinosTO" },
  alternates: { canonical: "/" },
};

// Who we are, for search engines and AI assistants.
const siteLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "https://www.purpledinos.ca/#org", name: "Purple Dinos", url: "https://www.purpledinos.ca", logo: "https://www.purpledinos.ca/icon.svg", sameAs: SOCIAL_URLS, description: "Independent Toronto Raptors fan site: stats, previews, grades and history since 1995." },
    { "@type": "WebSite", "@id": "https://www.purpledinos.ca/#site", name: "Purple Dinos", url: "https://www.purpledinos.ca", inLanguage: "en-CA", publisher: { "@id": "https://www.purpledinos.ca/#org" }, about: { "@type": "SportsTeam", name: "Toronto Raptors", sport: "Basketball", memberOf: { "@type": "SportsOrganization", name: "NBA" } } },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteLd) }} />
        {children}
        <Analytics />
        <VercelAnalytics />
      </body>
    </html>
  );
}
