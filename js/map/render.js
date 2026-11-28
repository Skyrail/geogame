// countries.json → SVG. The projection is a parameter: { project([lon, lat]) → [x, y] }.

const SVG_NS = 'http://www.w3.org/2000/svg';
const SCALE = 100;
const r2 = (n) => Math.round(n * 100) / 100;

// Microstates: countries whose largest ring is smaller than MICRO_MAX map units (bounding-box max side)
// get a click circle. 2 units ≈ 6 px at 1× on a 1440×800 window; gives ~34 countries. Tune by eye.
export const MICRO_MAX = 2;
export const MICRO_RADIUS_PX = 10;     // constant on-screen radius of the circle
export const RING_FADE_START_PX = 8;   // ring fully visible at or below this on-screen country size
export const RING_FADE_END_PX = 16;    // ring gone (and no longer clickable) at or above it

function projectRing(ring, project) {
  return ring.map((pt) => {
    const [x, y] = project(pt);
    return [x * SCALE, -y * SCALE];
  });
}

const bbox = (pts) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
};

// Area centroid of a projected ring (falls back to the bbox centre for degenerate rings).
function centroid(pts, b) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    const f = xj * yi - xi * yj;
    a += f; cx += (xj + xi) * f; cy += (yj + yi) * f;
  }
  if (Math.abs(a) < 1e-9) return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  return [cx / (3 * a), cy / (3 * a)];
}

// → [{ id, cx, cy, size }] in projected (×100, y-down) units, for countries under maxSize.
// Uses each country's largest outer ring (by bounding-box area), so island groups such as Kiribati use their biggest island.
export function selectMicrostates(countries, projection, maxSize = MICRO_MAX) {
  const out = [];
  for (const country of countries) {
    let best = null;
    for (const polygon of country.polygons) {
      const pts = projectRing(polygon[0], projection.project);
      const b = bbox(pts);
      if (!best || b.w * b.h > best.b.w * best.b.h) best = { pts, b };
    }
    if (!best) continue;
    const size = Math.max(best.b.w, best.b.h);
    if (size >= maxSize) continue;
    const [cx, cy] = centroid(best.pts, best.b);
    out.push({ id: country.id, cx, cy, size });
  }
  return out;
}

// → [{ id, x, y, size }] in projected (×100, y-down) units, for every country: the centroid of its largest ring (the label
// anchor) and that ring's size (bounding-box max side), which ranks labels so big countries win a crowded spot.
export function labelAnchors(countries, projection) {
  const out = [];
  for (const country of countries) {
    let best = null;
    for (const polygon of country.polygons) {
      const pts = projectRing(polygon[0], projection.project);
      const b = bbox(pts);
      if (!best || b.w * b.h > best.b.w * best.b.h) best = { pts, b };
    }
    if (!best) continue;
    const [x, y] = centroid(best.pts, best.b);
    out.push({ id: country.id, x, y, size: Math.max(best.b.w, best.b.h) });
  }
  return out;
}

// → [x0, y0, x1, y1] in projected (×100, y-down) units: the bounding box of the country's largest ring,
// the same measure selectMicrostates uses. Stops split countries (Russia, Fiji) giving a world-wide box.
export function countryBox(country, projection) {
  let best = null;
  for (const polygon of country.polygons) {
    const b = bbox(projectRing(polygon[0], projection.project));
    if (!best || b.w * b.h > best.w * best.h) best = b;
  }
  return best ? [best.x0, best.y0, best.x1, best.y1] : null;
}

const microCache = new WeakMap(); // svg → [{ el, size }]

function pathData(polygons, project) {
  const parts = [];
  for (const polygon of polygons) {
    for (const ring of polygon) {
      const cmds = ring.map((pt, i) => {
        const [x, y] = project(pt);
        return `${i ? 'L' : 'M'}${r2(x * SCALE)} ${r2(-y * SCALE)}`; // SVG y points down
      });
      parts.push(cmds.join('') + 'Z');
    }
  }
  return parts.join('');
}

function makeGroup(className, items, project) {
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', className);
  for (const item of items) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('data-id', item.id);
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('d', pathData(item.polygons, project));
    group.append(path); // no <title>: a tooltip would give the answer away
  }
  return group;
}

