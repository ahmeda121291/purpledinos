// purpledinos.ca/raptors.ics: every Raptors game as a calendar people subscribe to once.
// Each event links back here (preview before the game, box score and grades after),
// so the calendar does the "come back" job without anyone having to remember us.
import { getSchedule } from "@/lib/schedule";

export const revalidate = 3600;

const SITE = "https://www.purpledinos.ca";
const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
// RFC 5545: lines over 75 octets fold onto a continuation line that starts with a space.
const fold = (line: string) => {
  const out: string[] = [];
  let rest = line;
  while (Buffer.byteLength(rest) > 75) {
    let n = 75;
    while (Buffer.byteLength(rest.slice(0, n)) > 75) n--;
    out.push(rest.slice(0, n));
    rest = " " + rest.slice(n);
  }
  out.push(rest);
  return out.join("\r\n");
};

export async function GET() {
  const games = await getSchedule().catch(() => []);
  const now = stamp(new Date().toISOString());
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Purple Dinos//Raptors schedule//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Raptors · Purple Dinos", "X-WR-TIMEZONE:America/Toronto",
    "X-WR-CALDESC:Every Toronto Raptors game. Each one links to the preview before tip and the box score and grades after.",
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H",
  ];
  for (const g of games) {
    const url = `${SITE}/schedule/go/${g.dateET}`;
    const title = g.done && g.us != null && g.them != null
      ? `Raptors ${g.us}–${g.them} ${g.oppShort} (${g.wl})`
      : `Raptors ${g.home ? "vs" : "at"} ${g.oppShort}${g.tv ? ` · ${g.tv}` : ""}`;
    const desc = g.done
      ? `Box score, recap and every Raptor graded: ${url}`
      : `The Lab's preview and your three calls before tip, then the box score and grades after: ${url}`;
    const end = new Date(Date.parse(g.tipISO) + 150 * 60000).toISOString();
    lines.push(
      "BEGIN:VEVENT", `UID:raptors-${g.id}@purpledinos.ca`, `DTSTAMP:${now}`,
      `DTSTART:${stamp(g.tipISO)}`, `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`, `URL:${url}`,
      `LOCATION:${esc(g.home ? "Scotiabank Arena, Toronto" : `Away at ${g.opp}`)}`,
      "TRANSP:TRANSPARENT", "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="raptors.ics"', "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
