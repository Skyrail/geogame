// Winkel Tripel projection (the average of equirectangular and Aitoff; φ1 = acos(2/π)). Lon/lat in degrees; x/y in unit-sphere
// coordinates, y pointing up. It balances area, distance and angle errors, and its outline is a rounded world with curved sides.
// There is no closed-form inverse: invert() is a 2-D Newton solve on (λ, φ), started from an equirectangular guess.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const COS_PHI1 = 2 / Math.PI; // cos φ1, with φ1 = acos(2/π)
const HALF_PI = Math.PI / 2;
const EPS = 1e-9;       // stop when both steps are smaller than this
const MAX_ITER = 25;
const FIT = 1e-7;       // how close project() of the answer must land to the target for the point to be inside the outline
const H = 1e-6;         // step of the numerical Jacobian

// Forward formula in radians. The unnormalised sinc of the angular distance α (1 at α = 0).
function forward(l, p) {
  const alpha = Math.acos(Math.max(-1, Math.min(1, Math.cos(p) * Math.cos(l / 2))));
  const sinc = alpha < 1e-8 ? 1 : Math.sin(alpha) / alpha;
  return [0.5 * (l * COS_PHI1 + (2 * Math.cos(p) * Math.sin(l / 2)) / sinc), 0.5 * (p + Math.sin(p) / sinc)];
}

// The solver, with its iteration count: → { lon, lat, iterations, ok }. ok is false outside the outline.
export function solve(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { lon: NaN, lat: NaN, iterations: 0, ok: false };
  const clampP = (v) => Math.max(-HALF_PI, Math.min(HALF_PI, v));
  const clampL = (v) => Math.max(-Math.PI, Math.min(Math.PI, v));
  let p = clampP(y);
  let l = clampL((2 * x) / (COS_PHI1 + Math.cos(p)));
  const resid = (a, b) => { const [fx, fy] = forward(a, b); return [fx - x, fy - y]; };
  let [rx, ry] = resid(l, p);
  let iterations = 0;
  while (iterations < MAX_ITER) {
    iterations++;
    const [axp, ayp] = forward(l + H, p), [axm, aym] = forward(l - H, p);
    const [bxp, byp] = forward(l, p + H), [bxm, bym] = forward(l, p - H);
    const a = (axp - axm) / (2 * H), c = (ayp - aym) / (2 * H); // ∂x/∂λ, ∂y/∂λ
    const b = (bxp - bxm) / (2 * H), d = (byp - bym) / (2 * H); // ∂x/∂φ, ∂y/∂φ
    const det = a * d - b * c;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-14) break;
    let dl = (d * rx - b * ry) / det, dp = (-c * rx + a * ry) / det;
    // Damp the step until the residual shrinks (or give up on damping), keeping the point inside the lon/lat box.
    const norm = Math.hypot(rx, ry);
    let nl = l, np = p, nrx = rx, nry = ry;
    for (let k = 0; k < 10; k++) {
      nl = clampL(l - dl); np = clampP(p - dp);
      [nrx, nry] = resid(nl, np);
      if (Math.hypot(nrx, nry) <= norm || k === 9) break;
      dl /= 2; dp /= 2;
    }
    const step = Math.max(Math.abs(nl - l), Math.abs(np - p));
    l = nl; p = np; rx = nrx; ry = nry;
    if (step < EPS) break;
  }
  const ok = Math.hypot(rx, ry) < FIT;
  return { lon: l * DEG, lat: p * DEG, iterations, ok };
}

export default {
  name: 'winkel-tripel',

  project([lon, lat]) {
    return forward(lon * RAD, lat * RAD);
  },

  // → [lon, lat], or null outside the outline.
  invert([x, y]) {
    const r = solve(x, y);
    return r.ok ? [r.lon, r.lat] : null;
  },
};
