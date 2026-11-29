import { test, expect, startGame, countryPoint, countryEl } from './helpers.mjs';

// Match the flags on a phone: a smaller tray, tap a flag then tap the country, and the panel stays inside the screen.
test.use({ viewport: { width: 390, height: 844 } });

test('a phone tray holds 6 flags inside the screen; tap a flag, then tap its country', async ({ page }) => {
  await startGame(page, { mode: 'flag-match', region: 'europe', count: 10, tries: 3, timer: false });
  await page.addStyleTag({ content: '.debug-panel { display: none !important; }' });
  const ids = await page.evaluate(() => window.__geogame.tray());
  expect(ids).toHaveLength(6);
  const panel = await page.locator('#game-panel').boundingBox();
  expect(panel.x).toBeGreaterThanOrEqual(-0.5);
  expect(panel.x + panel.width).toBeLessThanOrEqual(390.5);
  expect(panel.y + panel.height).toBeLessThanOrEqual(844.5);
  expect(panel.height).toBeLessThanOrEqual(844 * 0.5 + 1);
  for (const b of await page.locator('#gp-tray button').all()) {
    const box = await b.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  const tray = await page.locator('#gp-tray').boundingBox();
  expect(tray.x + tray.width).toBeLessThanOrEqual(390.5); // the tray itself fits the screen and scrolls sideways
  expect(await page.locator('#gp-tray').evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  // A country the pause chip or the map buttons don't cover (they sit over the corners of the map).
  let id, pt;
  for (let i = 0; i < 30 && !pt; i++) {
    for (const cand of ids) { try { pt = await countryPoint(page, cand); id = cand; break; } catch { /* covered or off screen */ } }
    if (!pt) await page.waitForTimeout(50);
  }
  await page.locator(`#gp-tray button[data-id="${id}"]`).tap();
  await expect(page.locator(`#gp-tray button[data-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  await page.touchscreen.tap(pt.x, pt.y);
  await expect(page.locator('#gp-counts')).toContainText('1 / 10 found');
  await expect(countryEl(page, id)).toHaveAttribute('data-state', 'correct');
});
