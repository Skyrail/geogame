// data/countries.json, compact and back. Pure: no DOM, no files.
//
// Version 1 stores every ring as a list of [lon, lat] decimals. Version 2 (M19) stores a ring as one flat list of integers in thousandths
// of a degree, delta-encoded (the first point absolute, then each point as the difference from the one before), without the closing
// point, which is the first point again. Same 3-decimal precision, about a third of the size. decodeMap() gives the in-memory shape the
// whole app uses ({ countries, territories }, each with `polygons`: polygons → rings → [lon, lat]), from either version.

const SCALE = 1000;

// One ring ([[lon, lat], …], closed: last point = first) → [x0, y0, dx, dy, …] in thousandths.
export function encodeRing(ring) {
  const n = ring.length;
  if (n < 2 || ring[0][0] !== ring[n - 1][0] || ring[0][1] !== ring[n - 1][1]) throw new Error('encodeRing: a ring must be closed');
  const out = [];
  let px = 0, py = 0;
  for (let i = 0; i < n - 1; i++) {
    const x = Math.round(ring[i][0] * SCALE), y = Math.round(ring[i][1] * SCALE);
    out.push(x - px, y - py);
    px = x; py = y;
  }
  return out;
}

// The inverse: → a closed ring of [lon, lat].
export function decodeRing(flat) {
  const ring = [];
  let x = 0, y = 0;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i]; y += flat[i + 1];
    ring.push([x / SCALE, y / SCALE]);
  }
  if (ring.length) ring.push([ring[0][0], ring[0][1]]);
  return ring;
}

const mapItems = (items, fn) => items.map((item) => ({ ...item, polygons: item.polygons.map((poly) => poly.map(fn)) }));

// { version: 1, source, countries, territories } → the same with version 2 rings.
export function encodeMap(data) {
  return { ...data, version: 2, countries: mapItems(data.countries, encodeRing), territories: mapItems(data.territories ?? [], encodeRing) };
}

// Version 1 or 2 → { version, source, countries, territories } with decoded rings. Anything else throws.
export function decodeMap(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.countries)) throw new Error('decodeMap: not a map file');
  if (data.version === 1) return { ...data, territories: data.territories ?? [] };
  if (data.version === 2) return { ...data, countries: mapItems(data.countries, decodeRing), territories: mapItems(data.territories ?? [], decodeRing) };
  throw new Error(`decodeMap: unknown version ${data.version}`);
}

// Which outline file to load. Phones (a coarse pointer) get the lighter one: the same countries, islands and names, simplified to
// 0.04° instead of 0.008° (about 40% of the points), because what a phone repaints on every pan and zoom frame grows with the points
// on screen. ?map=full or ?map=lite overrides the device (for comparing; not saved).
export const MAP_FILES = { full: 'countries.json', lite: 'countries-lite.json' };
export function mapFile({ coarse = false, param = null } = {}) {
  if (param === 'full' || param === 'lite') return MAP_FILES[param];
  return coarse ? MAP_FILES.lite : MAP_FILES.full;
}
