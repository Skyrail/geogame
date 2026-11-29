// countries.json → SVG. The projection is a parameter: { project([lon, lat]) → [x, y] }.

import { inRing } from '../geo/distance.js';
import { worldSize } from './viewport.js';
import { cutRing } from './seam.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SCALE = 100;
const r2 = (n) => Math.round(n * 100) / 100;

// Microstates: countries whose largest ring is smaller than MICRO_MAX map units (bounding-box max side)
// get a click circle. 2 units ≈ 6 px at 1× on a 1440×800 window; gives ~34 countries. Tune by eye.
export const MICRO_MAX = 2;
export const MICRO_RADIUS_PX = 10;     // constant on-screen radius of the circle (mouse)
export const MICRO_RADIUS_TOUCH_PX = 16; // … and on a touch screen, so a finger can hit it
// The ring radius for the pointer in use: bigger when the main pointer is coarse (a finger).
export const microRadiusPx = (coarse) => (coarse ? MICRO_RADIUS_TOUCH_PX : MICRO_RADIUS_PX);
export const RING_FADE_START_PX = 8;   // ring fully visible at or below this on-screen country size
export const RING_FADE_END_PX = 16;    // ring gone (and no longer clickable) at or above it
export const CAPITAL_DOT_PX = 5;       // constant on-screen radius of a capital's dot

// A ring cut at the map's seam (the data's rings are whole, with longitudes past ±180), each piece projected → [[[x, y] …] …] in
// ×100, y-down units. `projection` is the centred one: its `base` and `lon0` say what to project with and where the seam is.
function projectRing(ring, projection) {
  const base = projection.base ?? projection;
  return cutRing(ring, projection.lon0 ?? 0).map((piece) => piece.map((pt) => {
    const [x, y] = base.project(pt);
    return [x * SCALE, -y * SCALE];
  }));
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

// Signed distance from a point to the ring's edge: positive inside, negative outside.
function edgeDistance([x, y], pts) {
  let min = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i];
    const dx = bx - ax, dy = by - ay;
    const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
    min = Math.min(min, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
  }
  return inRing([x, y], pts) ? min : -min;
}

// The "pole of inaccessibility": the point inside the ring farthest from its edge (the polylabel search). A crescent such as
// Vietnam has its centroid outside it, in Laos; this finds a point that is really inside. precision is in projected units.
function interiorPoint(pts, b, precision) {
  const cell = (x, y, h) => { const d = edgeDistance([x, y], pts); return { x, y, h, d, max: d + h * Math.SQRT2 }; };
  const size = Math.min(b.w, b.h) || Math.max(b.w, b.h);
  let half = size / 2;
  let queue = [];
  for (let x = b.x0; x < b.x1; x += size) for (let y = b.y0; y < b.y1; y += size) queue.push(cell(x + half, y + half, half));
  let best = queue.reduce((a, c) => (c.d > a.d ? c : a), cell((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0));
  while (queue.length) {
    queue.sort((p, q) => q.max - p.max);
    const c = queue.shift();
    if (c.d > best.d) best = c;
    if (c.max - best.d <= precision) continue;
    half = c.h / 2;
    queue.push(cell(c.x - half, c.y - half, half), cell(c.x + half, c.y - half, half), cell(c.x - half, c.y + half, half), cell(c.x + half, c.y + half, half));
  }
  return [best.x, best.y];
}

// interiorPoint on a ring thinned to about 300 points (every edge-distance test walks the whole ring, which at 1:10m is thousands of
// points); the answer is checked against the real ring and the full search is the fallback.
function innerPoint(best) {
  const { pts, b } = best;
  const precision = Math.max(b.w, b.h) / 200;
  if (pts.length > 400) {
    const step = Math.ceil(pts.length / 300);
    const thin = pts.filter((_, i) => i % step === 0);
    const p = interiorPoint(thin, bbox(thin), precision);
    if (inRing(p, pts)) return p;
  }
  return interiorPoint(pts, b, precision);
}

// A country's largest outer ring (by bounding-box area), projected: { pts, b }, or null with no polygons.
// Island groups such as Kiribati use their biggest island, and split countries (Russia, Fiji) don't span the world.
// How many polygons are looked at for "the largest": the biggest few by lon/lat box (cheap and cached); the winner by projected box is
// among them. A 1:10m country can have hundreds of islands, and projecting every one of them for every label was most of a render.
const LARGEST_CANDIDATES = 4;
const lonLatArea = new WeakMap(); // outer ring → bounding-box area in degrees²
function ringArea(ring) {
  let a = lonLatArea.get(ring);
  if (a === undefined) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    a = (x1 - x0) * (y1 - y0);
    lonLatArea.set(ring, a);
  }
  return a;
}
const candidates = (country) => (country.polygons.length <= LARGEST_CANDIDATES ? country.polygons
  : [...country.polygons].sort((p, q) => ringArea(q[0]) - ringArea(p[0])).slice(0, LARGEST_CANDIDATES));

