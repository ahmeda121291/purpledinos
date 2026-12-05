// Pulls a clean, attributable quote out of a beat writer's post (no imports, so it can be tested alone).
export const COACH = { full: "Darko Rajakovic", keys: ["Darko Rajakovic", "Rajakovic", "Darko"] };

type Person = { full: string; keys: string[]; coach?: boolean };
export type Parsed = { quote: string; speaker: Person; named: Person[] };

const QUOTE_RE = /[“"]([^“”"]{20,})[”"]/g;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, key: string) => new RegExp(`(^|[^\\p{L}])${esc(key)}(?![\\p{L}])`, "iu").test(text);

/** People list for parsing: the coach plus each Raptor by full name, last name and (if unique) first name. */
export function people(names: string[]): Person[] {
  const uniq = [...new Set(names)];
  const count = (part: (n: string) => string) => uniq.reduce((m, n) => m.set(part(n), (m.get(part(n)) ?? 0) + 1), new Map<string, number>());
  const lastOf = (n: string) => n.split(" ").slice(1).join(" "), firstOf = (n: string) => n.split(" ")[0];
  const lasts = count(lastOf), firsts = count(firstOf);
  return [{ ...COACH, coach: true }, ...uniq.map((full) => ({
    full,
    keys: [full, ...(lasts.get(lastOf(full)) === 1 && lastOf(full).length > 3 ? [lastOf(full)] : []), ...(firsts.get(firstOf(full)) === 1 && firstOf(full).length > 3 ? [firstOf(full)] : [])],
  }))];
}

/** The quote and who said it, or null when the post is not a clean, attributable quote. */
export function parseQuote(raw: string, ppl: Person[]): Parsed | null {
  const text = raw.replace(/https?:\/\/\S+/g, "").replace(/\b\S+\.(ca|com|net)\/\S*/g, "").trim();
  const spans = [...text.matchAll(QUOTE_RE)].map((m) => ({ q: m[1].trim(), at: m.index ?? 0, end: (m.index ?? 0) + m[0].length }));
  if (!spans.length) return null;
  const best = spans.sort((a, b) => words(b.q) - words(a.q))[0];
  if (words(best.q) < 8 || words(best.q) > 45) return null;
  // Who is named outside the quote marks.
  let outside = text;
  for (const s of spans) outside = outside.replace(text.slice(s.at, s.end), " ¶ ");
  const hits = ppl.filter((p) => p.keys.some((k) => has(outside, k)));
  let speaker: Person | undefined;
  if (hits.length === 1) speaker = hits[0];
  else if (hits.length > 1) {
    // "Barnes on the fouls", "- Barnes", "Darko said", then "Barnes:". The first pattern with exactly one name wins.
    const pats = [(k: string) => `${esc(k)}\\s+(on|said|says|after|about)\\b|[-–—]\\s*${esc(k)}\\b`, (k: string) => `${esc(k)}\\s*:`];
    for (const pat of pats) {
      const speaking = hits.filter((p) => p.keys.some((k) => new RegExp(pat(k), "i").test(outside)));
      if (speaking.length === 1) { speaker = speaking[0]; break; }
      if (speaking.length > 1) break;
    }
  }
  if (!speaker) return null;
  // "Murray-Boyles on Allen Graves:" makes Graves the subject even when the quote only says "he".
  const about = hits.filter((p) => !p.coach && p !== speaker && p.keys.some((k) => new RegExp(`\\bon\\s+${esc(k)}\\b`, "i").test(outside)));
  const named = [...about, ...ppl.filter((p) => !p.coach && p.full !== speaker!.full && !about.includes(p) && p.keys.some((k) => has(best.q, k)))];
  return { quote: best.q.replace(/\s+/g, " "), speaker, named };
}

