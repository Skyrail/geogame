// Equal Earth projection (Šavrič, Patterson & Jenny, 2018).
// Lon/lat in degrees; x/y in unit-sphere coordinates, y pointing up.

const A1 = 1.340264;
const A2 = -0.081106;
const A3 = 0.000893;
const A4 = 0.003796;
const M = Math.sqrt(3) / 2;
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

// dy/dθ
const dy = (t) => {
  const t2 = t * t;
  const t6 = t2 * t2 * t2;
  return A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2);
};

export default {
  name: 'equal-earth',

  project([lon, lat]) {
    const l = lon * RAD;
    const t = Math.asin(M * Math.sin(lat * RAD));
    const t2 = t * t;
    const t6 = t2 * t2 * t2;
    const x = (l * Math.cos(t)) / (M * dy(t));
    const y = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
    return [x, y];
  },

  invert([x, y]) {
    let t = y;
    for (let i = 0; i < 12; i++) {
      const t2 = t * t;
      const t6 = t2 * t2 * t2;
      const f = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2)) - y;
      const delta = f / dy(t);
      t -= delta;
      if (Math.abs(delta) < 1e-9) break;
    }
    const lat = Math.asin(Math.sin(t) / M) * DEG;
    const lon = ((M * x * dy(t)) / Math.cos(t)) * DEG;
    return [lon, lat];
  },
};
