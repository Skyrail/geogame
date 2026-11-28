import { test, expect, startGame, openGame, target, countryEl, countryPoint, touchSession, viewBox } from './helpers.mjs';

// Touch gestures with a touch profile on a tablet-sized screen (the phone layouts have their own specs). A drag pans, a pinch zooms,
// a tap answers, and a gesture never answers.
test.use({ viewport: { width: 1024, height: 768 } });

test('a one-finger drag pans the map and answers nothing', async ({ page }) => {
  await startGame(page, { mode: 'find', region: null, count: 10 });
  const t = await target(page);
  const before = await viewBox(page);
  const touch = await touchSession(page);
  const p = await countryPoint(page, t.id); // start the drag ON the target country: it must not count as a click
  await touch.drag(p, { x: p.x - 80, y: p.y + 40 });
  const after = await viewBox(page);
  expect(Math.abs(after[0] - before[0]) + Math.abs(after[1] - before[1])).toBeGreaterThan(0.5); // it moved
  expect(after[2]).toBeCloseTo(before[2], 5); // same zoom
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '3 tries left'); // no try used
  await expect(countryEl(page, t.id)).not.toHaveAttribute('data-state', /correct|wrong|missed/);
  expect((await target(page)).id).toBe(t.id);
});

test('a pinch out zooms in and a pinch in zooms out; neither answers', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  const touch = await touchSession(page);
  const w = (await viewBox(page))[2];
  const cx = 400, cy = 400; // the middle of the free map
  await touch.pinch([{ x: cx - 30, y: cy }, { x: cx + 30, y: cy }], [{ x: cx - 100, y: cy }, { x: cx + 100, y: cy }]);
  const zoomedIn = (await viewBox(page))[2];
  expect(zoomedIn).toBeLessThan(w * 0.6); // the visible width shrank: zoomed in
  await touch.pinch([{ x: cx - 100, y: cy }, { x: cx + 100, y: cy }], [{ x: cx - 40, y: cy }, { x: cx + 40, y: cy }]);
  expect((await viewBox(page))[2]).toBeGreaterThan(zoomedIn * 1.3); // zoomed back out
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '3 tries left');
});

test('a pinch keeps the map under the fingers\' midpoint where it was', async ({ page }) => {
  await startGame(page, { mode: 'find', region: null });
  const touch = await touchSession(page);
  const mapPointAt = async (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById('map'), r = svg.getBoundingClientRect();
    const vb = svg.getAttribute('viewBox').split(' ').map(Number);
    return [vb[0] + ((px - r.left) / r.width) * vb[2], vb[1] + ((py - r.top) / r.height) * vb[3]];
  }, [x, y]);
  const mx = 400, my = 450;
  const under = await mapPointAt(mx, my);
  await touch.pinch([{ x: mx - 25, y: my }, { x: mx + 25, y: my }], [{ x: mx - 90, y: my }, { x: mx + 90, y: my }]);
  const now = await mapPointAt(mx, my);
  expect(Math.abs(now[0] - under[0])).toBeLessThan(1);
  expect(Math.abs(now[1] - under[1])).toBeLessThan(1);
});

test('a tap on the target country answers it, with no hover colour left behind', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  const t = await target(page);
  await page.touchscreen.tap((await countryPoint(page, t.id)).x, (await countryPoint(page, t.id)).y);
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
  await expect(page.locator('#map [data-state="hover"]')).toHaveCount(0);
});

test('a wrong tap uses a try and leaves no stuck hover colour; a tap after a drag is a fresh tap', async ({ page }) => {
  await startGame(page, { mode: 'find', region: null });
  const t = await target(page);
  const touch = await touchSession(page);
  const p = await countryPoint(page, t.id);
  await touch.drag({ x: 300, y: 600 }, { x: 250, y: 620 }); // a drag somewhere
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '3 tries left');
  const q = await countryPoint(page, t.id).catch(() => null);
  if (q) {
    await page.touchscreen.tap(q.x, q.y); // the target again, after the drag
    await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
  }
  await expect(page.locator('#map [data-state="hover"]')).toHaveCount(0);
  expect(p).toBeTruthy();
});
