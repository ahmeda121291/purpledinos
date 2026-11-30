import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: ["/", "/api/grades/card/"], disallow: ["/cards/", "/api/cron/", "/api/x/", "/api/grades"] }], sitemap: "https://www.purpledinos.ca/sitemap.xml", host: "https://www.purpledinos.ca" };
}
