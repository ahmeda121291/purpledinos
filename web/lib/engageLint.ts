// Checks a reply or quote-post draft for the things that make a post read as automated or break
// house rules. Shared by the drafter (drops failing drafts) and the board (live warnings as you edit).

export const BANNED = [
  "let's go", "lets go", "what a game", "what a night", "great point", "great take", "love this", "so true", "this is huge",
  "it will be interesting", "it'll be interesting", "only time will tell", "remains to be seen", "at the end of the day",
  "not just", "game changer", "game-changer", "statement win", "huge win", "thoughts?", "agree?", "who else", "hot take",
  "buckle up", "the vibes", "absolutely", "incredible", "unreal", "insane", "dominant performance", "showed heart",
];

export type Lint = { block: string[]; warn: string[] };

export function lintDraft(text: string): Lint {
  const t = text.trim();
  const lo = t.toLowerCase();
  const block: string[] = [], warn: string[] = [];
  if (!t) block.push("Empty");
  if (/@\w/.test(t)) block.push("Has an @tag (never tag anyone who is not opted in)");
  if (/https?:\/\/|www\.|\b\w+\.(ca|com|net|org)\b/i.test(t)) block.push("Has a link (no links in outbound replies)");
  if (/#\w/.test(t)) block.push("Has a hashtag");
  if (/\p{Extended_Pictographic}/u.test(t)) block.push("Has an emoji");
  if (t.length > 240) block.push(`Too long (${t.length} characters, keep under 240)`);
  for (const b of BANNED) if (lo.includes(b)) warn.push(`Sounds templated: "${b}"`);
  if (/[—–]/.test(t)) warn.push("Long dash reads as AI; use a full stop");
  if (/!/.test(t)) warn.push("Exclamation mark (house voice says none)");
  if (/\b[A-Z]{4,}\b/.test(t.replace(/\b(NBA|TOR|OT|FG|TS)\b/g, ""))) warn.push("All-caps word");
  if (/\?\s*$/.test(t) && t.split(/\s+/).length < 4) warn.push("Bare question reads as engagement bait");
  return { block, warn };
}
