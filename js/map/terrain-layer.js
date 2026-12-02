// Draws the terrain background on a canvas behind the map: each frame only the tiles on screen, at the level that matches the zoom
// (see tiles.js), blitted by the GPU. Tiles load on demand; until a tile arrives its coarser parent is drawn in its place, so the picture
// is never blank or jumpy. No SVG images and no giant bitmaps: memory and drawing cost stay the same however far you zoom.

import { levelFor, visibleTiles, tileRect, partOfAncestor, tileKey, existingAncestor, TILE_PX } from './tiles.js';
import { tilePath } from './terrain.js';

const PRELOAD = 2;       // levels 0..2 are always loaded (11 tiles): there is always something to draw while finer tiles arrive
const SETTLE_MS = 150;   // after the view stops changing, the picture is redrawn sharp
const MAX_LOADING = 8;   // tiles being fetched at once

export function createTerrainLayer(canvas, { win = globalThis } = {}) {
  const ctx = canvas.getContext('2d');
  let cfg = null;                 // { base, W, H, maxZoom, dense, dpr, cache }
  let meta = null;                // the set's meta.json (which tiles exist beyond the complete levels), once loaded
  let cache = new Map();          // key → { z, x, y, img, ready, failed, last }
  let loading = 0;
  const queue = [];               // entries waiting for a free slot
  let lastView = null;            // [vb, cw, ch]
  let raf = 0;
  let tick = 0;
  let lastLevel = null;           // the level the last frame drew
  let moving = false;             // the view changed a moment ago: draw at pixel ratio 1 (a quarter of the pixels on a retina screen) until it settles
  let settleTimer = 0;

  const request = (e) => {
    if (e.requested) return;
    e.requested = true;
    queue.push(e);
    pump();
  };
  function pump() {
    while (loading < MAX_LOADING && queue.length) {
      const e = queue.shift();
      if (cache.get(tileKey(e.z, e.x, e.y)) !== e) continue; // evicted or the map changed while it waited
      loading++;
      const img = new win.Image();
      const done = (ok) => { loading--; if (ok) { e.img = img; e.ready = true; schedule(); } else e.failed = true; pump(); };
      img.onerror = () => done(false);
      img.onload = () => done(true);
      img.src = `${cfg.base}${tilePath(e.z, e.x, e.y)}`;
    }
  }

  function entry(z, x, y) {
    const key = tileKey(z, x, y);
    let e = cache.get(key);
    if (!e) {
      // `last` is this frame's from the start: a full cache must never evict the tile it is making room for.
      e = { z, x, y, img: null, ready: false, failed: false, requested: false, last: tick };
      cache.set(key, e);
      if (cache.size > cfg.cache) evict();
    }
    e.last = tick;
    return e;
  }
  function evict() { // the least recently drawn finer tiles go first; the preloaded coarse ones stay
    const old = [...cache.values()].filter((e) => e.z > PRELOAD && e.last < tick).sort((a, b) => a.last - b.last);
    for (const e of old.slice(0, Math.max(1, cache.size - cfg.cache))) cache.delete(tileKey(e.z, e.x, e.y));
  }

  function blit(e, dx0, dy0, dx1, dy1, part = null) {
    const sx = part ? part.sx * TILE_PX : 0, sy = part ? part.sy * TILE_PX : 0, s = part ? part.s * TILE_PX : TILE_PX;
    ctx.drawImage(e.img, sx, sy, s, s, dx0, dy0, dx1 - dx0, dy1 - dy0);
  }

  function paint() {
    raf = 0;
    if (!cfg || !lastView) return;
    const [vb, cw, ch] = lastView;
    const dpr = moving ? 1 : Math.max(1, Math.min(win.devicePixelRatio || 1, cfg.dpr));
    const w = Math.round(cw * dpr), h = Math.round(ch * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } // (also clears it)
    else ctx.clearRect(0, 0, w, h);
    tick++;
    const s = w / vb[2];                                   // device pixels per map unit
    // Finer than the complete levels only once we know which tiles exist (meta.json), so nothing is asked for that isn't there.
    const cap = cfg.maxZoom <= cfg.dense || meta ? cfg.maxZoom : cfg.dense;
    const z = levelFor(cfg.W, s, cap);
    lastLevel = z;
    for (const { x, y, dx } of visibleTiles(cfg.W, cfg.H, z, vb)) {
      const r = tileRect(cfg.W, cfg.H, z, x, y, dx);
      // Rounded outward to whole pixels, so neighbouring tiles never leave a hairline between them.
      const x0 = Math.floor((r.x - vb[0]) * s), y0 = Math.floor((r.y - vb[1]) * s), x1 = Math.ceil((r.x + r.w - vb[0]) * s), y1 = Math.ceil((r.y + r.h - vb[1]) * s);
      const up = existingAncestor(meta, z, x, y);   // 0, or how far up the nearest tile that exists is (the finest level is only built where there's land)
      const e = entry(z - up, x >> up, y >> up);
      if (e.ready) { blit(e, x0, y0, x1, y1, up ? partOfAncestor(x, y, up) : null); continue; }
      request(e);
      for (let k = up + 1; k <= z; k++) { // the nearest coarser tile that is here stands in until this one arrives
        const p = cache.get(tileKey(z - k, x >> k, y >> k));
        if (p?.ready) { p.last = tick; blit(p, x0, y0, x1, y1, partOfAncestor(x, y, k)); break; }
      }
    }
  }
  const schedule = () => { if (!raf) raf = (win.requestAnimationFrame ?? ((f) => setTimeout(f, 16)))(paint); };

  return {
    // config: { base, W, H, maxZoom, dpr, cache } (see terrain.js), or null to switch the layer off.
    set(next) {
      const same = cfg && next && cfg.base === next.base;
      cfg = next;
      canvas.hidden = !next;
      if (!same) { cache = new Map(); queue.length = 0; meta = null; if (!next) ctx.clearRect(0, 0, canvas.width, canvas.height); }
      if (!next) return;
      if (!same && next.maxZoom > next.dense) { // the finest level is sparse: fetch the list of which tiles exist (no list: only the complete levels)
        const base = next.base;
        win.fetch(`${base}meta.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((m) => {
          if (cfg?.base !== base) return;
          meta = m ?? { dense: next.dense, sparse: {} };
          schedule();
        });
      }
      // The coarse levels first, so something shows at once (the cache keeps them for good).
      if (!same) {
        for (let z = 0; z <= Math.min(PRELOAD, next.maxZoom); z++) {
          const cols = 2 ** z, rows = Math.max(1, Math.ceil(next.H / (next.W / cols) - 1e-9));
          for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) request(entry(z, x, y));
        }
      }
      schedule();
    },
    // Called on every view change: vb is the view box [x, y, w, h] in map units, cw × ch the client size in CSS pixels.
    // It paints at once, in the same animation frame as the outlines (the caller coalesces to one call per frame), so the picture never
    // trails the SVG by a frame. While the view keeps changing it is drawn at pixel ratio 1, which keeps the canvas hand-off to the
    // compositor (the main cost on a phone) small; SETTLE_MS after the last change it is redrawn sharp.
    draw(vb, cw, ch) {
      lastView = [vb, cw, ch];
      if (!cfg) return;
      if (cfg.dpr > 1) {
        moving = true;
        const set = win.setTimeout ?? setTimeout, clear = win.clearTimeout ?? clearTimeout;
        clear(settleTimer);
        settleTimer = set(() => { moving = false; schedule(); }, SETTLE_MS);
      }
      win.cancelAnimationFrame?.(raf);
      paint();
    },
    get cached() { return cache.size; },
    get metaLoaded() { return !!meta; },
    // For ?debug and the specs: what the layer is doing.
    stats() {
      const all = [...cache.values()];
      return { level: lastLevel, cached: all.length, ready: all.filter((e) => e.ready).length, failed: all.filter((e) => e.failed).length, waiting: queue.length, loading, meta: !!meta };
    },
  };
}
