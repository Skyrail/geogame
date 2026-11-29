import { test, expect, startGame, target, clickCountry, countryEl } from './helpers.mjs';

const pathOf = (page, id) => countryEl(page, id).getAttribute('d');

test('switching projection mid-game keeps the target and progress, and a correct click still scores', async ({ page }) => {
  await startGame(page, { region: null, count: 10 });
  const t = await target(page);
  const before = await pathOf(page, 'FRA');
  await page.locator('#map-btn').click();
  await page.locator('#map-popover .map-select').first().selectOption('mercator');
  await page.keyboard.press('Escape');
  expect(await pathOf(page, 'FRA')).not.toBe(before);
  expect((await target(page)).id).toBe(t.id);
  expect(await page.evaluate(() => window.__geogame.view())).toEqual({ projection: 'mercator', centre: null });
  await clickCountry(page, t.id);
  await expect(page.locator('#gp-counts')).toContainText('1 /');
});

test('the choice is remembered after a reload, and the popover pauses the timer', async ({ page }) => {
  await startGame(page, { region: null, count: 10, timer: true });
  await page.locator('#map-btn').click();
  await page.locator('#map-popover .map-select').first().selectOption('winkel-tripel');
  await expect(page.locator('#gp-time')).toHaveClass(/paused/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-popover')).toBeHidden();
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  expect((await page.evaluate(() => window.__geogame.view())).projection).toBe('winkel-tripel');
});

test('?centre=pacific centres on Japan and Russia is drawn without a stray seam line', async ({ page }) => {
  await page.goto('./?debug&seed=1&centre=pacific&projection=winkel-tripel');
  await page.waitForFunction(() => window.__geogame);
  expect(await page.evaluate(() => window.__geogame.view())).toEqual({ projection: 'winkel-tripel', centre: 'pacific' });
  const box = await countryEl(page, 'JPN').boundingBox();
  const vw = page.viewportSize().width;
  expect(Math.abs(box.x + box.width / 2 - vw / 2)).toBeLessThan(vw * 0.12);
  const longest = await page.evaluate(() => {
    const d = document.querySelector('#map .countries [data-id="RUS"]').getAttribute('d');
    return Math.max(...d.split('Z').filter(Boolean).map((piece) => {
      const xs = [...piece.matchAll(/[ML]([-\d.]+) /g)].map((m) => Number(m[1]));
      return Math.max(0, ...xs.slice(1).map((x, i) => Math.abs(x - xs[i])));
    }));
  });
  expect(longest).toBeLessThan(541 / 2); // no segment runs half the world across
});
