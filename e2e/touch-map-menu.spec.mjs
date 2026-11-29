import { test, expect, startGame } from './helpers.mjs';

// The map popover on a phone: opens by tap, fits the screen, picks a centre by tap, and closes without pausing the game.
test.use({ viewport: { width: 390, height: 844 } });

test('the map popover fits a phone, a tap picks a centre, and the choice sticks', async ({ page }) => {
  await startGame(page, { region: null, count: 10, timer: true });
  await page.locator('#map-btn').tap();
  const pop = await page.locator('#map-popover').boundingBox();
  expect(pop.x).toBeGreaterThanOrEqual(0);
  expect(pop.x + pop.width).toBeLessThanOrEqual(390 + 0.5);
  expect(pop.y).toBeGreaterThanOrEqual(0);
  expect(pop.y + pop.height).toBeLessThanOrEqual(844 + 0.5);
  await page.locator('#map-popover .map-centre-btn').tap();
  await page.locator('#map-popover .map-filter').fill('brazil');
  await page.locator('#map-popover .map-list li', { hasText: 'Brazil' }).first().tap();
  expect(await page.evaluate(() => window.__geogame.view())).toEqual({ projection: 'equal-earth', centre: 'BRA' });
  await page.locator('#map-btn').tap();
  await expect(page.locator('#map-popover')).toBeHidden();
  await expect(page.locator('#game-panel')).toBeVisible();
});
