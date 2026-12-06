/* eslint-disable @typescript-eslint/no-explicit-any */
// The question printed on the take card, and the Instagram poll under it: always the same options.
const vibeOf = (t: any) => (t?.kind === "vibe" && t.facts?.themes?.length ? t.facts : null);
export const takeBallot = (t: any): { q: string; options: string[] } => {
  if (vibeOf(t)) return { q: `Is ${t.facts.score} right?`, options: ["Too high", "About right", "Too low"] };
  if (t.kind === "stat") return { q: Number(t.facts?.ts_change) >= 0 ? "Real or a hot week?" : "Slump or a trend?", options: Number(t.facts?.ts_change) >= 0 ? ["Real", "Hot week"] : ["Slump", "Trend"] };
  return { q: "Your take?", options: ["Agree", "Disagree"] };
};
