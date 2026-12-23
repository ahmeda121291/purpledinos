import { Children, isValidElement } from "react";

// A card grid that never leaves an empty slot, whatever the number of cards. Each breakpoint shares
// the cards out over full rows: 5 cards at 4-across become 3 + 2, one card takes the whole row.
// Returns how many cards sit in the same row as card i.
export const rowSize = (n: number, i: number, max: number) => {
  const rows = Math.ceil(n / max), base = Math.floor(n / rows), wide = n % rows; // the first `wide` rows hold one more
  return i < wide * (base + 1) ? base + 1 : base;
};

export default function FillGrid({ children, max = 3, mid = 2, small = 1, gap = 14 }: {
  children: React.ReactNode; max?: number; mid?: number; small?: number; gap?: number;
}) {
  const items = Children.toArray(children);
  const n = items.length;
  if (!n) return null;
  return (
    <div className="fill-grid" style={{ "--gap": `${gap}px` } as React.CSSProperties}>
      {items.map((c, i) => (
        <div key={isValidElement(c) ? c.key : i} style={{ "--l": rowSize(n, i, max), "--m": rowSize(n, i, mid), "--s": rowSize(n, i, small) } as React.CSSProperties}>{c}</div>
      ))}
    </div>
  );
}
