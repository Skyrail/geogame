import { test, expect, openGame, openExplore, setExplore, gameIds, countryPoint, exploreState } from './helpers.mjs';

// Explore on a phone: tap a country, the card fits the bottom sheet, and Play {region} works.
test.use({ viewport: { width: 390, height: 844 } });

test('tap a country: the card fits the phone sheet and its buttons are big enough; Play opens Pick a topic', async ({ page }) => {
  await openGame(page);
  await openExplore(page);
  await page.addStyleTag({ content: '.debug-panel { display: none !important; }' });
  await setExplore(page, 'region', 'europe');
  let id, pt;
  for (const cand of await gameIds(page)) { try { pt = await countryPoint(page, cand); id = cand; break; } catch { /* covered or off screen */ } }
  expect(id).toBeTruthy();
  await page.touchscreen.tap(pt.x, pt.y);
  await expect.poll(async () => (await exploreState(page)).selected).toBe(id);
  const dock = await page.locator('#explore-dock').boundingBox();
  expect(dock.x).toBeGreaterThanOrEqual(-0.5);
  expect(dock.x + dock.width).toBeLessThanOrEqual(390.5);
  expect(dock.y + dock.height).toBeLessThanOrEqual(844.5);
  expect(dock.height).toBeLessThanOrEqual(844 * 0.72 + 1);
  await page.locator('#explore-card').scrollIntoViewIfNeeded();
  for (const sel of ['.ex-close', '.ex-chip', '.ex-play']) {
    for (const el of await page.locator(sel).all()) expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
  }
  expect((await page.locator('#explore-back').boundingBox()).height).toBeGreaterThanOrEqual(43.5);
  expect((await page.locator('#explore-btn').boundingBox()).height).toBeGreaterThanOrEqual(43.5);
  await page.locator('.ex-play').tap();
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#explore-top')).toBeHidden();
});
