export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const playerHref = (name: string) => `/players/${slugify(name)}`;
export const SITE = "https://www.purpledinos.ca";
// Fan shares: tag the link so PostHog can tell which share buttons actually bring people back.
export const tagShare = (url: string, source: "x" | "native", campaign: string) =>
  `${url}${url.includes("?") ? "&" : "?"}utm_source=${source}&utm_medium=share&utm_campaign=${encodeURIComponent(campaign)}`;
// X keeps a link's preview card per exact URL for days, so the date goes in the link:
// a bad card from one day can't stick to the next day's post of the same page.
const etDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }).replace(/-/g, "");
export const utm = (path: string, campaign: string) => `${SITE}${path}${path.includes("?") ? "&" : "?"}utm_source=x&utm_medium=social&utm_campaign=${campaign}&utm_content=${etDay()}`;
