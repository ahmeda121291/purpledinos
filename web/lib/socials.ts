// The site's own social accounts. One place, so the footer, menu, JSON-LD and llms.txt agree.
// The owner's personal X is OWNER below, kept apart: it is linked and read, never automated.
export type SocialKey = "x" | "ig" | "fb";

export const SOCIALS: { key: SocialKey; name: string; handle: string; url: string; verb: string }[] = [
  { key: "x", name: "X", handle: "@PurpleDinosTO", url: "https://x.com/PurpleDinosTO", verb: "Live during games" },
  { key: "ig", name: "Instagram", handle: "@purpledinosto", url: "https://www.instagram.com/purpledinosto/", verb: "Grades, Raptordle, stat cards" },
  // No Facebook username yet. When the Page claims one, swap this for facebook.com/<username>.
  { key: "fb", name: "Facebook", handle: "Purple Dinos", url: "https://www.facebook.com/profile.php?id=61597246920131", verb: "Recaps and previews" },
];

export const SOCIAL_URLS = SOCIALS.map((s) => s.url);

// Ahmed, who runs Purple Dinos. Owner asked Dec 14 2026 to link it and show his Raptors posts.
// Linked and read only: nothing ever posts, replies or acts from this account.
export const OWNER = { name: "Ahmed", handle: "@ahmedawad", url: "https://x.com/ahmedawad" };

// One short line from a post's caption: first line, no emoji, cut at a clean point.
export function teaser(caption: string | null | undefined, max = 44) {
  const first = String(caption ?? "").split("\n").find((l) => l.trim()) ?? "";
  let t = first.replace(/\p{Extended_Pictographic}|️/gu, "").replace(/\s+/g, " ").trim();
  t = t.replace(/\s*\(.*$/, "").replace(/[.:,;]$/, "");
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 10)).replace(/[.:,;\s]+$/, "") + "…";
}
