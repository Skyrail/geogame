// One terrain tile: the pure maths of tools/build-terrain.mjs (no files, no threads), so it can be tested on a small made-up picture.
//
// A tile is a square patch of a projection's world rectangle (see js/map/tiles.js). For each of its pixels we run the projection backwards
// to find the longitude and latitude it shows, look that spot up in the source picture (equirectangular: x is longitude, y latitude), and
// blend the four nearest source pixels. Pixels outside the projection's outline stay transparent.
//
// The inverse projection is the costly part (Winkel Tripel solves for it by iteration), so it is solved exactly only every BLOCK pixels
// and interpolated between. Each block is checked against one exact solve at its middle: if the interpolation is off by more than
// `tolerance` source pixels (near the poles, where longitude changes fast, or at the east–west seam) its pixels are solved exactly.

import { worldSize } from '../js/map/viewport.js';
import { TILE_PX } from '../js/map/tiles.js';

export const BLOCK = 8;
export const TOLERANCE = 0.25; // source pixels

// The source picture's level of detail to sample for a tile: the smallest mip that has at least a pixel for each pixel of the tile's
// level (size × 2^z across the world), so coarse tiles average the picture instead of skipping across it, and none is blurred by
// being stretched. If even the biggest is smaller, the biggest. mips: [{ data (RGB bytes), w, h }], widest first, each next one half the size.
export function mipFor(mips, z, size = TILE_PX) {
  const need = size * 2 ** z;
  const enough = mips.filter((m) => m.w >= need);
  return enough.length ? enough.reduce((a, b) => (b.w < a.w ? b : a)) : mips.reduce((a, b) => (b.w > a.w ? b : a));
}