function largestRing(country, projection) {
  let best = null;
  for (const polygon of candidates(country)) {
    for (const pts of projectRing(polygon[0], projection)) {
      const b = bbox(pts);
      if (!best || b.w * b.h > best.b.w * best.b.h) best = { pts, b };
    }
  }
  return best;
}

// → [{ id, cx, cy, size }] in projected (×100, y-down) units, for countries whose largest ring is under maxSize.
export function selectMicrostates(countries, projection, maxSize = MICRO_MAX) {
  return labelAnchors(countries, projection)
    .filter((a) => a.size < maxSize)
    .map(({ id, x, y, size }) => ({ id, cx: x, cy: y, size }));
}

// → [{ id, x, y, size }] in projected (×100, y-down) units, for every country: the centroid of its largest ring, or the point
// farthest inside it when the centroid falls outside (the label anchor) and that ring's size (bounding-box max side), which ranks labels so big countries win a crowded spot.
const anchorCache = new WeakMap(); // countries → Map(projection → anchors): a render asks for them three times (microstates, labels, …)
export function labelAnchors(countries, projection) {
  let byProjection = anchorCache.get(countries);
  if (!byProjection) anchorCache.set(countries, (byProjection = new Map()));
  if (!byProjection.has(projection)) byProjection.set(projection, computeAnchors(countries, projection));
  return byProjection.get(projection);
}
function computeAnchors(countries, projection) {
  const out = [];
  for (const country of countries) {
    const best = largestRing(country, projection);
    if (!best) continue;
    let [x, y] = centroid(best.pts, best.b);
    if (!inRing([x, y], best.pts)) [x, y] = innerPoint(best); // the centroid fell outside (Vietnam)
    out.push({ id: country.id, x, y, size: Math.max(best.b.w, best.b.h) });
  }
  return out;
}

// → [x0, y0, x1, y1] in projected (×100, y-down) units: the bounding box of the country's largest ring.
export function countryBox(country, projection) {
  const b = largestRing(country, projection)?.b;
  return b ? [b.x0, b.y0, b.x1, b.y1] : null;
}

export const COUNTRY_ELS = '.countries [data-id], .microstates [data-id]'; // every clickable country element
// The country element (path or microstate circle) under an event target → its id, or null.
export const countryIdAt = (target) => target?.closest?.(COUNTRY_ELS)?.dataset.id ?? null;
const microCache = new WeakMap(); // svg → [{ el, size }]
const projections = new WeakMap(); // svg → the projection it was rendered with (for the capital dot)
const capitalMarks = new WeakMap(); // svg → { lonLat, state } of the capital's dot, or null
const capitalAll = new WeakMap();   // svg → the many dots Explore draws ([{ lonLat }]), or null
const dotRadius = new WeakMap(); // svg → the dot's current radius in map units

function pathData(polygons, projection) {
  const parts = [];
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const piece of projectRing(ring, projection)) {
        parts.push(piece.map(([x, y], i) => `${i ? 'L' : 'M'}${r2(x)} ${r2(y)}`).join('') + 'Z');
      }
    }
  }
  return parts.join('');
}

function makeGroup(className, items, projection) {
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', className);
  for (const item of items) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('data-id', item.id);
    path.setAttribute('fill-rule', 'evenodd');
    path.setAttribute('d', pathData(item.polygons, projection));
    group.append(path); // no <title>: a tooltip would give the answer away
  }
  return group;
}

