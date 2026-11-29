import { test, expect, startGame, target, gameIds, countryPoint, countryEl } from './helpers.mjs';

// Name the country, any order, on a phone: tap a country, then tap its answer.
test.use({ viewport: { width: 390, height: 844 } });

test('tap a country to select it, then tap its name in the list', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'easy', anyOrder: true, region: 'europe', count: 10, tries: 3, timer: false });
  await page.addStyleTag({ content: '.debug-panel { display: none !important; }' });
  expect(await target(page)).toBeNull();
  await expect(page.locator('#gp-prompt')).toHaveText('Click a country to name it');
  const ids = await gameIds(page);
  let id, pt;
  for (const cand of ids) { try { pt = await countryPoint(page, cand); id = cand; break; } catch { /* covered or off screen */ } }
  expect(id).toBeTruthy();
  await page.touchscreen.tap(pt.x, pt.y);
  await expect.poll(async () => (await target(page))?.id).toBe(id);
  const panel = await page.locator('#game-panel').boundingBox();
  expect(panel.x + panel.width).toBeLessThanOrEqual(390.5);
  expect(panel.y + panel.height).toBeLessThanOrEqual(844.5);
  for (const b of await page.locator('#gp-easy button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.locator(`#gp-easy button[data-id="${id}"]`).tap();
  await expect(countryEl(page, id)).toHaveAttribute('data-state', 'correct');
  expect(await target(page)).toBeNull();
  await expect(page.locator('#gp-counts')).toContainText('1 / 10 found');
});
