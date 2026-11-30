// Which tiles of a projection are worth building at the finest level: the ones over a country. (Open sea, the poles and Antarctica have
// no country, and at the game's deepest zoom nobody is looking at them.) Pure maths plus one render of the country outlines with sharp.

import sharp from 'sharp';

// The countries drawn white on black, equirectangular (x is longitude, y latitude), `w` × `w / 2` pixels. → { data (1 byte a pixel), w, h }
// Rings that run past ±180° (Russia, Fiji: the data is stitched across the seam) are drawn again a world to the side.
export async function countryMask(countries, w = 8640) {
  const h = w / 2;
  const path = [];
  for (const c of countries) {
    for (const poly of c.polygons) {
      for (const ring of poly) path.push(`M${ring.map(([lon, lat]) => `${lon} ${-lat}`).join('L')}Z`);
    }
  }
  const d = path.join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="-180 -90 360 180"><rect x="-180" y="-90" width="360" height="180" fill="#000"/>` +
    [-360, 0, 360].map((dx) => `<path transform="translate(${dx} 0)" d="${d}" fill="#fff" stroke="#fff" stroke-width="0.06" fill-rule="evenodd"/>`).join('') + '</svg>';
  const { data } = await sharp(Buffer.from(svg), { limitInputPixels: false }).greyscale().raw().toBuffer({ resolveWithObject: true });
  return { data, w, h };
}

// The tiles of level z that show some land in the mask, plus the tiles around them (`margin` tiles each way, so the sharp area doesn't
// stop at the very coast). Every land pixel of the mask is projected forward into the tile grid, so a speck of an island is never missed.
// projection: { project }; W, H: the world's size in map units. → Set of "x,y"
export function landTiles({ projection, W, H, z, mask, margin = 1, threshold = 128 }) {
  const t = W / 2 ** z;
  const cols = 2 ** z, rows = Math.max(1, Math.ceil(H / t - 1e-9));
  const land = new Uint8Array(cols * rows);
  const { data, w, h } = mask;
  for (let j = 0; j < h; j++) {
    const lat = 90 - ((j + 0.5) / h) * 180;
    for (let i = 0; i < w; i++) {
      if (data[j * w + i] < threshold) continue;
      const lon = -180 + ((i + 0.5) / w) * 360;
      const [px, py] = projection.project([lon, lat]);
      const x = Math.floor((px * 100 + W / 2) / t), y = Math.floor((-py * 100 + H / 2) / t);
      if (x >= 0 && x < cols && y >= 0 && y < rows) land[y * cols + x] = 1;
    }
  }
  const out = new Set();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!land[y * cols + x]) continue;
    for (let dy = -margin; dy <= margin; dy++) for (let dx = -margin; dx <= margin; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) out.add(`${nx},${ny}`);
    }
  }
  return out;
}