// `territories` (optional) are decorative: drawn underneath, never interactive.
// Classes, not ids, because the world group gets cloned for the east–west wrap.
export function renderMap(svg, countries, projection, territories = []) {
  const [ww, wh] = worldSize(projection);
  const w = ww / 2, h = wh / 2;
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
  const capitalGroup = document.createElementNS(SVG_NS, 'g'); // the capital's dot, above the countries (labels are added above this)
  capitalGroup.setAttribute('class', 'capital-markers');
  const allGroup = document.createElementNS(SVG_NS, 'g'); // Explore: a dot for every capital (under the single dot)
  allGroup.setAttribute('class', 'capital-all');
  const pinGroup = document.createElementNS(SVG_NS, 'g'); // Match the flags: a small flag pin on each placed country
  pinGroup.setAttribute('class', 'flag-pins');
  world.append(
    makeGroup('territories', territories, projection),
    makeGroup('countries', countries, projection),
    microGroup,
    pinGroup,
    allGroup,
    capitalGroup,
  );
  projections.set(svg, projection);
  svg.append(world);

  // Endless east–west wrap: copies at −W, 0 and +W. The viewport keeps the centre in the middle copy.
  const W = 2 * w;
  for (const dx of [-W, W]) {
    const copy = world.cloneNode(true);
    copy.setAttribute('transform', `translate(${r2(dx)} 0)`);
    svg.append(copy);
  }
  svg.querySelector('.world').setAttribute('transform', 'translate(0 0)');
  wrapCopies.set(svg, { W, copies: [...svg.querySelectorAll('.world')].map((el, i) => ({ el, dx: i === 0 ? 0 : [-W, W][i - 1] })) });
  microCache.set(svg, [...svg.querySelectorAll('.microstates circle')].map((el) => ({ el, size: Number(el.dataset.size) })));
  console.log(`Rendered ${countries.length} countries (+ ${territories.length} decorative territories)`);
  console.log(`Microstates (${micro.length}): ${micro.map((m) => m.id).join(' ')}`);
  return { world, worldWidth: 2 * w, worldHeight: 2 * h, microstates: micro };
}

const wrapCopies = new WeakMap(); // svg → { W, copies: [{ el, dx }] }: the world and its ±W copies for the east–west wrap
const strokeScale = new WeakMap(); // svg → the map units per px last written to --px

// Called on every view change. The ±W copies exist only for the seam: hide (display: none, so they cost no paint) any copy that
// the viewBox [x, y, w, h] does not overlap. The centre copy always shows. Hidden copies stay in the DOM, so state set on every copy still lands.
export function updateWorldCopies(svg, viewBox) {
  const info = wrapCopies.get(svg);
  if (!info || !viewBox) return;
  const [x, , w] = viewBox;
  for (const { el, dx } of info.copies) {
    const show = dx === 0 || (dx - info.W / 2 < x + w && dx + info.W / 2 > x);
    if (show === (el.style.display !== 'none')) continue;
    el.style.display = show ? '' : 'none';
  }
}

// Called on every view change: --px is the size of a screen pixel in map units, which the CSS multiplies into its stroke widths
// (so a stroke keeps its on-screen width without vector-effect: non-scaling-stroke, which is slow on phones). Pans leave it alone.
export function updateStrokeScale(svg, unitsPerPx) {
  if (!Number.isFinite(unitsPerPx) || unitsPerPx <= 0 || strokeScale.get(svg) === unitsPerPx) return;
  strokeScale.set(svg, unitsPerPx);
  svg.style.setProperty('--px', unitsPerPx);
}

// A capital's dot: a circle at lonLat in every world copy, green ('correct') or red ('missed'), constant on-screen size, never a
// click target (CSS). `null` clears it. `project` defaults to the projection the map was rendered with.
export function setCapitalMarker(svg, lonLat, state = 'correct', project = projections.get(svg)?.project) {
  capitalMarks.set(svg, lonLat ? { lonLat, state } : null);
  for (const group of svg.querySelectorAll('.capital-markers')) {
    group.replaceChildren();
    if (!lonLat || !project) continue;
    const [x, y] = project(lonLat);
    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('class', 'capital-dot');
    dot.setAttribute('data-state', state);
    dot.setAttribute('cx', r2(x * SCALE));
    dot.setAttribute('cy', r2(-y * SCALE));
    dot.setAttribute('r', dotRadius.get(svg) ?? 1);
    group.append(dot);
  }
}

// Explore: a plain dot for every capital in `list` ([{ id, lonLat }]), in every world copy, constant on-screen size (updateCapitalMarkers),
// never a click target (a click falls through to the country under it). `null` or [] clears them. The single dot above is separate.
export function setCapitalMarkers(svg, list, project = projections.get(svg)?.project) {
  capitalAll.set(svg, list?.length ? list : null);
  for (const group of svg.querySelectorAll('.capital-all')) {
    group.replaceChildren();
    if (!list?.length || !project) continue;
    for (const { id, lonLat } of list) {
      if (!lonLat) continue;
      const [x, y] = project(lonLat);
      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('class', 'capital-dot');
      dot.setAttribute('data-state', 'plain');
      dot.setAttribute('data-id', id);
      dot.setAttribute('cx', r2(x * SCALE));
      dot.setAttribute('cy', r2(-y * SCALE));
      dot.setAttribute('r', dotRadius.get(svg) ?? 1);
      group.append(dot);
    }
  }
}

