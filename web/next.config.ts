import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/**": ["./assets/fonts/**"] },
  skipTrailingSlashRedirect: true,
  // Dec 10 2026 refocus on Play, Pick, Grade: these pages were cut. Old links land on the closest page.
  async redirects() {
    return [
      { source: "/fan", destination: "/", permanent: true },
      { source: "/fan/:path*", destination: "/", permanent: true },
      { source: "/ask", destination: "/stats-lab", permanent: true },
      { source: "/wire", destination: "/feed", permanent: true },
      { source: "/wire/:path*", destination: "/feed", permanent: true },
      { source: "/pack", destination: "/stats-lab", permanent: true },
      { source: "/pack/:path*", destination: "/stats-lab", permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: "https://us-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*", destination: "https://us.i.posthog.com/:path*" },
    ];
  },
};

export default nextConfig;
