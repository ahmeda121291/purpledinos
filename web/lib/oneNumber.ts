/* eslint-disable @typescript-eslint/no-explicit-any */
// Render-time guard for a preview's "one number". Never print anything that isn't a short plain number:
// fall back to the stat itself ("them"), or nothing.
export function oneBig(one: any): string | null {
  const b = one?.big;
  if ((typeof b === "string" || typeof b === "number") && /^[-+]?\d[\d.,%]*$/.test(String(b).trim()) && String(b).length <= 8) return String(b).trim();
  const t = one?.them;
  return typeof t === "number" && Number.isFinite(t) ? String(t) : null;
}