// `territories` (optional) are decorative: drawn underneath, never interactive.
// Classes, not ids, because the world group gets cloned for the east–west wrap.
export function renderMap(svg, countries, projection, territories = []) {
  const [maxX] = projection.project([180, 0]);
  const [, maxY] = projection.project([0, 90]);
  const w = maxX * SCALE, h = maxY * SCALE;
  svg.setAttribute('viewBox', `${r2(-w)} ${r2(-h)} ${r2(2 * w)} ${r2(2 * h)}`);
  svg.setAttribute('preserveAspectRatio', 'none'); // viewport.js always sets a viewBox with the client's aspect ratio
  svg.replaceChildren();

  const world = document.createElementNS(SVG_NS, 'g');
  world.setAttribute('class', 'world');
  const micro = selectMicrostates(countries, projection);
  const microGroup = document.createElementNS(SVG_NS, 'g');
  microGroup.setAttribute('class', 'microstates');
  // Smaller countries last, so their circles sit on top where circles overlap.
  for (const m of [...micro].sort((a, b) => b.size - a.size)) {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('class', 'micro');
    c.setAttribute('data-id', m.id);
    c.setAttribute('data-size', m.size);
    c.setAttribute('cx', r2(m.cx));
    c.setAttribute('cy', r2(m.cy));
    c.setAttribute('r', 1);
    microGroup.append(c);
  }
  world.append(
    makeGroup('territories', territories, projection.project),
    makeGroup('countries', countries, projection.project),
    microGroup,
  );
  svg.append(world);

  // Endless east–west wrap: copies at −W, 0 and +W. The viewport keeps the centre in the middle copy.
  const W = 2 * w;
  for (const dx of [-W, W]) {
    const copy = world.cloneNode(true);
    copy.setAttribute('transform', `translate(${r2(dx)} 0)`);
    svg.append(copy);
  }
  svg.querySelector('.world').setAttribute('transform', 'translate(0 0)');
  microCache.set(svg, [...svg.querySelectorAll('.microstates circle')].map((el) => ({ el, size: Number(el.dataset.size) })));
  console.log(`Rendered ${countries.length} countries (+ ${territories.length} decorative territories)`);
  console.log(`Microstates (${micro.length}): ${micro.map((m) => m.id).join(' ')}`);
  return { world, worldWidth: 2 * w, worldHeight: 2 * h, microstates: micro };
}

// Called on every view change: constant on-screen radius, ring fades out as the real outline grows,
// and the circle stops taking clicks once the outline is big enough to click.
export function updateMicrostates(svg, unitsPerPx) {
  if (!Number.isFinite(unitsPerPx) || unitsPerPx <= 0) return;
  const r = MICRO_RADIUS_PX * unitsPerPx;
  for (const { el, size } of microCache.get(svg) ?? []) {
    const screenSize = size / unitsPerPx;
    const fade = Math.min(1, Math.max(0, (RING_FADE_END_PX - screenSize) / (RING_FADE_END_PX - RING_FADE_START_PX)));
    el.setAttribute('r', r);
    el.style.setProperty('--ring', fade);
    el.classList.toggle('off', screenSize >= RING_FADE_END_PX);
  }
}

// state: 'hover' | 'correct' | 'missed' | 'wrong' | null.
// Sets data-state on every country path and microstate circle with this id, in every world copy.
export function setCountryState(svg, id, state) {
  for (const el of svg.querySelectorAll('.countries [data-id], .microstates [data-id]')) {
    if (el.dataset.id !== id) continue;
    if (state) el.setAttribute('data-state', state);
    else el.removeAttribute('data-state');
  }
}

// Outlines one country (paths and microstate rings, in every world copy) with data-highlight, or none with null.
// A separate attribute from data-state, so it never clobbers green/red and also works on uncoloured countries.
// Highlighted elements move to the end of their group so the thick outline draws above the neighbours.
export function setCountryHighlight(svg, id) {
  for (const el of svg.querySelectorAll('[data-highlight]')) el.removeAttribute('data-highlight');
  if (!id) return;
  for (const el of svg.querySelectorAll('.countries [data-id], .microstates [data-id]')) {
    if (el.dataset.id !== id) continue;
    el.setAttribute('data-highlight', '');
    el.parentNode.append(el);
  }
}

// Marks the country being asked in Name the country (data-target on its paths and microstate circles, in every world copy), or none with null.
// CSS fills it with --target and draws the thick --highlight outline; a microstate's ring stays bold at every zoom.
// data-state (green/red) wins over the target fill once the country is answered. Target elements move to the end of their group so the outline draws on top.
export function setCountryTarget(svg, id) {
  for (const el of svg.querySelectorAll('[data-target]')) el.removeAttribute('data-target');
  if (!id) return;
  for (const el of svg.querySelectorAll('.countries [data-id], .microstates [data-id]')) {
    if (el.dataset.id !== id) continue;
    el.setAttribute('data-target', '');
    el.parentNode.append(el);
  }
}

// Greys out every country that is not in `ids` (a Set of country ids): paths and microstate circles, in every world copy.
// data-outside is a separate attribute from data-state, so it never fights with green/red. `null` clears it.
export function setOutsideRegion(svg, ids) {
  for (const el of svg.querySelectorAll('.countries [data-id], .microstates [data-id]')) {
    if (ids && !ids.has(el.dataset.id)) el.setAttribute('data-outside', '');
    else el.removeAttribute('data-outside');
  }
}