// The terrain background (an experiment): a relief picture covering each world copy, under the territories and countries. `url` is the
// image made for the active projection and centre (tools/build-terrain.mjs), or null for the plain map. `projection` gives the world's
// size. The svg gets the class `terrain`, which turns the land fills translucent (css/main.css). Call again after renderMap (it clears the svg).
export function setTerrain(svg, url, projection = projections.get(svg)) {
  svg.classList.toggle('terrain', !!url);
  for (const el of svg.querySelectorAll('image.terrain-bg')) el.remove();
  if (!url || !projection) return;
  const [ww, wh] = worldSize(projection);
  for (const world of svg.querySelectorAll('.world')) {
    const img = document.createElementNS(SVG_NS, 'image');
    img.setAttribute('class', 'terrain-bg');
    img.setAttribute('href', url);
    img.setAttribute('x', r2(-ww / 2));
    img.setAttribute('y', r2(-wh / 2));
    img.setAttribute('width', r2(ww));
    img.setAttribute('height', r2(wh));
    img.setAttribute('preserveAspectRatio', 'none');
    img.setAttribute('aria-hidden', 'true');
    world.prepend(img);
  }
}

// Match the flags: a small flag pin on each placed country, drawn in every world copy at constant on-screen size, never a click target.
// pins: [{ id, lonLat, url }]. `null` or [] clears them.
const flagPins = new WeakMap(); // svg → the pins
const pinScale = new WeakMap(); // svg → map units per screen px
export const FLAG_PIN_PX = { w: 20, h: 14, pole: 18 };
export function setFlagPins(svg, pins, project = projections.get(svg)?.project) {
  flagPins.set(svg, pins ?? []);
  for (const group of svg.querySelectorAll('.flag-pins')) {
    group.replaceChildren();
    if (!project) continue;
    for (const pin of pins ?? []) {
      const [x, y] = project(pin.lonLat);
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'flag-pin');
      g.setAttribute('data-id', pin.id);
      g.dataset.x = r2(x * SCALE);
      g.dataset.y = r2(-y * SCALE);
      const { w, h, pole } = FLAG_PIN_PX;
      const line = document.createElementNS(SVG_NS, 'line');
      Object.entries({ x1: 0, y1: 0, x2: 0, y2: -pole }).forEach(([k, v]) => line.setAttribute(k, v));
      const img = document.createElementNS(SVG_NS, 'image');
      Object.entries({ href: pin.url, x: 0, y: -pole, width: w, height: h, preserveAspectRatio: 'xMidYMid meet' }).forEach(([k, v]) => img.setAttribute(k, v));
      const frame = document.createElementNS(SVG_NS, 'rect');
      Object.entries({ x: 0, y: -pole, width: w, height: h }).forEach(([k, v]) => frame.setAttribute(k, v));
      g.append(line, img, frame);
      group.append(g);
    }
  }
  updateFlagPins(svg, pinScale.get(svg));
}

// Called on every view change: the pins keep one size on screen.
export function updateFlagPins(svg, unitsPerPx) {
  if (!Number.isFinite(unitsPerPx) || unitsPerPx <= 0) return;
  pinScale.set(svg, unitsPerPx);
  if (!flagPins.get(svg)?.length) return; // no pins: nothing to scan for (this runs on every frame of a pan)
  for (const g of svg.querySelectorAll('.flag-pin')) g.setAttribute('transform', `translate(${g.dataset.x} ${g.dataset.y}) scale(${unitsPerPx})`);
}

// The country under a dragged flag (Match the flags): a dashed accent outline. `null` clears it.
export const setDropTarget = (svg, id) => markOnly(svg, 'data-droptarget', id);

// Called on every view change (with updateMicrostates): keeps the capital's dot at a constant on-screen size.
export function updateCapitalMarkers(svg, unitsPerPx) {
  if (!Number.isFinite(unitsPerPx) || unitsPerPx <= 0) return;
  const r = CAPITAL_DOT_PX * unitsPerPx;
  dotRadius.set(svg, r);
  for (const dot of svg.querySelectorAll('.capital-dot')) dot.setAttribute('r', r);
}

