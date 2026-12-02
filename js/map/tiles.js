// The terrain background is a tile pyramid, as in any web map: the world rectangle of a projection is cut into square tiles, level z has
// 2^z columns, and the game draws only the tiles on screen, at the level that matches the zoom. Pure maths here (no DOM), so Node can test it.
//
// Tiles are square in map units (the ×100, y-down space render.js draws in) and TILE_PX pixels each; the grid starts at the world
// rectangle's top-left corner, so the last row of a level may stick out below the world (those pixels are transparent).

export const TILE_PX = 512;

export const tileSize = (W, z) => W / 2 ** z; // a tile's side in map units
// The grid of level z: 2^z columns, and as many rows as it takes to cover the height.
export const gridSize = (W, H, z) => ({ cols: 2 ** z, rows: Math.max(1, Math.ceil(H / tileSize(W, z) - 1e-9)) });

// The level whose tiles show at about their own size: `pxPerUnit` is screen (device) pixels per map unit. Never finer than maxZ,
// so a view zoomed in past the finest level simply shows its tiles larger.
export const levelFor = (W, pxPerUnit, maxZ) => Math.min(maxZ, Math.max(0, Math.ceil(Math.log2((W * pxPerUnit) / TILE_PX) - 1e-9)));

// A tile's rectangle in map units, in the world copy shifted by dx (−W, 0 or +W).
export function tileRect(W, H, z, x, y, dx = 0) {
  const t = tileSize(W, z);
  return { x: -W / 2 + x * t + dx, y: -H / 2 + y * t, w: t, h: t };
}

// The tiles of level z that overlap the view box [x, y, w, h], in each of the three world copies the map draws: [{ x, y, dx }].
export function visibleTiles(W, H, z, [vx, vy, vw, vh]) {
  const t = tileSize(W, z), { cols, rows } = gridSize(W, H, z);
  const y0 = Math.floor((vy + H / 2) / t), y1 = Math.ceil((vy + vh + H / 2) / t) - 1; // (a tile that only touches the view's edge isn't in it)
  const out = [];
  if (y1 < 0 || y0 > rows - 1) return out;
  for (const dx of [-W, 0, W]) {
    const x0 = Math.floor((vx - dx + W / 2) / t), x1 = Math.ceil((vx + vw - dx + W / 2) / t) - 1;
    if (x1 < 0 || x0 > cols - 1) continue; // this copy is off screen
    for (let y = Math.max(0, y0); y <= Math.min(rows - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) out.push({ x, y, dx });
    }
  }
  return out;
}

// The part of an ancestor `k` levels up that a tile covers, as a fraction: { sx, sy, s } (left, top and side, each 0..1), for drawing a
// coarser tile in place of one that hasn't loaded yet.
export const partOfAncestor = (x, y, k) => ({ sx: (x % 2 ** k) / 2 ** k, sy: (y % 2 ** k) / 2 ** k, s: 1 / 2 ** k });

export const tileKey = (z, x, y) => `${z}/${x}/${y}`;

// --- Sparse levels: the finest level is only built where there is something to see (over countries, not open sea or the poles), and
// the set's meta.json says which tiles exist: { dense, sparse: { [z]: { [x]: [[y0, y1], …] } } }. Every level up to `dense` is complete.

// Does tile (z, x, y) exist? Without a meta, every level is taken to be complete.
export function tileExists(meta, z, x, y) {
  if (!meta || z <= meta.dense) return true;
  const col = meta.sparse?.[z]?.[x];
  return !!col && col.some(([y0, y1]) => y >= y0 && y <= y1);
}

// How many levels up the nearest tile that exists is: 0 when (z, x, y) itself does. (Level 0 always exists.)
export function existingAncestor(meta, z, x, y) {
  let k = 0;
  while (k < z && !tileExists(meta, z - k, x >> k, y >> k)) k++;
  return k;
}

// A list of tiles [{ x, y }] → { [x]: [[y0, y1], …] }: each column as runs of consecutive rows (small to store).
export function sparseColumns(tiles) {
  const cols = {};
  for (const { x, y } of [...tiles].sort((a, b) => a.x - b.x || a.y - b.y)) {
    const runs = (cols[x] ??= []);
    const last = runs[runs.length - 1];
    if (last && y === last[1] + 1) last[1] = y; else if (!last || y > last[1]) runs.push([y, y]);
  }
  return cols;
}
