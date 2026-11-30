export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const playerHref = (name: string) => `/players/${slugify(name)}`;
export const SITE = "https://www.purpledinos.ca";
// Fan shares: tag the link so PostHog can tell which share buttons actually bring people back.
export const tagShare = (url: string, source: "x" | "native", campaign: string) =>
  `${url}${url.includes("?") ? "&" : "?"}utm_source=${source}&utm_medium=share&utm_campaign=${encodeURIComponent(campaign)}`;
export const utm = (path: string, campaign: string) => `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=x&utm_medium=social&utm_campaign=${campaign}`;
