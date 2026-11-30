// A fan's report card travels in the URL (no account needed): "1630567-Ap.1629628-B".
export const GRADES = ["A+", "A", "B+", "B", "C+", "C", "D", "F"] as const;
const enc = (g: string) => g.replace("+", "p");
const dec = (g: string) => g.replace("p", "+");

export function encodeMine(mine: Record<string, string>) {
  return Object.entries(mine).filter(([, g]) => (GRADES as readonly string[]).includes(g)).map(([id, g]) => `${id}-${enc(g)}`).join(".");
}
export function decodeMine(v: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of String(v ?? "").split(".").slice(0, 20)) {
    const [id, g] = part.split("-");
    const grade = dec(g ?? "");
    if (/^\d{1,10}$/.test(id ?? "") && (GRADES as readonly string[]).includes(grade)) out[id] = grade;
  }
  return out;
}
