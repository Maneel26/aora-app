/** Soft project tiles — a deterministic tint per project name (display only). */
const TILES = [
  "bg-tile-1 text-tile-1-ink",
  "bg-tile-2 text-tile-2-ink",
  "bg-tile-3 text-tile-3-ink",
  "bg-tile-4 text-tile-4-ink",
  "bg-tile-5 text-tile-5-ink",
];

export function tileFor(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TILES[h % TILES.length];
}
