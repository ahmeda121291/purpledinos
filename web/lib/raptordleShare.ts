// Raptordle share post: pure, so the client board can build it.
// The post people send (X, group chats). Never names or hints at the answer. Leads with the result in
// words, keeps the grid (the part people compare), then how everyone else did today, then the challenge.
export function sharePost(no: number, rows: { cells: { hit: string }[] }[], solved: boolean, today?: { played: number; solved: number; avg: number | null } | null, badge = "") {
  const grid = rows.map((r) => r.cells.map((c) => (c.hit === "exact" ? "🟩" : c.hit === "close" ? "🟨" : "⬜")).join("")).join("\n");
  const head = solved
    ? (rows.length === 1 ? `Raptordle #${no}: got today's mystery Raptor on the first guess. 🦖` : `Raptordle #${no}: got today's mystery Raptor in ${rows.length} of 8. 🦖`)
    : `Raptordle #${no}: today's mystery Raptor beat me. X/8 🦖`;
  const lines = [head, grid];
  if (today && today.played >= 5) {
    const pct = Math.round((today.solved / today.played) * 100);
    lines.push(`${pct}% of today's ${today.played.toLocaleString()} players got him${today.avg ? `, in ${today.avg} guesses on average` : ""}.`);
  }
  if (badge) lines.push(badge);
  lines.push("", solved ? "Think you can do it in fewer?" : "Think you know him?");
  return lines.join("\n");
}
