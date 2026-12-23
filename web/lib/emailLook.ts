// The look every Purple Dinos email shares: dark card layout, gold accents, no underlines.
// Email-safe on purpose: tables and inline styles only (Gmail drops <style> in some apps and
// ignores flex), no images to block. Colours match the site: ink, purple, bone, gold.
export const SITE = "https://www.purpledinos.ca";
export const C = { bg: "#0d0b12", card: "#16121f", line: "#2a2436", ink: "#f3eee6", dim: "#9a93a8", gold: "#d9b878", purple: "#6b3fd4", win: "#3fae6b", loss: "#d0554f" };
export const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const a = (href: string, inner: string, style = "") => `<a href="${esc(href)}" style="color:${C.ink};text-decoration:none;${style}">${inner}</a>`;
export const label = (t: string) => `<div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${C.gold};margin:0 0 12px">${esc(t)}</div>`;
export const card = (inner: string) => `<tr><td style="padding:0 16px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:16px"><tr><td style="padding:20px 20px 18px">${inner}</td></tr></table></td></tr>`;
export const more = (href: string, t: string) => `<div style="margin-top:12px;font-size:14px;font-weight:700">${a(href, `${esc(t)} →`, `color:${C.gold}`)}</div>`;
export const button = (href: string, t: string) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto"><tr><td style="background:${C.gold};border-radius:999px"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:800;color:#0b0a0f;text-decoration:none">${esc(t)}</a></td></tr></table>`;
/** Big top block: gold eyebrow, a headline, optional line under it. Inner HTML is trusted. */
export const hero = (eyebrow: string, headline: string, sub = "") => `<tr><td style="padding:26px 28px 22px"><div style="font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.gold}">${esc(eyebrow)}</div><div style="font-size:30px;line-height:1.15;font-weight:800;color:${C.ink};margin:12px 0 0">${headline}</div>${sub ? `<div style="font-size:16px;line-height:1.45;color:${C.dim};margin-top:10px">${sub}</div>` : ""}</td></tr>`;
/** "Button not working?" line with the raw link, for clients that strip buttons. */
export const fallback = (href: string) => `<div style="margin-top:14px;font-size:12px;line-height:1.5;color:${C.dim};text-align:center">Button not working? Tap or paste this link:<br><a href="${esc(href)}" style="color:${C.dim};word-break:break-all">${esc(href)}</a></div>`;

/** Wraps rows (hero, cards) in the full document: wordmark, optional date, preheader, footer. */
export function shell(rows: string, opts: { preheader?: string; dateline?: string; footer: string }) {
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head><body style="margin:0;padding:0;background:${C.bg}">
${opts.preheader ? `<div style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:20px 0 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${FONT};color:${C.ink}">
<tr><td style="padding:0 28px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:15px;font-weight:800;letter-spacing:.5px">${a(SITE, "🦖 Purple Dinos")}</td>${opts.dateline ? `<td align="right" style="font-size:12px;color:${C.dim}">${esc(opts.dateline)}</td>` : ""}</tr></table></td></tr>
${rows}
<tr><td style="padding:26px 28px 0;font-size:12px;line-height:1.6;color:${C.dim};text-align:center">${opts.footer}</td></tr>
</table></td></tr></table></body></html>`;
}

/** What you'll get, as two rows. Shared by the confirm and sign-in emails. */
export const whatYouGet = () => card(label("What you'll get") + [["Every morning at 9", "The Raptors in two minutes: the news that matters, the fan vibe score and tonight's game."], ["After every game", "The score, the Lab's grades and the numbers behind them."]].map(([h, t], n) => `<div style="padding:${n ? "12px" : "0"} 0 ${n ? "0" : "12px"};${n ? `border-top:1px solid ${C.line};` : ""}"><div style="font-size:15px;font-weight:700">${h}</div><div style="font-size:14px;color:${C.dim};margin-top:3px;line-height:1.4">${t}</div></div>`).join("") + `<div style="font-size:12px;color:${C.dim};margin-top:14px">One email a day. Every one has an unsubscribe link.</div>`);
