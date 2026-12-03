import { test, expect, startGame } from './helpers.mjs';

// What depends on the zoom (microstate rings, label sizes) is redone when the scale changes, not on every frame, and made exact once the
// view has settled (main.js: applyScale). A pan must not change it; after a zoom it must end up exact.
const onScreenRadius = (page) => page.evaluate(() => {
  const svg = document.getElementById('map'), c = svg.querySelector('.microstates circle');
  const vb = svg.getAttribute('viewBox').split(' ').map(Number);
  return +c.getAttribute('r') * svg.clientWidth / vb[2]; // CSS pixels
});
const labelFontPx = (page) => page.evaluate(() => {
  const svg = document.getElementById('map'), g = svg.querySelector('.labels');
  const vb = svg.getAttribute('viewBox').split(' ').map(Number);
  return parseFloat(g.style.fontSize) * svg.clientWidth / vb[2];
});

test('after zooming and settling, microstate rings and label sizes are exact again; a pan leaves them alone', async ({ page }) => {
  await startGame(page, { mode: 'find' }); // Europe: it has microstates
  await page.waitForTimeout(400);
  const r0 = await onScreenRadius(page), f0 = await labelFontPx(page);
  expect(r0).toBeGreaterThan(0);
  for (let i = 0; i < 3; i++) await page.locator('#zoom-in').click();
  await page.waitForTimeout(600); // settled
  expect(await onScreenRadius(page)).toBeCloseTo(r0, 1);
  expect(await labelFontPx(page)).toBeCloseTo(f0, 1);
  // a pan: the stored sizes (in map units) don't move, so the on-screen ones don't either
  const before = await page.evaluate(() => document.querySelector('#map .microstates circle').getAttribute('r'));
  const box = await page.locator('#map').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
  await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 3, { steps: 6 }); await page.mouse.up();
  expect(await page.evaluate(() => document.querySelector('#map .microstates circle').getAttribute('r'))).toBe(before);
});
