// A worker thread of tools/build-terrain.mjs: renders tiles (terrain-tile.mjs) and writes them as webp. Many run at once, sharing the
// source picture (and its mips) through SharedArrayBuffers, so there is one copy in memory however many cores are used.
import { parentPort, workerData } from 'node:worker_threads';
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { buildProjection } from '../js/map/projections/index.js';
import { renderTile } from './terrain-tile.mjs';
import { TILE_PX } from '../js/map/tiles.js';

sharp.concurrency(1); // one thread per worker: the cores are already full of workers
sharp.cache(false);
const { mips: shared, quality, block } = workerData;
const mips = shared.map(({ buffer, w, h }) => ({ data: new Uint8Array(buffer), w, h }));
const projections = new Map();

parentPort.on('message', async ({ id, projectionId, centre, z, x, y, file }) => {
  const key = `${projectionId}|${centre}`;
  if (!projections.has(key)) projections.set(key, buildProjection(projectionId, centre));
  const { data } = renderTile({ projection: projections.get(key), z, x, y, mips, block });
  const webp = await sharp(data, { raw: { width: TILE_PX, height: TILE_PX, channels: 4 } }).webp({ quality, effort: 4 }).toBuffer();
  await writeFile(file, webp);
  parentPort.postMessage({ id, bytes: webp.length });
});
parentPort.postMessage({ ready: true });
