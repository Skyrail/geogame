// Mercator projection. Lon/lat in degrees; x/y in unit-sphere coordinates, y pointing up.
// Latitude is clamped to ±MAX_LAT (the poles are at infinity), so most of Antarctica is cut off. The sides are straight,
// so the east–west wrap is seamless. The inverse is closed-form.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
export const MAX_LAT = 85;
const yOf = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));
const Y_MAX = yOf(MAX_LAT);

export default {
  name: 'mercator',
  maxLat: MAX_LAT,

  project([lon, lat]) {
    const clamped = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
    return [lon * RAD, yOf(clamped)];
  },

  // → [lon, lat], or null outside the map (|x| > π, |y| beyond the clamp).
  invert([x, y]) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > Math.PI + 1e-9 || Math.abs(y) > Y_MAX + 1e-9) return null;
    return [x * DEG, (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * DEG];
  },
};