// Called on every view change: constant on-screen radius, ring fades out as the real outline grows,
// and the circle stops taking clicks once the outline is big enough to click.
export function updateMicrostates(svg, unitsPerPx) {
  if (!Number.isFinite(unitsPerPx) || unitsPerPx <= 0) return;
  const r = microRadiusPx(globalThis.matchMedia?.('(pointer: coarse)').matches) * unitsPerPx;
  for (const { el, size } of microCache.get(svg) ?? []) {
    const screenSize = size / unitsPerPx;
    const fade = Math.min(1, Math.max(0, (RING_FADE_END_PX - screenSize) / (RING_FADE_END_PX - RING_FADE_START_PX)));
    el.setAttribute('r', r);
    el.style.setProperty('--ring', fade);
    el.classList.toggle('off', screenSize >= RING_FADE_END_PX);
  }
}

// A country's data-state (as on its path in the middle world copy), or null.
export const countryState = (svg, id) => svg.querySelector(`.countries [data-id="${CSS.escape(id)}"]`)?.dataset.state ?? null;

// state: 'hover' | 'correct' | 'missed' | 'wrong' | null.
// Sets data-state on every country path and microstate circle with this id, in every world copy.
export function setCountryState(svg, id, state) {
  for (const el of svg.querySelectorAll(COUNTRY_ELS)) {
    if (el.dataset.id !== id) continue;
    if (state) el.setAttribute('data-state', state);
    else el.removeAttribute('data-state');
  }
}

// Puts boolean attribute `attr` on one country's paths and microstate circles (in every world copy), or on none with null.
// They move to the end of their group so the thick outline draws above the neighbours.
function markOnly(svg, attr, id) {
  for (const el of svg.querySelectorAll(`[${attr}]`)) el.removeAttribute(attr);
  if (!id) return;
  for (const el of svg.querySelectorAll(COUNTRY_ELS)) {
    if (el.dataset.id !== id) continue;
    el.setAttribute(attr, '');
    el.parentNode.append(el);
  }
}

// Outlines one country with data-highlight (end screen). A separate attribute from data-state, so it never clobbers green/red.
export const setCountryHighlight = (svg, id) => markOnly(svg, 'data-highlight', id);

// Marks the country being asked (Name, Pick the flag) with data-target: CSS fills it with --target and draws the thick
// --highlight outline; a microstate's ring stays bold at every zoom. data-state (green/red) wins once it is answered.
export const setCountryTarget = (svg, id) => markOnly(svg, 'data-target', id);

// Greys out every country that is not in `ids` (a Set of country ids): paths and microstate circles, in every world copy.
// data-outside is a separate attribute from data-state, so it never fights with green/red. `null` clears it.
export function setOutsideRegion(svg, ids) {
  for (const el of svg.querySelectorAll(COUNTRY_ELS)) {
    if (ids && !ids.has(el.dataset.id)) el.setAttribute('data-outside', '');
    else el.removeAttribute('data-outside');
  }
}

// The region preview while setting up: the countries in `ids` get data-inside (a highlighted fill and a stronger border).
// Used with setOutsideRegion, which greys the others. `null` clears it.
export function setRegionInside(svg, ids) {
  for (const el of svg.querySelectorAll(COUNTRY_ELS)) {
    if (ids && ids.has(el.dataset.id)) el.setAttribute('data-inside', '');
    else el.removeAttribute('data-inside');
  }
}

// What is drawn on the countries, so it can be put back after the map is rendered again (another projection or centre).
export function snapshotBoard(svg) {
  const states = new Map();
  for (const el of svg.querySelectorAll('.world:first-of-type .countries [data-id]')) if (el.dataset.state) states.set(el.dataset.id, el.dataset.state);
  const idOf = (attr) => svg.querySelector(`.countries [${attr}]`)?.dataset.id ?? null;
  const outside = new Set(), all = new Set();
  for (const el of svg.querySelectorAll('.world:first-of-type .countries [data-id]')) { all.add(el.dataset.id); if (el.hasAttribute('data-outside')) outside.add(el.dataset.id); }
  return { states, highlight: idOf('data-highlight'), target: idOf('data-target'), inside: outside.size ? new Set([...all].filter((id) => !outside.has(id))) : null, capital: capitalMarks.get(svg) ?? null, capitals: capitalAll.get(svg) ?? null };
}

export function restoreBoard(svg, snap) {
  for (const [id, state] of snap.states) setCountryState(svg, id, state);
  setCountryHighlight(svg, snap.highlight);
  setCountryTarget(svg, snap.target);
  setOutsideRegion(svg, snap.inside);
  if (snap.capital) setCapitalMarker(svg, snap.capital.lonLat, snap.capital.state);
  if (snap.capitals) setCapitalMarkers(svg, snap.capitals);
}