// → { data: Uint8Array (RGBA, size × size), cells, exactCells } for the tile at level z, column x, row y of `projection`
// (a projection object from js/map/projections: project / invert, y up, unit sphere; the map draws it ×100 with y down).
export function renderTile({ projection, z, x, y, mips, size = TILE_PX, block = BLOCK, tolerance = TOLERANCE }) {
  const [W, H] = worldSize(projection);
  const t = W / 2 ** z;
  const mx0 = -W / 2 + x * t, my0 = -H / 2 + y * t;
  const { data: src, w: sw, h: sh } = mipFor(mips, z, size);
  const out = new Uint8Array(size * size * 4);

  // Source-pixel coordinates (fx, fy) of pixel (i, j)'s centre, or false when it is outside the projection's outline.
  let fx = 0, fy = 0;
  const locate = (i, j) => {
    const ll = projection.invert([(mx0 + ((i + 0.5) / size) * t) / 100, -(my0 + ((j + 0.5) / size) * t) / 100]);
    if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1]) || Math.abs(ll[0]) > 180.0001 || Math.abs(ll[1]) > 90) return false;
    fx = ((ll[0] + 180) / 360) * sw - 0.5;
    fy = ((90 - ll[1]) / 180) * sh - 0.5;
    return true;
  };
  // Bilinear sample of the source at (px, py) → the pixel at index o of the tile (x wraps round the world, y is clamped).
  const shade = (o, px, py) => {
    const x0 = Math.floor(px), y0 = Math.floor(py), ax = px - x0, ay = py - y0;
    const xa = ((x0 % sw) + sw) % sw, xb = (xa + 1) % sw;
    const ya = y0 < 0 ? 0 : y0 >= sh ? sh - 1 : y0, yb = y0 + 1 < 0 ? 0 : y0 + 1 >= sh ? sh - 1 : y0 + 1;
    const a = (ya * sw + xa) * 3, b = (ya * sw + xb) * 3, c = (yb * sw + xa) * 3, d = (yb * sw + xb) * 3;
    const w00 = (1 - ax) * (1 - ay), w10 = ax * (1 - ay), w01 = (1 - ax) * ay, w11 = ax * ay;
    const p = o * 4;
    out[p] = src[a] * w00 + src[b] * w10 + src[c] * w01 + src[d] * w11 + 0.5;
    out[p + 1] = src[a + 1] * w00 + src[b + 1] * w10 + src[c + 1] * w01 + src[d + 1] * w11 + 0.5;
    out[p + 2] = src[a + 2] * w00 + src[b + 2] * w10 + src[c + 2] * w01 + src[d + 2] * w11 + 0.5;
    out[p + 3] = 255;
  };

  // block <= 1 means every pixel is solved exactly.
  const exactBlock = (i0, j0, i1, j1) => {
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (locate(i, j)) shade(j * size + i, fx, fy);
  };
  if (block <= 1) { exactBlock(0, 0, size, size); return { data: out, cells: 1, exactCells: 1 }; }

  // The grid of exact solves, at pixel centres 0, block, 2·block … size (one more than the tile has, for the last block's far edge).
  const n = Math.ceil(size / block) + 1;
  const gx = new Float64Array(n * n), gy = new Float64Array(n * n), ok = new Uint8Array(n * n);
  for (let b = 0; b < n; b++) {
    for (let a = 0; a < n; a++) {
      if (locate(Math.min(a * block, size), Math.min(b * block, size))) { gx[b * n + a] = fx; gy[b * n + a] = fy; ok[b * n + a] = 1; }
    }
  }
  let cells = 0, exactCells = 0;
  const half = sw / 2;
  for (let b = 0; b < n - 1; b++) {
    for (let a = 0; a < n - 1; a++) {
      const i0 = a * block, j0 = b * block, i1 = Math.min(i0 + block, size), j1 = Math.min(j0 + block, size);
      if (i0 >= size || j0 >= size) continue;
      cells++;
      const k00 = b * n + a, k10 = k00 + 1, k01 = k00 + n, k11 = k01 + 1;
      if (!(ok[k00] && ok[k10] && ok[k01] && ok[k11])) { exactCells++; exactBlock(i0, j0, i1, j1); continue; } // on the outline
      // Longitude wraps at the seam: bring the corners to the same side as the first.
      const x00 = gx[k00];
      const unwrap = (v) => (v - x00 > half ? v - sw : v - x00 < -half ? v + sw : v);
      const x10 = unwrap(gx[k10]), x01 = unwrap(gx[k01]), x11 = unwrap(gx[k11]);
      const y00 = gy[k00], y10 = gy[k10], y01 = gy[k01], y11 = gy[k11];
      // Check the middle of the block against an exact solve.
      const ci = i0 + block / 2, cj = j0 + block / 2;
      if (ci < size && cj < size && locate(Math.floor(ci), Math.floor(cj))) {
        const u = (Math.floor(ci) - i0) / block, v = (Math.floor(cj) - j0) / block;
        const ex = x00 * (1 - u) * (1 - v) + x10 * u * (1 - v) + x01 * (1 - u) * v + x11 * u * v;
        const ey = y00 * (1 - u) * (1 - v) + y10 * u * (1 - v) + y01 * (1 - u) * v + y11 * u * v;
        let cx = fx;
        if (cx - x00 > half) cx -= sw; else if (cx - x00 < -half) cx += sw;
        if (Math.abs(cx - ex) > tolerance || Math.abs(fy - ey) > tolerance) { exactCells++; exactBlock(i0, j0, i1, j1); continue; }
      }
      for (let j = j0; j < j1; j++) {
        const v = (j - j0) / block;
        const xl = x00 + (x01 - x00) * v, xr = x10 + (x11 - x10) * v, yl = y00 + (y01 - y00) * v, yr = y10 + (y11 - y10) * v;
        for (let i = i0; i < i1; i++) {
          const u = (i - i0) / block;
          shade(j * size + i, xl + (xr - xl) * u, yl + (yr - yl) * u);
        }
      }
    }
  }
  return { data: out, cells, exactCells };
}
